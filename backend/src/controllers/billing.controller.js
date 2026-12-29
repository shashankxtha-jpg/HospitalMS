const pool = require('../config/db');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const sendSuccess = require('../utils/response');

function invoiceNumber(id) {
  return `INV-${String(id).padStart(6, '0')}`;
}

const listInvoices = asyncHandler(async (req, res) => {
  const values = [];
  let where = '';
  if (req.user.role === 'patient') {
    values.push(req.user.id);
    where = 'WHERE patients.user_id = $1';
  } else if (req.query.status) {
    values.push(req.query.status);
    where = 'WHERE invoices.status = $1';
  }
  const result = await pool.query(
    `SELECT invoices.*, patients.full_name AS patient_name, patients.patient_code
     FROM invoices JOIN patients ON patients.id = invoices.patient_id ${where}
     ORDER BY invoices.created_at DESC`, values
  );
  return sendSuccess(res, 200, 'Invoices retrieved', { items: result.rows });
});

const createInvoice = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const discount = Number(req.body.discount || 0);
    const total = req.body.items.reduce((sum, item) => sum + (Number(item.quantity) * Number(item.unitPrice)), 0);
    if (discount > total) throw new AppError('Discount cannot be greater than the item total', 422);
    const invoice = await client.query(
      `INSERT INTO invoices (invoice_number, patient_id, appointment_id, admission_id, total_amount, discount, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        `TEMP-${Date.now()}-${Math.floor(Math.random() * 100000)}`, req.body.patientId,
        req.body.appointmentId || null, req.body.admissionId || null, total, discount, req.user.id,
      ]
    );
    for (const item of req.body.items) {
      const amount = Number(item.quantity) * Number(item.unitPrice);
      await client.query(
        `INSERT INTO invoice_items (invoice_id, item_type, description, quantity, unit_price, amount)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [invoice.rows[0].id, item.itemType, item.description, item.quantity, item.unitPrice, amount]
      );
    }
    const number = invoiceNumber(invoice.rows[0].id);
    const updated = await client.query('UPDATE invoices SET invoice_number = $1 WHERE id = $2 RETURNING *', [number, invoice.rows[0].id]);
    await client.query('COMMIT');
    return sendSuccess(res, 201, 'Invoice created', { invoice: updated.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

const recordPayment = asyncHandler(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const invoice = await client.query('SELECT * FROM invoices WHERE id = $1 FOR UPDATE', [req.params.id]);
    const current = invoice.rows[0];
    if (!current || current.status === 'cancelled') throw new AppError('Payable invoice not found', 404);
    const amount = Number(req.body.amount);
    const amountDue = Number(current.total_amount) - Number(current.discount) - Number(current.paid_amount);
    if (amount > amountDue) throw new AppError('Payment cannot be greater than the remaining balance', 422);
    const payment = await client.query(
      `INSERT INTO payments (invoice_id, amount, method, reference, received_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.params.id, amount, req.body.method, req.body.reference || null, req.user.id]
    );
    const newPaidAmount = Number(current.paid_amount) + amount;
    const finalStatus = newPaidAmount === Number(current.total_amount) - Number(current.discount) ? 'paid' : 'partial';
    const updated = await client.query(
      'UPDATE invoices SET paid_amount = $1, status = $2 WHERE id = $3 RETURNING *',
      [newPaidAmount, finalStatus, req.params.id]
    );
    await client.query('COMMIT');
    return sendSuccess(res, 201, 'Payment recorded', { payment: payment.rows[0], invoice: updated.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

module.exports = { listInvoices, createInvoice, recordPayment };
