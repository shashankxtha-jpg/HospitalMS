const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/admission.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validateRequest = require('../middlewares/validate.middleware');

const router = express.Router();
router.use(authenticate);
router.get('/', [query('status').optional().isIn(['admitted', 'discharged']), validateRequest], controller.listAdmissions);
router.post('/', authorize('admin', 'receptionist', 'nurse', 'doctor'), [
  body('patientId').isInt(),
  body('doctorId').if((value, { req }) => req.user.role !== 'doctor').isInt(),
  body('bedId').optional({ checkFalsy: true }).isInt(),
  body('diagnosis').optional({ checkFalsy: true }).trim().isLength({ max: 2000 }), validateRequest,
], controller.createAdmission);
router.patch('/:id/discharge', authorize('admin', 'doctor', 'nurse'), [
  param('id').isInt(), body('dischargeSummary').optional({ checkFalsy: true }).trim().isLength({ max: 5000 }), validateRequest,
], controller.dischargeAdmission);
module.exports = router;
