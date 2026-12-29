const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/pharmacy.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validateRequest = require('../middlewares/validate.middleware');

const router = express.Router();
const medicineRules = [
  body('name').trim().isLength({ min: 2, max: 150 }),
  body('genericName').optional({ checkFalsy: true }).trim().isLength({ max: 150 }),
  body('category').optional({ checkFalsy: true }).trim().isLength({ max: 50 }),
  body('unitPrice').isFloat({ min: 0 }), body('stockQuantity').isInt({ min: 0 }),
  body('reorderLevel').isInt({ min: 0 }), body('expiryDate').optional({ checkFalsy: true }).isISO8601(),
];

router.use(authenticate);
router.get('/medicines', controller.listMedicines);
router.post('/medicines', authorize('admin', 'pharmacist'), [...medicineRules, validateRequest], controller.createMedicine);
router.put('/medicines/:id', authorize('admin', 'pharmacist'), [param('id').isInt(), ...medicineRules, validateRequest], controller.updateMedicine);
router.get('/prescriptions', [query('status').optional().isIn(['pending', 'dispensed', 'cancelled']), validateRequest], controller.listPrescriptions);
router.post('/prescriptions', authorize('admin', 'doctor'), [
  body('patientId').isInt(), body('doctorId').isInt(), body('appointmentId').optional({ checkFalsy: true }).isInt(),
  body('admissionId').optional({ checkFalsy: true }).isInt(), body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 2000 }),
  body('items').isArray({ min: 1 }).withMessage('Add at least one prescription item'),
  body('items.*.medicineId').isInt(), body('items.*.dosage').trim().isLength({ min: 1, max: 50 }),
  body('items.*.frequency').trim().isLength({ min: 1, max: 50 }), body('items.*.durationDays').isInt({ min: 1 }),
  body('items.*.quantity').isInt({ min: 1 }), body('items.*.instructions').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
  validateRequest,
], controller.createPrescription);
router.patch('/prescriptions/:id/dispense', authorize('admin', 'pharmacist'), [param('id').isInt(), validateRequest], controller.dispensePrescription);
module.exports = router;
