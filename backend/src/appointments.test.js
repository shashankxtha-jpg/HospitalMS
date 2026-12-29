jest.mock('./config/db', () => ({
  query: jest.fn(),
}));

const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('./app');
const pool = require('./config/db');

const doctor = {
  id: 41,
  full_name: 'Doctor One',
  email: 'doctor@example.com',
  is_active: true,
  role: 'doctor',
};

function tokenFor(user = doctor) {
  return jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET);
}

function authenticateAs(user = doctor) {
  pool.query.mockResolvedValueOnce({ rows: [user] });
  return tokenFor(user);
}

describe('doctor appointment workflow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'appointment-test-secret';
  });

  test('doctor retrieves appointments scoped to their authenticated user id', async () => {
    const token = authenticateAs();
    const ownAppointment = { id: 7, patient_id: 3, doctor_id: 12, patient_name: 'Patient One' };
    pool.query.mockResolvedValueOnce({ rows: [ownAppointment] });

    const response = await request(app)
      .get('/api/v1/appointments/my-appointments?filter=today')
      .set('Authorization', `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.data.items).toEqual([ownAppointment]);
    expect(pool.query.mock.calls[1][0]).toContain('doctors.user_id = $1');
    expect(pool.query.mock.calls[1][1]).toEqual([doctor.id]);
    expect(pool.query.mock.calls[1][0]).toContain('appointments.appointment_date = CURRENT_DATE');
  });

  test('doctor cannot retrieve another doctor appointments through the general list filter', async () => {
    const token = authenticateAs();
    pool.query.mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .get('/api/v1/appointments?doctorId=999')
      .set('Authorization', `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(pool.query.mock.calls[1][0]).toContain('doctors.user_id = $1');
    expect(pool.query.mock.calls[1][1]).toEqual([doctor.id]);
    expect(pool.query.mock.calls[1][1]).not.toContain('999');
  });

  test('doctor cannot retrieve another doctors appointment by id', async () => {
    const token = authenticateAs();
    pool.query.mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .get('/api/v1/appointments/99')
      .set('Authorization', `Bearer ${token}`);

    expect(response.statusCode).toBe(404);
    expect(pool.query.mock.calls[1][0]).toContain('doctors.user_id = $2');
    expect(pool.query.mock.calls[1][1]).toEqual(['99', doctor.id]);
  });

  test('doctor can update status on their own appointment', async () => {
    const token = authenticateAs();
    const updated = { id: 7, status: 'checked_in' };
    pool.query.mockResolvedValueOnce({ rows: [updated] });

    const response = await request(app)
      .patch('/api/v1/appointments/7/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'checked_in' });

    expect(response.statusCode).toBe(200);
    expect(response.body.data.appointment).toEqual(updated);
    expect(pool.query.mock.calls[1][0]).toContain('doctor_id = (SELECT id FROM doctors WHERE user_id = $3)');
    expect(pool.query.mock.calls[1][1]).toEqual(['checked_in', '7', doctor.id]);
  });

  test('doctor can create an appointment assigned to their own doctor profile', async () => {
    const token = authenticateAs();
    const created = { id: 8, patient_id: 3, doctor_id: 12 };
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 12 }] })
      .mockResolvedValueOnce({ rows: [created] });

    const response = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ patientId: 3, appointmentDate: '2030-03-01', appointmentTime: '10:00' });

    expect(response.statusCode).toBe(201);
    expect(pool.query.mock.calls[1][0]).toContain('SELECT id FROM doctors WHERE user_id = $1');
    expect(pool.query.mock.calls[1][1]).toEqual([doctor.id]);
    expect(pool.query.mock.calls[2][1]).toEqual([3, 12, '2030-03-01', '10:00', null, null, doctor.id]);
  });

  test('the in_consultaion status spelling is accepted and normalized', async () => {
    const token = authenticateAs();
    pool.query.mockResolvedValueOnce({ rows: [{ id: 7, status: 'in_consultation' }] });

    const response = await request(app)
      .patch('/api/v1/appointments/7/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'in_consultaion' });

    expect(response.statusCode).toBe(200);
    expect(pool.query.mock.calls[1][1]).toEqual(['in_consultation', '7', doctor.id]);
  });

  test('doctor cannot update another doctors appointment', async () => {
    const token = authenticateAs();
    pool.query.mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .patch('/api/v1/appointments/99/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed' });

    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe('Appointment not found');
    expect(pool.query.mock.calls[1][0]).toContain('doctor_id = (SELECT id FROM doctors WHERE user_id = $3)');
    expect(pool.query.mock.calls[1][1]).toEqual(['completed', '99', doctor.id]);
  });

  test('doctor cannot update another doctors appointment through the existing update route', async () => {
    const token = authenticateAs();
    pool.query.mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .patch('/api/v1/appointments/99')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed' });

    expect(response.statusCode).toBe(404);
    expect(pool.query.mock.calls[1][0]).toContain('doctor_id = (SELECT id FROM doctors WHERE user_id = $4)');
    expect(pool.query.mock.calls[1][1]).toEqual(['completed', null, '99', doctor.id]);
  });

  test('unauthenticated requests to doctor appointments are rejected', async () => {
    const response = await request(app).get('/api/v1/appointments/my-appointments');

    expect(response.statusCode).toBe(401);
    expect(response.body.message).toBe('Authentication token is required');
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('existing receptionist appointment status updates still work', async () => {
    const receptionist = { ...doctor, id: 22, role: 'receptionist' };
    const token = authenticateAs(receptionist);
    const updated = { id: 5, status: 'completed' };
    pool.query.mockResolvedValueOnce({ rows: [updated] });

    const response = await request(app)
      .patch('/api/v1/appointments/5')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed' });

    expect(response.statusCode).toBe(200);
    expect(response.body.data.appointment).toEqual(updated);
    expect(pool.query.mock.calls[1][0]).toContain('WHERE id = $3 RETURNING *');
    expect(pool.query.mock.calls[1][1]).toEqual(['completed', null, '5']);
  });

  test.each(['today', 'upcoming', 'past'])('doctor can filter appointments by %s', async (filter) => {
    const token = authenticateAs();
    pool.query.mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .get(`/api/v1/appointments/my-appointments?filter=${filter}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    const sql = pool.query.mock.calls[1][0];
    expect(sql).toContain('doctors.user_id = $1');
    if (filter === 'today') expect(sql).toContain('appointments.appointment_date = CURRENT_DATE');
    if (filter === 'upcoming') expect(sql).toContain('appointments.appointment_date > CURRENT_DATE');
    if (filter === 'past') expect(sql).toContain('appointments.appointment_date < CURRENT_DATE');
  });
});
