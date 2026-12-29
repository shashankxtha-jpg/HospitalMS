const pool = require('../config/db');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendSuccess = require('../utils/response');

const listAdmissions = asyncHandler(async (req, res) => {
  const values = [];
  let where = '';
  if (req.user.role === 'patient') {
    values.push(req.user.id);
    where = 'WHERE patients.user_id = $1';
  } else if (req.query.status) {
    values.push(req.query.status);
    where = 'WHERE admissions.status = $1';
  }
  const result = await pool.query(
    `SELECT admissions.*, patients.full_name AS patient_name, users.full_name AS doctor_name,
      wards.name AS ward_name, beds.bed_number
     FROM admissions JOIN patients ON patients.id = admissions.patient_id
     JOIN doctors ON doctors.id = admissions.doctor_id
     JOIN users ON users.id = doctors.user_id
     LEFT JOIN beds ON beds.id = admissions.bed_id
     LEFT JOIN wards ON wards.id = beds.ward_id
     ${where} ORDER BY admissions.admitted_at DESC`,
    values
  );
  return sendSuccess(res, 200, 'Admissions retrieved', { items: result.rows });
});

const createAdmission = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let doctorId = req.body.doctorId;
    if (req.user.role === 'doctor') {
      const doctor = await client.query('SELECT id FROM doctors WHERE user_id = $1', [req.user.id]);
      if (!doctor.rows[0]) throw new AppError('Doctor profile not found', 404);
      doctorId = doctor.rows[0].id;
    }

    if (req.body.bedId) {
      const bed = await client.query('SELECT status FROM beds WHERE id = $1 FOR UPDATE', [req.body.bedId]);
      if (!bed.rows[0]) throw new AppError('Bed not found', 404);
      if (bed.rows[0].status !== 'available') throw new AppError('Bed is not available', 409);
    }
    const admission = await client.query(
      `INSERT INTO admissions (patient_id, doctor_id, bed_id, diagnosis)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.body.patientId, doctorId, req.body.bedId || null, req.body.diagnosis || null]
    );
    if (req.body.bedId) {
      await client.query('UPDATE beds SET status = $1 WHERE id = $2', ['occupied', req.body.bedId]);
    }
    await client.query('COMMIT');
    return sendSuccess(res, 201, 'Patient admitted', { admission: admission.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

const dischargeAdmission = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const admission = await client.query(
      `UPDATE admissions SET status = 'discharged', discharged_at = NOW(), discharge_summary = $1
       WHERE id = $2 AND status = 'admitted' RETURNING *`,
      [req.body.dischargeSummary || null, req.params.id]
    );
    if (!admission.rows[0]) throw new AppError('Active admission not found', 404);
    if (admission.rows[0].bed_id) {
      await client.query('UPDATE beds SET status = $1 WHERE id = $2', ['available', admission.rows[0].bed_id]);
    }
    await client.query('COMMIT');
    return sendSuccess(res, 200, 'Patient discharged', { admission: admission.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

module.exports = { listAdmissions, createAdmission, dischargeAdmission };
