const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const staffRoles = ['doctor', 'receptionist', 'nurse', 'lab_technician', 'pharmacist'];

function createToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new AppError('JWT_SECRET is not configured', 500);
  }

  return jwt.sign(
    { userId: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
}

function userResponse(user) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
  };
}

async function addPatientProfile(client, userId, details) {
  const temporaryCode = `TEMP-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const patient = await client.query(
    `INSERT INTO patients (
      patient_code, user_id, full_name, date_of_birth, gender, phone, email, address,
      blood_group, emergency_contact_name, emergency_contact_phone
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    RETURNING id`,
    [
      temporaryCode, userId, details.fullName, details.dateOfBirth, details.gender,
      details.phone || null, details.email, details.address || null, details.bloodGroup || null,
      details.emergencyContactName || null, details.emergencyContactPhone || null,
    ]
  );

  const patientCode = `PAT-${String(patient.rows[0].id).padStart(6, '0')}`;
  await client.query('UPDATE patients SET patient_code = $1 WHERE id = $2', [patientCode, patient.rows[0].id]);
}

const login = asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase();
  const result = await pool.query(
    `SELECT users.id, users.full_name, users.email, users.password_hash, users.is_active,
            roles.name AS role
     FROM users JOIN roles ON roles.id = users.role_id
     WHERE users.email = $1`,
    [email]
  );
  const user = result.rows[0];

  if (!user || !user.is_active || !(await bcrypt.compare(req.body.password, user.password_hash))) {
    throw new AppError('Email or password is incorrect', 401);
  }

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: { token: createToken(user), user: userResponse(user) },
  });
});

const registerPatient = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const role = await client.query('SELECT id FROM roles WHERE name = $1', ['patient']);
    if (!role.rows[0]) {
      throw new AppError('Patient role is not configured', 500);
    }

    const user = await client.query(
      `INSERT INTO users (role_id, full_name, email, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, full_name, email`,
      [role.rows[0].id, req.body.fullName, req.body.email.toLowerCase(), passwordHash]
    );
    await addPatientProfile(client, user.rows[0].id, req.body);
    await client.query('COMMIT');

    const account = { ...user.rows[0], role: 'patient' };
    res.status(201).json({
      success: true,
      message: 'Patient account created',
      data: { token: createToken(account), user: userResponse(account) },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

const createStaff = asyncHandler(async (req, res) => {
  const roleName = req.body.role;
  if (!staffRoles.includes(roleName)) {
    throw new AppError('Choose a valid staff role', 422);
  }

  const passwordHash = await bcrypt.hash(req.body.password, 12);
  const result = await pool.query(
    `INSERT INTO users (role_id, full_name, email, password_hash)
     SELECT id, $1, $2, $3 FROM roles WHERE name = $4
     RETURNING id, full_name, email`,
    [req.body.fullName, req.body.email.toLowerCase(), passwordHash, roleName]
  );
  const user = result.rows[0];
  if (!user) {
    throw new AppError('Staff role is not configured', 500);
  }

  res.status(201).json({
    success: true,
    message: 'Staff account created',
    data: { user: userResponse({ ...user, role: roleName }) },
  });
});

module.exports = { login, registerPatient, createStaff, staffRoles };
