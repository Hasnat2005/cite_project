const express = require('express');
const { auth, requireRole } = require('../middleware/auth');
const { adminListChallans, rejectChallan } = require('../controllers/feeController');

const router = express.Router();
router.use(auth, requireRole('admin'));

router.get('/challans', adminListChallans);
router.patch('/challans/:id/reject', rejectChallan);

module.exports = router;
