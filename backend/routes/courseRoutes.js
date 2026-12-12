const express = require('express');
const { auth, requireRole } = require('../middleware/auth');
const { listCourses } = require('../controllers/registrationController');

const router = express.Router();
router.get('/', auth, requireRole('student'), listCourses);
module.exports = router;
