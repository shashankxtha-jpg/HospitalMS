const express = require('express');
const { body } = require('express-validator');
const { login, registerPatient, createStaff, staffRoles } = require('../controllers/auth.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validateRequest = require('../middlewares/validate.middleware');

const router = express.Router();
const emailRule = body('email').trim().isEmail().withMessage('Enter a valid email address');
const passwordRule = body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long');

router.post('/login', [emailRule, passwordRule, validateRequest], login);

router.post('/register', [
  body('role').not().exists().withMessage('Public registration cannot choose a role'),
  body('fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2 to 100 characters'),
  emailRule,
  passwordRule,
  body('dateOfBirth').isISO8601().toDate().withMessage('Enter a valid date of birth'),
  body('gender').isIn(['male', 'female', 'other']).withMessage('Choose a valid gender'),
  body('phone').optional({ checkFalsy: true }).trim().isLength({ max: 20 }),
  body('bloodGroup').optional({ checkFalsy: true }).isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  validateRequest,
], registerPatient);

router.post('/staff', authenticate, authorize('admin'), [
  body('fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2 to 100 characters'),
  emailRule,
  passwordRule,
  body('role').isIn(staffRoles).withMessage('Choose a valid staff role'),
  validateRequest,
], createStaff);

module.exports = router;
