const express = require('express');
const { auth, requireRole } = require('../middleware/auth');
const rateLimit = require('../middleware/rateLimit');
const { getMyChallan, payChallan, verifyChallan } = require('../controllers/feeController');

const router = express.Router();

router.get('/my-challan', auth, requireRole('student'), getMyChallan);
router.post('/pay/:challanId', auth, requireRole('student'), payChallan);
router.get('/verify/:challanNumber', rateLimit({ windowMs: 60_000, max: 120, keyPrefix: 'verify' }), verifyChallan);

module.exports = router;
