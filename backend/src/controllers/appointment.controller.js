const pool = require('../config/db');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendSuccess = require('../utils/response');

const appointmentSelect = `SELECT appointments.*, patients.full_name AS patient_name, patients.patient_code,
  users.full_name AS doctor_name
  FROM appointments JOIN patients ON patients.id = appointments.patient_id
  JOIN doctors ON doctors.id = appointments.doctor_id
  JOIN users ON users.id = doctors.user_id`;

const listAppointments = asyncHandler(async (req, res) => {
  const values = [];
  const filters = [];

  if (req.user.role === 'patient') {
    values.push(req.user.id);
    filters.push(`patients.user_id = $${values.length}`);
  } else {
    if (req.user.role === 'doctor') {
      values.push(req.user.id);
      filters.push(`doctors.user_id = $${values.length}`);
    }

    for (const field of ['doctorId', 'patientId', 'date']) {
      if (!req.query[field] || (req.user.role === 'doctor' && field === 'doctorId')) continue;
      values.push(req.query[field]);
      const column = field === 'doctorId'
        ? 'appointments.doctor_id'
        : field === 'patientId' ? 'appointments.patient_id' : 'appointments.appointment_date';
      filters.push(`${column} = $${values.length}`);
    }
  }

  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const result = await pool.query(
    `${appointmentSelect} ${where}
     ORDER BY appointments.appointment_date DESC, appointments.appointment_time DESC`,
    values
  );
  return sendSuccess(res, 200, 'Appointments retrieved', { items: result.rows });
});

const listMyAppointments = asyncHandler(async (req, res) => {
  const filters = ['doctors.user_id = $1'];
  const values = [req.user.id];
  const dateFilters = {
    today: 'appointments.appointment_date = CURRENT_DATE',
    upcoming: 'appointments.appointment_date > CURRENT_DATE',
    past: 'appointments.appointment_date < CURRENT_DATE',
  };

  if (req.query.filter) filters.push(dateFilters[req.query.filter]);

  const direction = req.query.filter === 'past' ? 'DESC' : 'ASC';
  const result = await pool.query(
    `${appointmentSelect}
     WHERE ${filters.join(' AND ')}
     ORDER BY appointments.appointment_date ${direction}, appointments.appointment_time ${direction}`,
    values
  );
  return sendSuccess(res, 200, 'Doctor appointments retrieved', { items: result.rows });
});

const getAppointment = asyncHandler(async (req, res) => {
  const values = [req.params.id];
  const filters = ['appointments.id = $1'];

  if (req.user.role === 'patient') {
    values.push(req.user.id);
    filters.push(`patients.user_id = $${values.length}`);
  } else if (req.user.role === 'doctor') {
    values.push(req.user.id);
    filters.push(`doctors.user_id = $${values.length}`);
  }

  const result = await pool.query(
    `${appointmentSelect} WHERE ${filters.join(' AND ')}`,
    values
  );
  if (!result.rows[0]) throw new AppError('Appointment not found', 404);
  return sendSuccess(res, 200, 'Appointment retrieved', { appointment: result.rows[0] });
});

async function getPatientProfileId(userId) {
  const result = await pool.query('SELECT id FROM patients WHERE user_id = $1', [userId]);
  return result.rows[0] ? result.rows[0].id : null;
}

const createAppointment = asyncHandler(async (req, res) => {
  let patientId = req.body.patientId;
  let doctorId = req.body.doctorId;

  if (req.user.role === 'patient') {
    // Patients book for themselves only
    patientId = await getPatientProfileId(req.user.id);
    if (!patientId) throw new AppError('Patient profile not found', 404);
  }

  if (req.user.role === 'doctor') {
    const doctor = await pool.query('SELECT id FROM doctors WHERE user_id = $1', [req.user.id]);
    if (!doctor.rows[0]) throw new AppError('Doctor profile not found', 404);
    doctorId = doctor.rows[0].id;
  }

  // Doctor role already overrode doctorId above; patient/admin/receptionist use body value
  const result = await pool.query(
    `INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, reason, notes, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [
      patientId, doctorId, req.body.appointmentDate, req.body.appointmentTime,
      req.body.reason || null, req.body.notes || null, req.user.id,
    ]
  );
  return sendSuccess(res, 201, 'Appointment created', { appointment: result.rows[0] });
});

const updateAppointment = asyncHandler(async (req, res) => {
  const isDoctor = req.user.role === 'doctor';
  const ownership = isDoctor ? ' AND doctor_id = (SELECT id FROM doctors WHERE user_id = $4)' : '';
  const values = [req.body.status, req.body.notes || null, req.params.id];
  if (isDoctor) values.push(req.user.id);

  const result = await pool.query(
    `UPDATE appointments SET status = $1, notes = $2
     WHERE id = $3${ownership} RETURNING *`,
    values
  );
  if (!result.rows[0]) throw new AppError('Appointment not found', 404);
  return sendSuccess(res, 200, 'Appointment updated', { appointment: result.rows[0] });
});

const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const isDoctor = req.user.role === 'doctor';
  const ownership = isDoctor ? ' AND doctor_id = (SELECT id FROM doctors WHERE user_id = $3)' : '';
  const values = [req.body.status, req.params.id];
  if (isDoctor) values.push(req.user.id);

  const result = await pool.query(
    `UPDATE appointments SET status = $1
     WHERE id = $2${ownership} RETURNING *`,
    values
  );
  if (!result.rows[0]) throw new AppError('Appointment not found', 404);
  return sendSuccess(res, 200, 'Appointment status updated', { appointment: result.rows[0] });
});

module.exports = {
  listAppointments,
  listMyAppointments,
  getAppointment,
  createAppointment,
  updateAppointment,
  updateAppointmentStatus,
};
