const pool = require('../config/db');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendSuccess = require('../utils/response');

const listMedicines = asyncHandler(async (req, res) => {
  const result = await pool.query('SELECT * FROM medicines ORDER BY name');
  return sendSuccess(res, 200, 'Medicines retrieved', { items: result.rows });
});

const createMedicine = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `INSERT INTO medicines (name, generic_name, category, unit_price, stock_quantity, reorder_level, expiry_date)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [
      req.body.name, req.body.genericName || null, req.body.category || null, req.body.unitPrice || 0,
      req.body.stockQuantity || 0, req.body.reorderLevel || 10, req.body.expiryDate || null,
    ]
  );
  return sendSuccess(res, 201, 'Medicine created', { medicine: result.rows[0] });
});

const updateMedicine = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `UPDATE medicines SET name = $1, generic_name = $2, category = $3, unit_price = $4,
      stock_quantity = $5, reorder_level = $6, expiry_date = $7 WHERE id = $8 RETURNING *`,
    [
      req.body.name, req.body.genericName || null, req.body.category || null, req.body.unitPrice,
      req.body.stockQuantity, req.body.reorderLevel, req.body.expiryDate || null, req.params.id,
    ]
  );
  if (!result.rows[0]) throw new AppError('Medicine not found', 404);
  return sendSuccess(res, 200, 'Medicine updated', { medicine: result.rows[0] });
});

const listPrescriptions = asyncHandler(async (req, res) => {
  const values = [];
  let where = '';
  if (req.user.role === 'patient') {
    values.push(req.user.id);
    where = 'WHERE patients.user_id = $1';
  } else if (req.query.status) {
    values.push(req.query.status);
    where = 'WHERE prescriptions.status = $1';
  }
  const result = await pool.query(
    `SELECT prescriptions.*, patients.full_name AS patient_name, users.full_name AS doctor_name
     FROM prescriptions JOIN patients ON patients.id = prescriptions.patient_id
     JOIN doctors ON doctors.id = prescriptions.doctor_id
     JOIN users ON users.id = doctors.user_id ${where} ORDER BY prescriptions.created_at DESC`,
    values
  );
  return sendSuccess(res, 200, 'Prescriptions retrieved', { items: result.rows });
});

const createPrescription = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const prescription = await client.query(
      `INSERT INTO prescriptions (patient_id, doctor_id, appointment_id, admission_id, notes)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [
        req.body.patientId, req.body.doctorId, req.body.appointmentId || null,
        req.body.admissionId || null, req.body.notes || null,
      ]
    );
    for (const item of req.body.items) {
      await client.query(
        `INSERT INTO prescription_items (prescription_id, medicine_id, dosage, frequency, duration_days, quantity, instructions)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          prescription.rows[0].id, item.medicineId, item.dosage, item.frequency,
          item.durationDays, item.quantity, item.instructions || null,
        ]
      );
    }
    await client.query('COMMIT');
    return sendSuccess(res, 201, 'Prescription created', { prescription: prescription.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

const dispensePrescription = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const prescription = await client.query(
      `SELECT * FROM prescriptions WHERE id = $1 FOR UPDATE`, [req.params.id]
    );
    if (!prescription.rows[0] || prescription.rows[0].status !== 'pending') {
      throw new AppError('Pending prescription not found', 404);
    }
    const items = await client.query('SELECT medicine_id, quantity FROM prescription_items WHERE prescription_id = $1', [req.params.id]);
    for (const item of items.rows) {
      const medicine = await client.query('SELECT stock_quantity FROM medicines WHERE id = $1 FOR UPDATE', [item.medicine_id]);
      if (!medicine.rows[0]) throw new AppError('Medicine not found', 404);
      if (medicine.rows[0].stock_quantity < item.quantity) {
        throw new AppError('Insufficient medicine stock', 409);
      }
      await client.query('UPDATE medicines SET stock_quantity = stock_quantity - $1 WHERE id = $2', [item.quantity, item.medicine_id]);
    }
    const updated = await client.query(
      `UPDATE prescriptions SET status = 'dispensed', dispensed_at = NOW(), dispensed_by = $1
       WHERE id = $2 RETURNING *`, [req.user.id, req.params.id]
    );
    await client.query('COMMIT');
    return sendSuccess(res, 200, 'Prescription dispensed', { prescription: updated.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

module.exports = {
  listMedicines, createMedicine, updateMedicine, listPrescriptions, createPrescription, dispensePrescription,
};
