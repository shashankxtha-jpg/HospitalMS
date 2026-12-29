const pool = require('../config/db');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendSuccess = require('../utils/response');

const listTests = asyncHandler(async (req, res) => {
  const result = await pool.query('SELECT * FROM lab_tests ORDER BY name');
  return sendSuccess(res, 200, 'Lab tests retrieved', { items: result.rows });
});

const createTest = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `INSERT INTO lab_tests (name, description, price, normal_range) VALUES ($1, $2, $3, $4) RETURNING *`,
    [req.body.name, req.body.description || null, req.body.price || 0, req.body.normalRange || null]
  );
  return sendSuccess(res, 201, 'Lab test created', { test: result.rows[0] });
});

const listOrders = asyncHandler(async (req, res) => {
  const values = [];
  let where = '';
  if (req.user.role === 'patient') {
    values.push(req.user.id);
    where = 'WHERE patients.user_id = $1';
  } else if (req.query.status) {
    values.push(req.query.status);
    where = 'WHERE lab_orders.status = $1';
  }
  const result = await pool.query(
    `SELECT lab_orders.*, patients.full_name AS patient_name, lab_tests.name AS test_name,
      users.full_name AS doctor_name
     FROM lab_orders JOIN patients ON patients.id = lab_orders.patient_id
     JOIN lab_tests ON lab_tests.id = lab_orders.lab_test_id
     JOIN doctors ON doctors.id = lab_orders.doctor_id
     JOIN users ON users.id = doctors.user_id ${where}
     ORDER BY lab_orders.ordered_at DESC`,
    values
  );
  return sendSuccess(res, 200, 'Lab orders retrieved', { items: result.rows });
});

const createOrder = asyncHandler(async (req, res) => {
  let doctorId = req.body.doctorId;
  if (req.user.role === 'doctor') {
    const doctor = await pool.query('SELECT id FROM doctors WHERE user_id = $1', [req.user.id]);
    if (!doctor.rows[0]) throw new AppError('Doctor profile not found', 404);
    doctorId = doctor.rows[0].id;
  }

  const result = await pool.query(
    `INSERT INTO lab_orders (patient_id, doctor_id, lab_test_id, appointment_id, admission_id, remarks)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [
      req.body.patientId, doctorId, req.body.labTestId, req.body.appointmentId || null,
      req.body.admissionId || null, req.body.remarks || null,
    ]
  );
  return sendSuccess(res, 201, 'Lab order created', { order: result.rows[0] });
});

const updateOrder = asyncHandler(async (req, res) => {
  const completed = req.body.status === 'completed';
  const result = await pool.query(
    `UPDATE lab_orders SET status = $1, result = $2, remarks = $3,
      completed_at = CASE WHEN $4 THEN NOW() ELSE completed_at END,
      performed_by = CASE WHEN $4 THEN $5 ELSE performed_by END
     WHERE id = $6 RETURNING *`,
    [req.body.status, req.body.result || null, req.body.remarks || null, completed, req.user.id, req.params.id]
  );
  if (!result.rows[0]) throw new AppError('Lab order not found', 404);
  return sendSuccess(res, 200, 'Lab order updated', { order: result.rows[0] });
});

module.exports = { listTests, createTest, listOrders, createOrder, updateOrder };
