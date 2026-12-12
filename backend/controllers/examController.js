const mongoose = require('mongoose');
const Exam = require('../models/Exam');
const ExamAttempt = require('../models/ExamAttempt');
const Registration = require('../models/Registration');
const Result = require('../models/Result');
const Course = require('../models/Course');
const { isFeePaid, isRegisteredIn } = require('../utils/rules');
const { gradeFor } = require('../utils/grading');

const GRACE_MS = 5000; // network latency allowance for the final submit

function deadlineOf(exam, attempt) {
  const byDuration = new Date(attempt.startedAt).getTime() + exam.durationMinutes * 60_000;
  return new Date(Math.min(byDuration, new Date(exam.closesAt).getTime()));
}

// Questions without the answer key (correctIndex is never sent before submission).
function publicQuestions(exam) {
  return exam.questions.map((q, i) => ({ index: i, text: q.text, options: q.options, marks: q.marks }));
}

// Grade + finalise an attempt (idempotent: only an in_progress attempt is finalised).
async function finalizeAttempt(attemptId, status) {
  const attempt = await ExamAttempt.findOne({ _id: attemptId, status: 'in_progress' });
  if (!attempt) return ExamAttempt.findById(attemptId).lean();
  const exam = await Exam.findById(attempt.exam).lean();
  let score = 0;
  exam.questions.forEach((q, i) => { if (attempt.answers[i] === q.correctIndex) score += q.marks; });
  const done = await ExamAttempt.findOneAndUpdate({ _id: attemptId, status: 'in_progress' },
    { $set: { status, score, submittedAt: new Date() } }, { new: true }).lean();
  if (!done) return ExamAttempt.findById(attemptId).lean();
  const course = await Course.findById(exam.course).lean();
  const { grade, gradePoints } = await gradeFor((score / exam.totalMarks) * 100);
  await Result.updateOne({ exam: exam._id, student: attempt.student }, {
    $set: { courseCode: course.code, creditHours: course.creditHours, marks: score, totalMarks: exam.totalMarks, grade, gradePoints, semester: course.semester, publishedAt: exam.isResultPublished ? new Date() : null }
  }, { upsert: true });
  return done;
}

// Server-side auto-submit for attempts whose time ran out (even if the browser is closed).
async function sweepExpired() {
  const open = await ExamAttempt.find({ status: 'in_progress' }).populate('exam', 'durationMinutes closesAt').lean();
  for (const a of open) {
    if (!a.exam) continue;
    if (Date.now() > deadlineOf(a.exam, a).getTime() + GRACE_MS) await finalizeAttempt(a._id, 'auto-submitted');
  }
}
let sweeper = null;
function startAutoSubmitSweeper() {
  if (sweeper) return;
  sweeper = setInterval(() => sweepExpired().catch(e => console.error('sweep', e.message)), 20_000);
  sweeper.unref();
}

// GET /api/exams/available  - online MCQ exams for the student's registered courses
async function availableExams(req, res, next) {
  try {
    const regs = await Registration.find({ student: req.user._id, status: 'registered' }).select('course').lean();
    const exams = await Exam.find({ course: { $in: regs.map(r => r.course) }, 'questions.0': { $exists: true } })
      .select('title courseCode type durationMinutes totalMarks opensAt closesAt questions.marks isResultPublished').lean();
    const attempts = await ExamAttempt.find({ student: req.user._id, exam: { $in: exams.map(e => e._id) } }).lean();
    const byExam = new Map(attempts.map(a => [String(a.exam), a]));
    const paid = await isFeePaid(req.user._id);
    const now = new Date();
    res.json({
      feePaid: paid, serverNow: now,
      exams: exams.map(e => {
        const a = byExam.get(String(e._id));
        const state = now < e.opensAt ? 'upcoming' : now > e.closesAt ? 'closed' : 'open';
        return {
          id: e._id, title: e.title, courseCode: e.courseCode, durationMinutes: e.durationMinutes, totalMarks: e.totalMarks,
          questionCount: e.questions.length, opensAt: e.opensAt, closesAt: e.closesAt, state,
          attemptStatus: a ? a.status : null,
          score: a && a.status !== 'in_progress' && e.isResultPublished ? a.score : null
        };
      })
    });
  } catch (e) { next(e); }
}

async function loadEligible(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) { res.status(400).json({ message: 'Invalid exam id.' }); return null; }
  const exam = await Exam.findById(id).lean();
  if (!exam || !exam.questions?.length) { res.status(404).json({ message: 'Exam not found.' }); return null; }
  if (!(await isFeePaid(req.user._id))) { res.status(403).json({ code: 'FEE_UNPAID', message: 'Exam entry blocked: fee unpaid.' }); return null; }
  if (!(await isRegisteredIn(req.user._id, exam.course))) { res.status(403).json({ code: 'NOT_REGISTERED', message: 'You are not registered in this course, so you cannot take this exam.' }); return null; }
  return exam;
}

function attemptPayload(exam, attempt) {
  return {
    attemptId: attempt._id, status: attempt.status, title: exam.title, courseCode: exam.courseCode,
    totalMarks: exam.totalMarks, durationMinutes: exam.durationMinutes,
    startedAt: attempt.startedAt, deadline: deadlineOf(exam, attempt), serverNow: new Date(),
    questions: publicQuestions(exam), answers: attempt.answers
  };
}

// POST /api/exams/:id/start  - server records the start time; repeat calls resume the same attempt
async function startExam(req, res, next) {
  try {
    const exam = await loadEligible(req, res); if (!exam) return;
    const now = new Date();
    let attempt = await ExamAttempt.findOne({ exam: exam._id, student: req.user._id }).lean();
    if (attempt && attempt.status !== 'in_progress') return res.status(409).json({ code: 'ALREADY_SUBMITTED', message: 'You have already submitted this exam. It can only be taken once.' });
    if (attempt && now > deadlineOf(exam, attempt).getTime() + GRACE_MS) {
      await finalizeAttempt(attempt._id, 'auto-submitted');
      return res.status(409).json({ code: 'TIME_UP', message: 'Time is up. Your saved answers were submitted automatically.' });
    }
    if (!attempt) {
      if (now < exam.opensAt) return res.status(403).json({ code: 'NOT_OPEN', message: `This exam has not opened yet. It opens at ${new Date(exam.opensAt).toLocaleString()}.` });
      if (now > exam.closesAt) return res.status(403).json({ code: 'CLOSED', message: 'This exam window has closed.' });
      try {
        attempt = (await ExamAttempt.create({ exam: exam._id, student: req.user._id, answers: exam.questions.map(() => null), startedAt: now, status: 'in_progress' })).toObject();
      } catch (e) {
        if (e.code !== 11000) throw e;
        attempt = await ExamAttempt.findOne({ exam: exam._id, student: req.user._id }).lean(); // double-click: reuse
      }
    }
    res.json(attemptPayload(exam, attempt));
  } catch (e) { next(e); }
}

// PATCH /api/exams/:id/answer { index, answer }  - autosave as the student goes
async function saveAnswer(req, res, next) {
  try {
    const exam = await loadEligible(req, res); if (!exam) return;
    const index = Number(req.body?.index); const answer = req.body?.answer === null ? null : Number(req.body?.answer);
    if (!Number.isInteger(index) || index < 0 || index >= exam.questions.length) return res.status(400).json({ message: 'Invalid question.' });
    if (answer !== null && (!Number.isInteger(answer) || answer < 0 || answer >= exam.questions[index].options.length)) return res.status(400).json({ message: 'Invalid option.' });
    const attempt = await ExamAttempt.findOne({ exam: exam._id, student: req.user._id, status: 'in_progress' }).lean();
    if (!attempt) return res.status(409).json({ code: 'NO_ATTEMPT', message: 'No exam in progress.' });
    if (Date.now() > deadlineOf(exam, attempt).getTime()) return res.status(409).json({ code: 'TIME_UP', message: 'Time is up: answers can no longer be changed.' });
    await ExamAttempt.updateOne({ _id: attempt._id, status: 'in_progress' }, { $set: { [`answers.${index}`]: answer } });
    res.json({ saved: true });
  } catch (e) { next(e); }
}

// POST /api/exams/:id/submit { answers?: [] }
async function submitExam(req, res, next) {
  try {
    const exam = await loadEligible(req, res); if (!exam) return;
    const attempt = await ExamAttempt.findOne({ exam: exam._id, student: req.user._id }).lean();
    if (!attempt) return res.status(409).json({ code: 'NO_ATTEMPT', message: 'You have not started this exam.' });
    if (attempt.status !== 'in_progress') return res.status(409).json({ code: 'ALREADY_SUBMITTED', message: 'This exam was already submitted.' });
    const late = Date.now() > deadlineOf(exam, attempt).getTime() + GRACE_MS;
    if (late) {
      await finalizeAttempt(attempt._id, 'auto-submitted'); // keep only answers saved before the deadline
      return res.status(403).json({ code: 'LATE_SUBMISSION', message: 'Submission rejected: it arrived after the deadline. Your answers saved before time ran out were auto-submitted.' });
    }
    if (Array.isArray(req.body?.answers)) {
      const clean = exam.questions.map((q, i) => { const a = req.body.answers[i]; return Number.isInteger(a) && a >= 0 && a < q.options.length ? a : null; });
      await ExamAttempt.updateOne({ _id: attempt._id, status: 'in_progress' }, { $set: { answers: clean } });
    }
    const auto = req.body?.auto === true;
    const done = await finalizeAttempt(attempt._id, auto ? 'auto-submitted' : 'submitted');
    res.json({ message: 'Exam submitted successfully.', status: done.status, resultPublished: exam.isResultPublished, score: exam.isResultPublished ? done.score : null, totalMarks: exam.totalMarks });
  } catch (e) { next(e); }
}

// GET /api/exams/datesheet/my  - personalised, only registered courses, only once published
async function myDateSheet(req, res, next) {
  try {
    const regs = await Registration.find({ student: req.user._id, status: 'registered' }).select('course').lean();
    const entries = await Exam.find({ course: { $in: regs.map(r => r.course) }, type: { $in: ['midterm', 'final'] }, date: { $ne: null } })
      .populate('course', 'code title').select('course title type date startTime durationMinutes room isDateSheetPublished isRevised revisedAt').lean();
    const published = entries.filter(e => e.isDateSheetPublished);
    const anyPublished = (await Exam.exists({ isDateSheetPublished: true })) !== null;
    const paid = await isFeePaid(req.user._id);
    published.sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
    res.json({
      published: anyPublished,
      feeBlocked: !paid,
      message: !anyPublished ? 'The date sheet has not been published yet.' : (!paid ? 'Exam entry blocked: fee unpaid' : null),
      entries: published.map(e => ({ id: e._id, courseCode: e.course.code, courseTitle: e.course.title, title: e.title, type: e.type, date: e.date, startTime: e.startTime, durationMinutes: e.durationMinutes, room: e.room, isRevised: e.isRevised, revisedAt: e.revisedAt }))
    });
  } catch (e) { next(e); }
}

module.exports = { availableExams, startExam, saveAnswer, submitExam, myDateSheet, startAutoSubmitSweeper, sweepExpired, finalizeAttempt, deadlineOf };
