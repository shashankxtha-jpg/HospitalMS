const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/appointment.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validateRequest = require('../middlewares/validate.middleware');

const router = express.Router();
router.use(authenticate);
const appointmentStatusRule = body('status')
  .customSanitizer((status) => status === 'in_consultaion' ? 'in_consultation' : status)
  .isIn(['scheduled', 'checked_in', 'in_consultation', 'in_consultaion', 'completed', 'cancelled', 'no_show']);

router.get('/my-appointments', authorize('doctor'), [
  query('filter').optional().isIn(['today', 'upcoming', 'past']).withMessage('Choose today, upcoming, or past'),
  validateRequest,
], controller.listMyAppointments);

router.get('/', [
  query('doctorId').optional().isInt(), query('patientId').optional().isInt(),
  query('date').optional().isISO8601(), validateRequest,
], controller.listAppointments);
router.get('/:id', [param('id').isInt().withMessage('Appointment id must be a number'), validateRequest], controller.getAppointment);
router.post('/', authorize('admin', 'receptionist', 'doctor'), [
  body('patientId').isInt(),
  body('doctorId').if((value, { req }) => req.user.role !== 'doctor').isInt(),
  body('appointmentDate').isISO8601().withMessage('Enter a valid appointment date'),
  body('appointmentTime').matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/).withMessage('Enter a valid appointment time'),
  body('reason').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 2000 }),
  validateRequest,
], controller.createAppointment);
router.patch('/:id/status', authorize('admin', 'receptionist', 'doctor', 'nurse'), [
  param('id').isInt(), appointmentStatusRule, validateRequest,
], controller.updateAppointmentStatus);
router.patch('/:id', authorize('admin', 'receptionist', 'doctor', 'nurse'), [
  param('id').isInt(), appointmentStatusRule,
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 2000 }), validateRequest,
], controller.updateAppointment);

module.exports = router;
