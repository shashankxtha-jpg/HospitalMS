const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/laboratory.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validateRequest = require('../middlewares/validate.middleware');

const router = express.Router();
router.use(authenticate);
router.get('/tests', controller.listTests);
router.post('/tests', authorize('admin', 'lab_technician'), [
  body('name').trim().isLength({ min: 2, max: 100 }), body('price').optional().isFloat({ min: 0 }),
  body('description').optional({ checkFalsy: true }).trim().isLength({ max: 2000 }),
  body('normalRange').optional({ checkFalsy: true }).trim().isLength({ max: 100 }), validateRequest,
], controller.createTest);
router.get('/orders', [query('status').optional().isIn(['ordered', 'sample_collected', 'completed', 'cancelled']), validateRequest], controller.listOrders);
router.post('/orders', authorize('admin', 'doctor', 'nurse'), [
  body('patientId').isInt(),
  body('doctorId').if((value, { req }) => req.user.role !== 'doctor').isInt(),
  body('labTestId').isInt(),
  body('appointmentId').optional({ checkFalsy: true }).isInt(), body('admissionId').optional({ checkFalsy: true }).isInt(),
  body('remarks').optional({ checkFalsy: true }).trim().isLength({ max: 2000 }), validateRequest,
], controller.createOrder);
router.patch('/orders/:id', authorize('admin', 'lab_technician'), [
  param('id').isInt(), body('status').isIn(['ordered', 'sample_collected', 'completed', 'cancelled']),
  body('result').optional({ checkFalsy: true }).trim().isLength({ max: 5000 }),
  body('remarks').optional({ checkFalsy: true }).trim().isLength({ max: 2000 }), validateRequest,
], controller.updateOrder);
module.exports = router;
