const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/patient.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validateRequest = require('../middlewares/validate.middleware');

const router = express.Router();
const patientRules = [
  body('fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2 to 100 characters'),
  body('dateOfBirth').isISO8601().withMessage('Enter a valid date of birth'),
  body('gender').isIn(['male', 'female', 'other']).withMessage('Choose a valid gender'),
  body('phone').optional({ checkFalsy: true }).trim().isLength({ max: 20 }),
  body('email').optional({ checkFalsy: true }).isEmail().withMessage('Enter a valid email address'),
  body('bloodGroup').optional({ checkFalsy: true }).isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
];

router.use(authenticate);
router.get('/', [query('search').optional().trim().isLength({ max: 100 }), validateRequest], controller.listPatients);
router.get('/:id', [param('id').isInt().withMessage('Patient id must be a number'), validateRequest], controller.getPatient);
router.post('/', authorize('admin', 'receptionist', 'nurse'), [...patientRules, validateRequest], controller.createPatient);
router.put('/:id', authorize('admin', 'receptionist', 'nurse'), [param('id').isInt(), ...patientRules, validateRequest], controller.updatePatient);

module.exports = router;
