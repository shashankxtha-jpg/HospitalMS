require('dotenv').config({ path: require('path').resolve(__dirname, '../../../.env') });

const bcrypt = require('bcryptjs');
const pool = require('../config/db');

const roleNames = ['admin', 'doctor', 'receptionist', 'nurse', 'lab_technician', 'pharmacist', 'patient'];

async function seedAdmin() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD in .env before seeding the admin.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const role of roleNames) {
      await client.query('INSERT INTO roles (name) VALUES ($1) ON CONFLICT (name) DO NOTHING', [role]);
    }

    const adminRole = await client.query('SELECT id FROM roles WHERE name = $1', ['admin']);
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await client.query(
      `INSERT INTO users (role_id, full_name, email, password_hash)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
      [adminRole.rows[0].id, ADMIN_NAME, ADMIN_EMAIL.toLowerCase(), passwordHash]
    );
    await client.query('COMMIT');
    console.log('Roles and admin account are ready.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seedAdmin().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
