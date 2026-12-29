const express = require('express');
const { body, param, query } = require('express-validator');
const doctorController = require('../controllers/doctor.controller');
const availabilityController = require('../controllers/availability.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validateRequest = require('../middlewares/validate.middleware');

const router = express.Router();
const doctorRules = [
  body('departmentId').optional({ checkFalsy: true }).isInt().withMessage('Department id must be a number'),
  body('specialization').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('licenseNumber').optional({ checkFalsy: true }).trim().isLength({ max: 50 }),
  body('phone').optional({ checkFalsy: true }).trim().isLength({ max: 20 }),
  body('consultationFee').optional().isFloat({ min: 0 }).withMessage('Consultation fee cannot be negative'),
];

// Patient: can list doctors; Doctor/Admin can create/update
router.get('/', doctorController.listDoctors);

// Patient: can view a doctor's availability by date
router.get('/:id/availability',
  [query('date').optional().isISO8601().withMessage('Use YYYY-MM-DD format')],
  validateRequest,
  availabilityController.getDoctorAvailability
);

router.post('/', authorize('admin'), [
  body('fullName').trim().isLength({ min: 2, max: 100 }),
  body('email').isEmail(),
  body('password').isLength({ min: 8 }),
  ...doctorRules,
  validateRequest,
], doctorController.createDoctor);
router.put('/:id', authorize('admin'), [param('id').isInt(), ...doctorRules, validateRequest], doctorController.updateDoctor);

module.exports = router;
