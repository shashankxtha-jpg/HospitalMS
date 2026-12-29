const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/billing.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validateRequest = require('../middlewares/validate.middleware');

const router = express.Router();
router.use(authenticate);
router.get('/invoices', [query('status').optional().isIn(['unpaid', 'partial', 'paid', 'cancelled']), validateRequest], controller.listInvoices);
router.post('/invoices', authorize('admin', 'receptionist'), [
  body('patientId').isInt(), body('appointmentId').optional({ checkFalsy: true }).isInt(),
  body('admissionId').optional({ checkFalsy: true }).isInt(), body('discount').optional().isFloat({ min: 0 }),
  body('items').isArray({ min: 1 }).withMessage('Add at least one invoice item'),
  body('items.*.itemType').isIn(['consultation', 'lab', 'medicine', 'bed', 'other']),
  body('items.*.description').trim().isLength({ min: 1, max: 200 }), body('items.*.quantity').isInt({ min: 1 }),
  body('items.*.unitPrice').isFloat({ min: 0 }), validateRequest,
], controller.createInvoice);
router.post('/invoices/:id/payments', authorize('admin', 'receptionist'), [
  param('id').isInt(), body('amount').isFloat({ gt: 0 }), body('method').isIn(['cash', 'card', 'online', 'insurance']),
  body('reference').optional({ checkFalsy: true }).trim().isLength({ max: 100 }), validateRequest,
], controller.recordPayment);
module.exports = router;
