jest.mock('./config/db', () => ({
  query: jest.fn(),
}));

const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('./app');
const pool = require('./config/db');

describe('API basics', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'test-secret';
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  test('GET /api/v1/health confirms the database connection', async () => {
    pool.query.mockResolvedValue({ rows: [{ '?column?': 1 }] });

    const response = await request(app).get('/api/v1/health');

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: 'API is healthy',
      data: { database: 'connected' },
    });
  });

  test('GET /api/v1/health returns 503 when the database is unavailable', async () => {
    pool.query.mockRejectedValue(new Error('Connection refused'));

    const response = await request(app).get('/api/v1/health');

    expect(response.statusCode).toBe(503);
    expect(response.body).toEqual({
      success: false,
      message: 'Database is unavailable',
    });
  });

  test('returns a consistent response for an unknown route', async () => {
    const response = await request(app).get('/api/v1/not-a-route');

    expect(response.statusCode).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toContain('was not found');
  });

  test('POST /api/v1/auth/login returns a JWT for valid credentials', async () => {
    const passwordHash = await bcrypt.hash('safe-password', 12);
    pool.query.mockResolvedValue({
      rows: [{
        id: 1,
        full_name: 'Nirog Admin',
        email: 'admin@example.com',
        password_hash: passwordHash,
        is_active: true,
        role: 'admin',
      }],
    });

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@example.com', password: 'safe-password' });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user.role).toBe('admin');
    expect(response.body.data.token).toEqual(expect.any(String));
  });

  test('public registration rejects a role supplied by the client', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Unsafe User',
        email: 'unsafe@example.com',
        password: 'safe-password',
        dateOfBirth: '2000-01-01',
        gender: 'other',
        role: 'admin',
      });

    expect(response.statusCode).toBe(422);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe('Validation failed');
  });
});
