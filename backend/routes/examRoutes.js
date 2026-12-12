const express = require('express');
const { auth, requireRole } = require('../middleware/auth');
const c = require('../controllers/examController');

const router = express.Router();
router.use(auth, requireRole('student'));
router.get('/datesheet/my', c.myDateSheet);
router.get('/available', c.availableExams);
router.post('/:id/start', c.startExam);
router.patch('/:id/answer', c.saveAnswer);
router.post('/:id/submit', c.submitExam);
module.exports = router;
