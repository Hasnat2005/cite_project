const mongoose = require('mongoose');
const User = require('../models/User');
const Course = require('../models/Course');
const Challan = require('../models/Challan');
const Registration = require('../models/Registration');
const RegistrationWindow = require('../models/RegistrationWindow');
const Exam = require('../models/Exam');
const Result = require('../models/Result');
const ExamAttempt = require('../models/ExamAttempt');
const Notification = require('../models/Notification');
const { clearCourseCache } = require('./registrationController');
const { gradeFor, round2 } = require('../utils/grading');

const isId = (id) => mongoose.Types.ObjectId.isValid(id);
const esc = (s) => String(s ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pageArgs = (q, def = 20) => {
  const limit = Math.min(Math.max(parseInt(q.limit) || def, 1), 200);
  const page = Math.max(parseInt(q.page) || 1, 1);
  return { limit, page, skip: (page - 1) * limit };
};
function sendCsv(res, filename, header, rows) {
  const cell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const body = [header, ...rows].map(r => r.map(cell).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(body);
}

// ---------- Dashboard ----------
async function stats(req, res, next) {
  try {
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const [totalStudents, paid, generated, rejected, registrationsToday, courses, defaulters] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      Challan.countDocuments({ status: 'paid' }),
      Challan.countDocuments({ status: 'generated' }),
      Challan.countDocuments({ status: 'rejected' }),
      Registration.countDocuments({ status: 'registered', createdAt: { $gte: startOfDay } }),
      Course.find().select('code title totalSeats enrolledCount semester').lean(),
      User.countDocuments({ role: 'student', feeDefaulter: true })
    ]);
    const nearlyFull = courses.filter(c => c.totalSeats - c.enrolledCount <= Math.max(1, Math.ceil(c.totalSeats * 0.1)))
      .map(c => ({ id: c._id, code: c.code, title: c.title, seatsLeft: Math.max(0, c.totalSeats - c.enrolledCount), totalSeats: c.totalSeats }));
    res.json({ totalStudents, challans: { paid, unpaid: generated, rejected }, defaulters, registrationsToday, nearlyFull, totalCourses: courses.length });
  } catch (e) { next(e); }
}

// ---------- Courses ----------
async function listCourses(req, res, next) {
  try {
    const { limit, page, skip } = pageArgs(req.query);
    const f = {};
    if (req.query.semester) f.semester = Number(req.query.semester);
    if (req.query.search) f.$or = [{ code: new RegExp(esc(req.query.search), 'i') }, { title: new RegExp(esc(req.query.search), 'i') }];
    const [items, total] = await Promise.all([Course.find(f).sort({ semester: 1, code: 1 }).skip(skip).limit(limit).lean(), Course.countDocuments(f)]);
    res.json({ courses: items.map(c => ({ ...c, id: c._id, seatsLeft: Math.max(0, c.totalSeats - c.enrolledCount) })), page, limit, total, pages: Math.ceil(total / limit) || 1 });
  } catch (e) { next(e); }
}

function validCourse(b, partial) {
  const errs = [];
  if (!partial || b.code !== undefined) if (!/^[A-Z]{2,4}\d{3}$/.test(String(b.code || '').toUpperCase())) errs.push('Code must look like CSC361');
  if (!partial || b.title !== undefined) if (!String(b.title || '').trim()) errs.push('Title is required');
  if (!partial || b.creditHours !== undefined) if (!(Number(b.creditHours) >= 1 && Number(b.creditHours) <= 6)) errs.push('Credit hours must be 1-6');
  if (!partial || b.semester !== undefined) if (!(Number(b.semester) >= 1 && Number(b.semester) <= 8)) errs.push('Semester must be 1-8');
  if (!partial || b.totalSeats !== undefined) if (!(Number(b.totalSeats) >= 1 && Number(b.totalSeats) <= 500)) errs.push('Seats must be 1-500');
  return errs;
}

async function createCourse(req, res, next) {
  try {
    const b = req.body || {};
    const errs = validCourse(b, false);
    if (errs.length) return res.status(400).json({ message: errs.join('. ') });
    const c = await Course.create({ code: b.code.toUpperCase(), title: b.title.trim(), creditHours: +b.creditHours, semester: +b.semester, department: b.department || '', totalSeats: +b.totalSeats, enrolledCount: 0 });
    clearCourseCache();
    res.status(201).json({ message: `Course ${c.code} created.`, course: c });
  } catch (e) { if (e.code === 11000) return res.status(409).json({ message: 'A course with this code already exists.' }); next(e); }
}

async function updateCourse(req, res, next) {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ message: 'Invalid course id' });
    const b = req.body || {};
    const errs = validCourse(b, true);
    if (errs.length) return res.status(400).json({ message: errs.join('. ') });
    const set = {};
    for (const k of ['title', 'department']) if (b[k] !== undefined) set[k] = String(b[k]).trim();
    for (const k of ['creditHours', 'semester', 'totalSeats']) if (b[k] !== undefined) set[k] = Number(b[k]);
    const filter = { _id: req.params.id };
    // Seats can never be reduced below the students already enrolled (checked atomically).
    if (set.totalSeats !== undefined) filter.enrolledCount = { $lte: set.totalSeats };
    const c = await Course.findOneAndUpdate(filter, { $set: set }, { new: true });
    if (!c) {
      const exists = await Course.findById(req.params.id).lean();
      if (!exists) return res.status(404).json({ message: 'Course not found' });
      return res.status(400).json({ message: `Seats cannot be lower than the ${exists.enrolledCount} students already enrolled.` });
    }
    clearCourseCache();
    res.json({ message: `Course ${c.code} updated.`, course: c });
  } catch (e) { next(e); }
}

async function courseRegistrations(req, res, next) {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ message: 'Invalid course id' });
    const course = await Course.findById(req.params.id).lean();
    if (!course) return res.status(404).json({ message: 'Course not found' });
    const regs = await Registration.find({ course: course._id, status: { $in: ['registered', 'waitlisted'] } })
      .populate('student', 'name rollNumber email').sort({ status: 1, createdAt: 1 }).lean();
    const rows = regs.map(r => ({ id: r._id, name: r.student?.name, rollNumber: r.student?.rollNumber, email: r.student?.email, status: r.status, createdAt: r.createdAt }));
    if (req.query.format === 'csv') return sendCsv(res, `${course.code}_registrations.csv`, ['Roll Number', 'Name', 'Email', 'Status', 'Registered At'], rows.map(r => [r.rollNumber, r.name, r.email, r.status, new Date(r.createdAt).toISOString()]));
    res.json({ course: { id: course._id, code: course.code, title: course.title, totalSeats: course.totalSeats, enrolledCount: course.enrolledCount }, registrations: rows });
  } catch (e) { next(e); }
}

// ---------- Windows ----------
async function listWindows(req, res, next) {
  try {
    const ws = await RegistrationWindow.find().sort({ semester: 1 }).lean();
    const now = new Date();
    res.json({ windows: ws.map(w => ({ id: w._id, semester: w.semester, startTime: w.startTime, endTime: w.endTime, isOpen: w.isOpen, effectiveOpen: w.isOpen && now >= w.startTime && now <= w.endTime })) });
  } catch (e) { next(e); }
}

// PATCH /api/admin/window { semester, isOpen, startTime?, endTime? }
async function setWindow(req, res, next) {
  try {
    const b = req.body || {};
    const semester = Number(b.semester);
    if (!(semester >= 1 && semester <= 8) || typeof b.isOpen !== 'boolean') return res.status(400).json({ message: 'semester (1-8) and isOpen (true/false) are required' });
    const now = new Date();
    const w = await RegistrationWindow.findOne({ semester }) || new RegistrationWindow({ semester, startTime: now, endTime: new Date(now.getTime() + 7 * 864e5) });
    if (b.startTime) w.startTime = new Date(b.startTime);
    if (b.endTime) w.endTime = new Date(b.endTime);
    if (isNaN(w.startTime) || isNaN(w.endTime) || w.endTime <= w.startTime) return res.status(400).json({ message: 'End time must be after start time' });
    w.isOpen = b.isOpen;
    // Opening a window whose dates have passed: open it from now for 7 days.
    if (b.isOpen && !b.startTime && !b.endTime && (now < w.startTime || now > w.endTime)) { w.startTime = now; w.endTime = new Date(now.getTime() + 7 * 864e5); }
    await w.save();
    res.json({ message: `Semester ${semester} registration window ${b.isOpen ? 'opened' : 'closed'}.`, window: w });
  } catch (e) { next(e); }
}

// ---------- Students ----------
async function searchStudents(req, res, next) {
  try {
    const { limit, page, skip } = pageArgs(req.query);
    const f = { role: 'student' };
    if (req.query.search) f.$or = [{ name: new RegExp(esc(req.query.search), 'i') }, { rollNumber: new RegExp('^' + esc(req.query.search), 'i') }];
    if (req.query.semester) f.semester = Number(req.query.semester);
    const [items, total] = await Promise.all([User.find(f).select('name rollNumber email semester department feeDefaulter registeredCredits').sort({ rollNumber: 1 }).skip(skip).limit(limit).lean(), User.countDocuments(f)]);
    const challans = await Challan.find({ student: { $in: items.map(i => i._id) } }).select('student status challanNumber').lean();
    const ch = new Map(challans.map(c => [String(c.student), c]));
    res.json({ students: items.map(s => ({ id: s._id, name: s.name, rollNumber: s.rollNumber, email: s.email, semester: s.semester, department: s.department, feeDefaulter: s.feeDefaulter, registeredCredits: s.registeredCredits, feeStatus: ch.get(String(s._id))?.status || 'none' })), page, limit, total, pages: Math.ceil(total / limit) || 1 });
  } catch (e) { next(e); }
}

// ---------- Exams & date sheet ----------
const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };

// Returns clashes for `entry` against other date sheet entries (same room overlap, or same semester group overlap).
function findClashes(entry, others) {
  const out = [];
  const s1 = toMin(entry.startTime), e1 = s1 + Number(entry.durationMinutes);
  for (const o of others) {
    if (String(o._id) === String(entry._id) || o.date !== entry.date) continue;
    const s2 = toMin(o.startTime), e2 = s2 + o.durationMinutes;
    if (!(s1 < e2 && s2 < e1)) continue;
    if (o.room && entry.room && o.room.toLowerCase() === String(entry.room).toLowerCase()) out.push({ type: 'ROOM', with: o.courseCode, message: `Room clash: ${entry.room} is already used by ${o.courseCode} on ${o.date} at ${o.startTime}.` });
    if (o.semester === entry.semester && String(o.course) !== String(entry.course)) out.push({ type: 'STUDENT', with: o.courseCode, message: `Student clash: semester ${entry.semester} students already have ${o.courseCode} on ${o.date} at ${o.startTime}.` });
  }
  return out;
}

const dateSheetFilter = { type: { $in: ['midterm', 'final'] }, date: { $ne: null } };

async function listExams(req, res, next) {
  try {
    const sheet = await Exam.find(dateSheetFilter).select('-questions').sort({ date: 1, startTime: 1 }).lean();
    const online = await Exam.find({ 'questions.0': { $exists: true } }).select('-questions.correctIndex').lean();
    const attemptsByExam = await ExamAttempt.aggregate([{ $group: { _id: '$exam', n: { $sum: 1 } } }]);
    const counts = new Map(attemptsByExam.map(a => [String(a._id), a.n]));
    const resultsByExam = await Result.aggregate([{ $match: { exam: { $ne: null } } }, { $group: { _id: '$exam', n: { $sum: 1 } } }]);
    const rcounts = new Map(resultsByExam.map(a => [String(a._id), a.n]));
    res.json({
      dateSheet: sheet.map(e => ({ ...e, id: e._id, clashes: findClashes(e, sheet), resultCount: rcounts.get(String(e._id)) || 0 })),
      published: sheet.some(e => e.isDateSheetPublished),
      online: online.map(e => ({ id: e._id, title: e.title, courseCode: e.courseCode, durationMinutes: e.durationMinutes, totalMarks: e.totalMarks, opensAt: e.opensAt, closesAt: e.closesAt, questionCount: e.questions.length, isResultPublished: e.isResultPublished, attempts: counts.get(String(e._id)) || 0 }))
    });
  } catch (e) { next(e); }
}

// POST /api/admin/exams  - date sheet entry (no questions) or online MCQ exam (questions[])
async function createExam(req, res, next) {
  try {
    const b = req.body || {};
    if (!isId(b.courseId)) return res.status(400).json({ message: 'Please choose a course.' });
    const course = await Course.findById(b.courseId).lean();
    if (!course) return res.status(404).json({ message: 'Course not found' });

    if (Array.isArray(b.questions) && b.questions.length) {
      if (b.questions.length < 10) return res.status(400).json({ message: 'An online exam needs at least 10 questions.' });
      const qs = [];
      for (const [i, q] of b.questions.entries()) {
        const opts = (q.options || []).map(o => String(o).trim()).filter(Boolean);
        if (!String(q.text || '').trim() || opts.length < 2) return res.status(400).json({ message: `Question ${i + 1}: text and at least 2 options are required.` });
        const ci = Number(q.correctIndex);
        if (!Number.isInteger(ci) || ci < 0 || ci >= opts.length) return res.status(400).json({ message: `Question ${i + 1}: choose the correct option.` });
        const marks = Number(q.marks) || 1;
        if (marks <= 0) return res.status(400).json({ message: `Question ${i + 1}: marks must be positive.` });
        qs.push({ text: String(q.text).trim(), options: opts, correctIndex: ci, marks });
      }
      const opensAt = new Date(b.opensAt), closesAt = new Date(b.closesAt), dur = Number(b.durationMinutes);
      if (isNaN(opensAt) || isNaN(closesAt) || closesAt <= opensAt) return res.status(400).json({ message: 'Close time must be after open time.' });
      if (!(dur >= 1 && dur <= 300)) return res.status(400).json({ message: 'Duration must be 1-300 minutes.' });
      const exam = await Exam.create({ course: course._id, courseCode: course.code, semester: course.semester, title: String(b.title || `${course.code} Quiz`).trim(), type: 'quiz', durationMinutes: dur, totalMarks: qs.reduce((s, q) => s + q.marks, 0), questions: qs, opensAt, closesAt, createdBy: req.user._id });
      return res.status(201).json({ message: `Online exam "${exam.title}" created.`, id: exam._id });
    }

    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Only the admin can edit the date sheet.' });
    const entry = {
      course: course._id, courseCode: course.code, semester: course.semester,
      title: String(b.title || `${b.type === 'midterm' ? 'Midterm' : 'Final Exam'} - ${course.title}`),
      type: b.type, date: b.date, startTime: b.startTime, durationMinutes: Number(b.durationMinutes), room: String(b.room || '').trim(), totalMarks: Number(b.totalMarks) || 100
    };
    const v = validateEntry(entry); if (v) return res.status(400).json({ message: v });
    const others = await Exam.find(dateSheetFilter).lean();
    const clashes = findClashes(entry, others);
    if (clashes.length) return res.status(409).json({ code: 'CLASH', message: clashes[0].message, clashes });
    const published = others.some(o => o.isDateSheetPublished);
    const exam = await Exam.create({ ...entry, isDateSheetPublished: published, isRevised: published, revisedAt: published ? new Date() : null, createdBy: req.user._id });
    if (published) await notifyCourse(course._id, `Date sheet revised: ${course.code} ${entry.type} added on ${entry.date} at ${entry.startTime} in ${entry.room}.`);
    res.status(201).json({ message: `Date sheet entry for ${course.code} created.`, id: exam._id });
  } catch (e) { next(e); }
}

function validateEntry(e) {
  if (!['midterm', 'final'].includes(e.type)) return 'Exam type must be midterm or final.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) return 'Date is required (YYYY-MM-DD).';
  if (!/^\d{2}:\d{2}$/.test(e.startTime || '')) return 'Start time is required (HH:MM).';
  if (!(e.durationMinutes >= 15 && e.durationMinutes <= 300)) return 'Duration must be 15-300 minutes.';
  if (!e.room) return 'Room is required.';
  return null;
}

async function notifyCourse(courseId, message) {
  const regs = await Registration.find({ course: courseId, status: 'registered' }).select('student').lean();
  if (regs.length) await Notification.insertMany(regs.map(r => ({ student: r.student, type: 'datesheet', message })));
  return regs.length;
}

// PATCH /api/admin/exams/:id  - edit a date sheet entry (clash checked; marks Revised after publish)
async function updateExam(req, res, next) {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ message: 'Invalid exam id' });
    const exam = await Exam.findById(req.params.id);
    if (!exam || !exam.date) return res.status(404).json({ message: 'Date sheet entry not found' });
    const b = req.body || {};
    for (const k of ['date', 'startTime', 'room', 'type']) if (b[k] !== undefined) exam[k] = String(b[k]).trim();
    if (b.durationMinutes !== undefined) exam.durationMinutes = Number(b.durationMinutes);
    const v = validateEntry(exam); if (v) return res.status(400).json({ message: v });
    const others = await Exam.find(dateSheetFilter).lean();
    const clashes = findClashes(exam.toObject(), others);
    if (clashes.length) return res.status(409).json({ code: 'CLASH', message: clashes[0].message, clashes });
    let notified = 0;
    if (exam.isDateSheetPublished) {
      exam.isRevised = true; exam.revisedAt = new Date();
      notified = await notifyCourse(exam.course, `Date sheet revised: ${exam.courseCode} ${exam.type} is now on ${exam.date} at ${exam.startTime} in ${exam.room}.`);
    }
    await exam.save();
    res.json({ message: `Entry updated.${notified ? ` ${notified} students notified.` : ''}` });
  } catch (e) { next(e); }
}

// PATCH /api/admin/datesheet/publish - clash check first
async function publishDateSheet(req, res, next) {
  try {
    const sheet = await Exam.find(dateSheetFilter).lean();
    const clashes = [];
    sheet.forEach(e => findClashes(e, sheet).forEach(c => clashes.push({ courseCode: e.courseCode, ...c })));
    if (clashes.length) return res.status(409).json({ code: 'CLASH', message: "Cannot publish: resolve the clashes listed below first (edit the entries, then publish again).", clashes });
    const r = await Exam.updateMany({ ...dateSheetFilter, isDateSheetPublished: false }, { $set: { isDateSheetPublished: true } });
    res.json({ message: `Date sheet published (${r.modifiedCount} entries).` });
  } catch (e) { next(e); }
}

// ---------- Results ----------
// PATCH /api/admin/results/publish { examId, publish }
async function publishResults(req, res, next) {
  try {
    const { examId } = req.body || {};
    const publish = req.body?.publish !== false;
    if (!isId(examId)) return res.status(400).json({ message: 'Invalid exam id' });
    const exam = await Exam.findByIdAndUpdate(examId, { $set: { isResultPublished: publish } }, { new: true });
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    const r = await Result.updateMany({ exam: exam._id }, { $set: { publishedAt: publish ? new Date() : null } });
    res.json({ message: `Results for "${exam.title}" ${publish ? 'published' : 'hidden'} (${r.matchedCount} students).` });
  } catch (e) { next(e); }
}

// GET /api/admin/results?examId=  (with ?format=csv)  - per exam: rows + average/highest/lowest
async function examResults(req, res, next) {
  try {
    const { examId } = req.query;
    if (!isId(examId)) return res.status(400).json({ message: 'Invalid exam id' });
    const exam = await Exam.findById(examId).select('title courseCode totalMarks isResultPublished').lean();
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    const rows = await Result.find({ exam: exam._id }).populate('student', 'name rollNumber').sort({ marks: -1 }).lean();
    const marks = rows.map(r => r.marks);
    const summary = { count: rows.length, average: marks.length ? round2(marks.reduce((a, b) => a + b, 0) / marks.length) : 0, highest: marks.length ? Math.max(...marks) : 0, lowest: marks.length ? Math.min(...marks) : 0, totalMarks: exam.totalMarks };
    const list = rows.map(r => ({ id: r._id, rollNumber: r.student?.rollNumber, name: r.student?.name, marks: r.marks, totalMarks: r.totalMarks, percentage: round2(r.marks / r.totalMarks * 100), grade: r.grade }));
    if (req.query.format === 'csv') return sendCsv(res, `${exam.courseCode}_results.csv`, ['Roll Number', 'Name', 'Marks', 'Total', 'Percentage', 'Grade'], [...list.map(r => [r.rollNumber, r.name, r.marks, r.totalMarks, r.percentage, r.grade]), [], ['Average', summary.average], ['Highest', summary.highest], ['Lowest', summary.lowest]]);
    res.json({ exam: { id: exam._id, title: exam.title, courseCode: exam.courseCode, isResultPublished: exam.isResultPublished }, summary, results: list });
  } catch (e) { next(e); }
}

// PUT /api/admin/results/marks { examId, rollNumber, marks }  - enter or correct a mark (GPA/CGPA recompute on read)
async function setMarks(req, res, next) {
  try {
    const { examId, rollNumber } = req.body || {};
    const marks = Number(req.body?.marks);
    if (!isId(examId)) return res.status(400).json({ message: 'Invalid exam id' });
    const exam = await Exam.findById(examId).lean();
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    if (!(marks >= 0 && marks <= exam.totalMarks)) return res.status(400).json({ message: `Marks must be between 0 and ${exam.totalMarks}.` });
    const student = await User.findOne({ rollNumber: String(rollNumber || '').trim(), role: 'student' }).lean();
    if (!student) return res.status(404).json({ message: 'Student not found' });
    if (!(await Registration.exists({ student: student._id, course: exam.course, status: 'registered' }))) return res.status(400).json({ message: 'This student is not registered in the course.' });
    const course = await Course.findById(exam.course).lean();
    const { grade, gradePoints } = await gradeFor(marks / exam.totalMarks * 100);
    await Result.updateOne({ exam: exam._id, student: student._id }, { $set: { courseCode: course.code, creditHours: course.creditHours, marks, totalMarks: exam.totalMarks, grade, gradePoints, semester: course.semester, publishedAt: exam.isResultPublished ? new Date() : null } }, { upsert: true });
    res.json({ message: `Marks saved for ${student.rollNumber}: ${marks}/${exam.totalMarks} (${grade}).` });
  } catch (e) { next(e); }
}

module.exports = { stats, listCourses, createCourse, updateCourse, courseRegistrations, listWindows, setWindow, searchStudents, listExams, createExam, updateExam, publishDateSheet, publishResults, examResults, setMarks, findClashes };
