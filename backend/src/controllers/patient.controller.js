const pool = require('../config/db');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendSuccess = require('../utils/response');

function patientCode(id) {
  return `PAT-${String(id).padStart(6, '0')}`;
}

const listPatients = asyncHandler(async (req, res) => {
  const values = [];
  const filters = [];

  if (req.user.role === 'patient') {
    values.push(req.user.id);
    filters.push(`patients.user_id = $${values.length}`);
  } else if (req.query.search) {
    values.push(`%${req.query.search.trim()}%`);
    filters.push(`(patients.full_name ILIKE $${values.length} OR patients.patient_code ILIKE $${values.length} OR patients.phone ILIKE $${values.length})`);
  }

  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT id, patient_code, full_name, date_of_birth, gender, phone, email, blood_group, created_at
     FROM patients ${where} ORDER BY id DESC`,
    values
  );
  return sendSuccess(res, 200, 'Patients retrieved', { items: result.rows });
});

const getPatient = asyncHandler(async (req, res) => {
  const result = await pool.query('SELECT * FROM patients WHERE id = $1', [req.params.id]);
  const patient = result.rows[0];
  if (!patient) throw new AppError('Patient not found', 404);
  if (req.user.role === 'patient' && patient.user_id !== req.user.id) {
    throw new AppError('You can only view your own patient record', 403);
  }
  return sendSuccess(res, 200, 'Patient retrieved', { patient });
});

const createPatient = asyncHandler(async (req, res) => {
  const temporaryCode = `TEMP-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const result = await pool.query(
    `INSERT INTO patients (
      patient_code, full_name, date_of_birth, gender, phone, email, address,
      blood_group, emergency_contact_name, emergency_contact_phone
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
    [
      temporaryCode, req.body.fullName, req.body.dateOfBirth, req.body.gender,
      req.body.phone || null, req.body.email || null, req.body.address || null,
      req.body.bloodGroup || null, req.body.emergencyContactName || null,
      req.body.emergencyContactPhone || null,
    ]
  );
  const patient = result.rows[0];
  patient.patient_code = patientCode(patient.id);
  await pool.query('UPDATE patients SET patient_code = $1 WHERE id = $2', [patient.patient_code, patient.id]);
  return sendSuccess(res, 201, 'Patient created', { patient });
});

const updatePatient = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `UPDATE patients SET full_name = $1, date_of_birth = $2, gender = $3, phone = $4,
      email = $5, address = $6, blood_group = $7, emergency_contact_name = $8,
      emergency_contact_phone = $9
     WHERE id = $10 RETURNING *`,
    [
      req.body.fullName, req.body.dateOfBirth, req.body.gender, req.body.phone || null,
      req.body.email || null, req.body.address || null, req.body.bloodGroup || null,
      req.body.emergencyContactName || null, req.body.emergencyContactPhone || null, req.params.id,
    ]
  );
  if (!result.rows[0]) throw new AppError('Patient not found', 404);
  return sendSuccess(res, 200, 'Patient updated', { patient: result.rows[0] });
});

module.exports = { listPatients, getPatient, createPatient, updatePatient };
