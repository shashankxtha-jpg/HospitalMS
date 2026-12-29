const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendSuccess = require('../utils/response');

const listDoctors = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT doctors.id, users.full_name, users.email, departments.name AS department,
      doctors.department_id, doctors.specialization, doctors.license_number, doctors.phone,
      doctors.consultation_fee
     FROM doctors JOIN users ON users.id = doctors.user_id
     LEFT JOIN departments ON departments.id = doctors.department_id
     ORDER BY users.full_name`
  );
  return sendSuccess(res, 200, 'Doctors retrieved', { items: result.rows });
});

const createDoctor = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const role = await client.query('SELECT id FROM roles WHERE name = $1', ['doctor']);
    if (!role.rows[0]) throw new AppError('Doctor role is not configured', 500);
    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const user = await client.query(
      `INSERT INTO users (role_id, full_name, email, password_hash)
       VALUES ($1, $2, $3, $4) RETURNING id, full_name, email`,
      [role.rows[0].id, req.body.fullName, req.body.email.toLowerCase(), passwordHash]
    );
    const doctor = await client.query(
      `INSERT INTO doctors (user_id, department_id, specialization, license_number, phone, consultation_fee)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [
        user.rows[0].id, req.body.departmentId || null, req.body.specialization || null,
        req.body.licenseNumber || null, req.body.phone || null, req.body.consultationFee || 0,
      ]
    );
    await client.query('COMMIT');
    return sendSuccess(res, 201, 'Doctor created', { doctor: { ...doctor.rows[0], ...user.rows[0] } });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

const updateDoctor = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `UPDATE doctors SET department_id = $1, specialization = $2, license_number = $3,
      phone = $4, consultation_fee = $5 WHERE id = $6 RETURNING *`,
    [
      req.body.departmentId || null, req.body.specialization || null, req.body.licenseNumber || null,
      req.body.phone || null, req.body.consultationFee || 0, req.params.id,
    ]
  );
  if (!result.rows[0]) throw new AppError('Doctor not found', 404);
  return sendSuccess(res, 200, 'Doctor updated', { doctor: result.rows[0] });
});

module.exports = { listDoctors, createDoctor, updateDoctor };
