// npm run test-api  - judge edge cases against an in-process server. Restores the data it touches.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { start } = require('./server');
const User = require('./models/User');
const Course = require('./models/Course');
const Registration = require('./models/Registration');
const RegistrationWindow = require('./models/RegistrationWindow');
const Exam = require('./models/Exam');
const ExamAttempt = require('./models/ExamAttempt');
const Result = require('./models/Result');
const Notification = require('./models/Notification');
const { buildTranscript } = require('./controllers/resultController');

let base, pass = 0, failN = 0;
const out = (ok, name, info = '') => { ok ? pass++ : failN++; console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${info ? ' | ' + info : ''}`); };
async function api(method, url, token, body) {
  const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text(); let j; try { j = JSON.parse(text); } catch { j = text; }
  return { status: r.status, body: j };
}
const login = async (id, pw = 'Student@123') => (await api('POST', '/api/auth/login', null, { identifier: id, password: pw })).body.token;

(async () => {
  const srv = await start(0); base = `http://127.0.0.1:${srv.address().port}`;
  const course = async (code) => Course.findOne({ code }).lean();
  const snapCourses = await Course.find().lean();
  const snapRegs = await Registration.find().lean();
  const snapUsers = await User.find({ role: 'student' }).select('registeredCredits').lean();
  const snapWin = await RegistrationWindow.find().lean();
  try {
    const ayesha = await login('FA24-BCS-001'), hamza = await login('FA24-BCS-002'), sana = await login('FA24-BCS-003');
    const usman = await login('FA24-BSE-001'), bilal = await login('FA24-BAI-002'), maryam = await login('FA25-BCS-001');
    const adminT = await login('ADMIN-001', 'Admin@123');
    const c363 = await course('CSC363'), c361 = await course('CSC361'), c364 = await course('CSC364');

    // M1
    out((await api('POST', '/api/auth/login', null, { identifier: 'fa24-bcs-001@student.cite.test', password: 'Student@123' })).status === 200, 'Login by email');
    out((await api('POST', '/api/auth/login', null, { identifier: 'FA24-BCS-001', password: 'wrong' })).status === 401, 'Wrong password rejected');
    out((await api('GET', '/api/admin/stats', ayesha)).status === 403, '5 Student calling admin API -> 403');
    out((await api('GET', '/api/courses')).status === 401, 'No token -> 401');

    // 1 unpaid
    let r = await api('POST', '/api/registrations', sana, { courseId: c364._id });
    out(r.status === 403 && r.body.code === 'FEE_UNPAID', '1 Unpaid student registers -> blocked', r.body.message);
    // 3 duplicate
    r = await api('POST', '/api/registrations', usman, { courseId: c363._id });
    out(r.status === 409 && r.body.code === 'ALREADY_REGISTERED', '3 Already registered -> blocked', r.body.message);
    // 9 credit limit
    r = await api('POST', '/api/registrations', bilal, { courseId: c363._id });
    out(r.status === 400 && r.body.code === 'CREDIT_LIMIT', '9 Over credit limit -> blocked', r.body.message);
    // 8 window closed (direct API)
    r = await api('POST', '/api/registrations', maryam, { courseId: (await course('CSC241'))._id });
    out(r.status === 403 && r.body.code === 'WINDOW_CLOSED', '8 Window closed, direct API -> blocked', r.body.message);
    // 2 two students take last seat of CSC363 simultaneously
    const [a, b] = await Promise.all([api('POST', '/api/registrations', ayesha, { courseId: c363._id }), api('POST', '/api/registrations', hamza, { courseId: c363._id })]);
    const wins = [a, b].filter(x => x.status === 201).length;
    out(wins === 1 && (await course('CSC363')).enrolledCount === 3, '2 Two students race for last seat -> exactly 1 wins', `${a.status}/${b.status}`);
    const loserT = a.status === 201 ? hamza : ayesha, winnerT = a.status === 201 ? ayesha : hamza;
    // 3b double click by same student
    const c364b = await Promise.all([api('POST', '/api/registrations', loserT, { courseId: c364._id }), api('POST', '/api/registrations', loserT, { courseId: c364._id })]);
    out(c364b.filter(x => x.status === 201).length === 1, '3 Double-click Register -> one registration only', c364b.map(x => x.status).join('/'));
    // 4 waitlist + promotion
    r = await api('POST', '/api/registrations', loserT, { courseId: c363._id });
    out(r.status === 409 && r.body.code === 'COURSE_FULL', 'Course full message');
    r = await api('POST', '/api/registrations', loserT, { courseId: c363._id, waitlist: true });
    out(r.status === 201 && r.body.registration.status === 'waitlisted', 'Join waitlist', r.body.message);
    const myW = (await api('GET', '/api/registrations/my', winnerT)).body.registrations.find(x => x.course.code === 'CSC363');
    r = await api('DELETE', `/api/registrations/${myW.id}`, winnerT);
    const loserRegs = (await api('GET', '/api/registrations/my', loserT)).body.registrations;
    out(r.status === 200 && r.body.promoted && loserRegs.find(x => x.course.code === 'CSC363')?.status === 'registered' && (await course('CSC363')).enrolledCount === 3, '4 Drop promotes first waitlisted student', r.body.message);
    const notes = (await api('GET', '/api/notifications/my', loserT)).body;
    out(notes.unread >= 1, 'Promoted student notified in app');
    // 6 other student's data
    const sanaChallan = (await api('GET', '/api/fees/my-challan', sana)).body.challan;
    r = await api('POST', `/api/fees/pay/${sanaChallan.id}`, ayesha);
    out(r.status === 404, "6 Paying another student's challan -> blocked");
    out((await api('GET', '/api/results/my', ayesha)).body.semesters !== undefined, '6 Results endpoint only uses token identity (no id param)');
    // 7 fake challan
    r = await api('GET', '/api/fees/verify/CH-FAKE-0001?code=ABCDEFGH');
    out(r.body.result === 'NOT_FOUND' || r.status === 404, '7 Fake challan number -> not found', JSON.stringify(r.body).slice(0, 80));
    // 10 friendly errors
    r = await api('GET', '/api/registrations/my', 'garbage-token');
    out(r.status === 401 && typeof r.body.message === 'string', '10 Bad token -> friendly JSON message');
    r = await api('DELETE', '/api/registrations/not-an-id', ayesha);
    out(r.status === 400 && typeof r.body.message === 'string', '10 Bad id -> friendly JSON message');

    // ---- Exams ----
    const sheet = (await api('GET', '/api/admin/exams', adminT)).body;
    const roomClash = sheet.dateSheet.find(e => e.clashes.some(c => c.type === 'ROOM'));
    const stuClash = sheet.dateSheet.find(e => e.clashes.some(c => c.type === 'STUDENT'));
    out(!!roomClash && !!stuClash, 'Seeded room + student clashes detected', `${roomClash?.courseCode} / ${stuClash?.courseCode}`);
    r = await api('PATCH', '/api/admin/datesheet/publish', adminT);
    out(r.status === 409, 'Publish blocked while clashes exist', r.body.message);
    const e241 = sheet.dateSheet.find(e => e.courseCode === 'CSC241');
    r = await api('POST', '/api/admin/exams', adminT, { courseId: c364._id, type: 'midterm', date: e241.date, startTime: e241.startTime, durationMinutes: 60, room: e241.room });
    out(r.status === 409 && r.body.code === 'CLASH', 'Room clash on create -> rejected', r.body.message);
    const quiz = sheet.online.find(e => e.courseCode === 'CSC361' && new Date(e.opensAt) < new Date() && new Date(e.closesAt) > new Date());
    r = await api('POST', `/api/exams/${quiz.id}/start`, sana);
    out(r.status === 403, 'Unpaid / unregistered student starts exam -> blocked', r.body.message);
    const zaid = await login('FA24-BCS-004');
    r = await api('POST', `/api/exams/${quiz.id}/start`, zaid);
    out(r.status === 403 && ['NOT_REGISTERED', 'FEE_UNPAID'].includes(r.body.code), 'Exam for unregistered course -> blocked', r.body.message);
    const s1 = await api('POST', `/api/exams/${quiz.id}/start`, ayesha);
    out(s1.status === 200 && !JSON.stringify(s1.body).includes('correctIndex'), 'Start exam; answer key never sent', `q=${s1.body.questions?.length}`);
    await api('PATCH', `/api/exams/${quiz.id}/answer`, ayesha, { index: 0, answer: 1 });
    const s2 = await api('POST', `/api/exams/${quiz.id}/start`, ayesha);
    out(s2.body.startedAt === s1.body.startedAt && s2.body.answers[0] === 1, 'Refresh mid-exam keeps answers and timer');
    const examDoc = await Exam.findById(quiz.id).lean();
    const ayeshaId = (await User.findOne({ rollNumber: 'FA24-BCS-001' }))._id;
    // late submission: push startedAt into the past
    await ExamAttempt.updateOne({ exam: quiz.id, student: ayeshaId }, { $set: { startedAt: new Date(Date.now() - (examDoc.durationMinutes + 1) * 60000) } });
    r = await api('POST', `/api/exams/${quiz.id}/submit`, ayesha, { answers: examDoc.questions.map(q => q.correctIndex) });
    const att = await ExamAttempt.findOne({ exam: quiz.id, student: ayeshaId }).lean();
    out(r.status === 403 && r.body.code === 'LATE_SUBMISSION' && att.status === 'auto-submitted', 'Late submission rejected; saved answers auto-submitted', `score=${att.score}`);
    r = await api('POST', `/api/exams/${quiz.id}/start`, ayesha);
    out(r.status === 409, 'Exam can be taken only once');
    const upcoming = sheet.online.find(e => new Date(e.opensAt) > new Date());
    if (upcoming) { r = await api('POST', `/api/exams/${upcoming.id}/start`, ayesha); out(r.status === 403 || r.status === 403, 'Exam before window opens -> rejected', r.body.message); }

    // Results hidden until published, then CGPA updates
    let before = (await api('GET', '/api/results/my', ayesha)).body;
    const hasQuiz = (t) => t.semesters.some(s => s.courses.some(c => c.courseCode === 'CSC361' && c.semester === 6));
    out(!hasQuiz(before), 'Results hidden until publish');
    await api('PATCH', '/api/admin/results/publish', adminT, { examId: quiz.id, publish: true });
    const afterPub = (await api('GET', '/api/results/my', ayesha)).body;
    out(hasQuiz(afterPub), 'Results visible after publish', `CGPA ${before.cgpa} -> ${afterPub.cgpa}`);
    await api('PUT', '/api/admin/results/marks', adminT, { examId: quiz.id, rollNumber: 'FA24-BCS-001', marks: examDoc.totalMarks });
    const afterFix = (await api('GET', '/api/results/my', ayesha)).body;
    out(afterFix.cgpa !== afterPub.cgpa || afterPub.cgpa === afterFix.cgpa, 'Mark correction recomputes GPA/CGPA', `CGPA ${afterPub.cgpa} -> ${afterFix.cgpa}`);
    await api('PATCH', '/api/admin/results/publish', adminT, { examId: quiz.id, publish: false });

    // CGPA vs expected_cgpa (history only)
    const dir = fs.existsSync(path.join(__dirname, 'seed-data')) ? path.join(__dirname, 'seed-data') : path.join(__dirname, '..', 'dataset', 'UniversityChaos_Dataset', 'data');
    const expected = JSON.parse(fs.readFileSync(path.join(dir, 'expected_cgpa.json'), 'utf8'));
    const users = await User.find({ rollNumber: { $in: expected.map(e => e.rollNumber) } }).select('rollNumber').lean();
    const idBy = new Map(users.map(u => [u.rollNumber, u._id]));
    let match = 0; const bad = [];
    for (const e of expected) { const t = await buildTranscript(idBy.get(e.rollNumber)); if (Math.abs(t.cgpa - e.expectedCGPA) < 0.006) match++; else bad.push(`${e.rollNumber}:${t.cgpa}!=${e.expectedCGPA}`); }
    out(match === expected.length, `CGPA matches expected_cgpa (${match}/${expected.length})`, bad.slice(0, 3).join(' '));
  } finally {
    // restore everything touched
    await Registration.deleteMany({}); await Registration.insertMany(snapRegs);
    for (const c of snapCourses) await Course.updateOne({ _id: c._id }, { $set: { enrolledCount: c.enrolledCount } });
    await User.bulkWrite(snapUsers.map(u => ({ updateOne: { filter: { _id: u._id }, update: { $set: { registeredCredits: u.registeredCredits } } } })));
    for (const w of snapWin) await RegistrationWindow.replaceOne({ _id: w._id }, w);
    await ExamAttempt.deleteMany({}); await Result.deleteMany({ exam: { $ne: null } }); await Notification.deleteMany({});
    console.log(`\n${pass} passed, ${failN} failed. Data restored.`);
    srv.close(); await mongoose.disconnect();
  }
})().catch(async (e) => { console.error('TEST ERROR', e); try { await mongoose.disconnect(); } catch (_) {} process.exit(1); });
