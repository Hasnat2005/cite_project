const express = require('express');
const { auth, requireRole } = require('../middleware/auth');
const { adminListChallans, rejectChallan } = require('../controllers/feeController');
const a = require('../controllers/adminController');

const router = express.Router();
const admin = requireRole('admin');
const staff = requireRole('admin', 'teacher');
router.use(auth);

router.get('/stats', admin, a.stats);
router.get('/challans', admin, adminListChallans);
router.patch('/challans/:id/reject', admin, rejectChallan);

router.get('/courses', staff, a.listCourses);
router.post('/courses', admin, a.createCourse);
router.patch('/courses/:id', admin, a.updateCourse);
router.get('/courses/:id/registrations', admin, a.courseRegistrations);

router.get('/windows', admin, a.listWindows);
router.patch('/window', admin, a.setWindow);
router.get('/students', admin, a.searchStudents);

router.get('/exams', staff, a.listExams);
router.post('/exams', staff, a.createExam);
router.patch('/exams/:id', admin, a.updateExam);
router.patch('/datesheet/publish', admin, a.publishDateSheet);

router.patch('/results/publish', admin, a.publishResults);
router.get('/results', staff, a.examResults);
router.put('/results/marks', staff, a.setMarks);

module.exports = router;
