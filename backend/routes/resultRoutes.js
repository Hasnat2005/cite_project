const express = require('express');
const { auth, requireRole } = require('../middleware/auth');
const { myResults, myCgpa } = require('../controllers/resultController');

const router = express.Router();
router.use(auth, requireRole('student'));
router.get('/my', myResults);
router.get('/cgpa', myCgpa);
module.exports = router;
