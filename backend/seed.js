require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./config/db');

const User = require('./models/User');
const Course = require('./models/Course');
const Registration = require('./models/Registration');
const Challan = require('./models/Challan');
const RegistrationWindow = require('./models/RegistrationWindow');
const RegistrationSlot = require('./models/RegistrationSlot');
const Exam = require('./models/Exam');
const ExamAttempt = require('./models/ExamAttempt');
const Result = require('./models/Result');
const CourseCatalog = require('./models/CourseCatalog');
const GradingScale = require('./models/GradingScale');

const SHIFT_DATES = true;
const DATA_DIR = fs.existsSync(path.join(__dirname, 'seed-data')) ? path.join(__dirname, 'seed-data') : path.join(__dirname, '..', 'dataset', 'UniversityChaos_Dataset', 'data');

function readJson(name) {
  const p = path.join(DATA_DIR, name);
  if (!fs.existsSync(p)) throw new Error(`Missing data file: ${p}`);
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function mustFind(map, key, label, context) {
  const v = map.get(key);
  if (!v) throw new Error(`Unresolved ${label} "${key}"${context ? ` (${context})` : ''}`);
  return v;
}

function shiftIso(iso, ms) {
  return new Date(new Date(iso).getTime() + ms).toISOString();
}

async function main() {
  await connectDB();
  console.log(`Connected to ${mongoose.connection.name}`);

  const usersRaw = readJson('users.json');
  const coursesRaw = readJson('courses.json');
  const registrationsRaw = readJson('registrations.json');
  const challansRaw = readJson('challans.json');
  const windowsRaw = readJson('registration_windows.json');
  const slotsRaw = readJson('registration_slots.json');
  const dateSheetRaw = readJson('date_sheet_exams.json');
  const onlineExamsRaw = readJson('online_exams.json');
  const resultsRaw = readJson('results_history.json');
  const catalogRaw = readJson('course_catalog.json');
  const gradingRaw = readJson('grading_scale.json');

  // Clear only managed collections
  const Notification = require('./models/Notification');
  const allModels = [User, Course, Registration, Challan, RegistrationWindow, RegistrationSlot, Exam, ExamAttempt, Result, CourseCatalog, GradingScale, Notification];
  for (const M of allModels) {
    await M.collection.drop().catch(() => {});
    await M.syncIndexes();
  }
  console.log('Cleared collections');

  // Users
  const userDocs = await Promise.all(usersRaw.map(async (u) => {
    const passwordHash = await bcrypt.hash(u.password, 10);
    return {
      name: u.name,
      rollNumber: u.rollNumber,
      email: u.email,
      passwordHash,
      role: u.role,
      semester: u.semester === '' || u.semester === undefined || u.semester === null ? null : Number(u.semester),
      department: u.department || '',
      program: u.program || '',
      feeDefaulter: !!u.feeDefaulter,
      registeredCredits: 0
    };
  }));
  const insertedUsers = await User.insertMany(userDocs, { ordered: true });
  const userByRoll = new Map(insertedUsers.map(u => [u.rollNumber, u]));
  console.log(`Inserted users: ${insertedUsers.length}`);

  // Courses
  const courseDocs = coursesRaw.map(c => ({
    code: c.code,
    title: c.title,
    creditHours: c.creditHours,
    semester: c.semester,
    department: c.department || '',
    totalSeats: c.totalSeats,
    enrolledCount: c.enrolledCount
  }));
  const insertedCourses = await Course.insertMany(courseDocs, { ordered: true });
  const courseByCode = new Map(insertedCourses.map(c => [c.code, c]));
  console.log(`Inserted courses: ${insertedCourses.length}`);

  // Registrations
  const regDocs = registrationsRaw.map((r, i) => {
    const student = mustFind(userByRoll, r.rollNumber, 'user rollNumber', `registration[${i}]`);
    const course = mustFind(courseByCode, r.courseCode, 'course code', `registration[${i}]`);
    return {
      student: student._id,
      course: course._id,
      status: r.status,
      createdAt: r.createdAt ? new Date(r.createdAt) : new Date()
    };
  });
  const insertedRegs = regDocs.length ? await Registration.insertMany(regDocs, { ordered: true }) : [];
  console.log(`Inserted registrations: ${insertedRegs.length}`);

  // Precompute registeredCredits on users from seeded registered courses (for atomic credit checks later)
  const creditTotals = new Map();
  for (const r of regDocs) {
    if (r.status !== 'registered') continue;
    const key = r.student.toString();
    // find credit hours from courseDocs via courseByCode is easier; but we have course _id. build id->credits map
  }
  const creditsByCourseId = new Map(insertedCourses.map(c => [c._id.toString(), c.creditHours]));
  for (const r of regDocs) {
    if (r.status !== 'registered') continue;
    const key = r.student.toString();
    creditTotals.set(key, (creditTotals.get(key) || 0) + (creditsByCourseId.get(r.course.toString()) || 0));
  }
  const bulk = [];
  for (const [studentId, total] of creditTotals.entries()) {
    bulk.push({ updateOne: { filter: { _id: studentId }, update: { $set: { registeredCredits: total } } } });
  }
  if (bulk.length) await User.bulkWrite(bulk);
  console.log(`Set registeredCredits for ${bulk.length} users`);

  // Challans
  const challanDocs = challansRaw.map((c, i) => {
    const student = mustFind(userByRoll, c.rollNumber, 'user rollNumber', `challan[${i}] ${c.challanNumber}`);
    return {
      challanNumber: c.challanNumber,
      student: student._id,
      term: c.term || '',
      amount: c.amount,
      dueDate: c.dueDate || '',
      status: c.status,
      paidAt: c.paidAt ? new Date(c.paidAt) : null,
      verificationCode: c.verificationCode || null
    };
  });
  const insertedChallans = await Challan.insertMany(challanDocs, { ordered: true });
  console.log(`Inserted challans: ${insertedChallans.length}`);

  // Registration windows (shift open windows so they opened 4 days ago)
  let windowShiftMs = 0;
  if (SHIFT_DATES) {
    const openWindows = windowsRaw.filter(w => w.isOpen);
    if (openWindows.length > 0) {
      // Use the earliest open window start as anchor
      const anchor = new Date(openWindows.map(w => w.opensAt).sort()[0]).getTime();
      const target = Date.now() - (4 * 24 * 60 * 60 * 1000);
      windowShiftMs = target - anchor;
    }
  }
  const windowDocs = windowsRaw.map(w => {
    const shouldShift = SHIFT_DATES && w.isOpen === true;
    const opensAt = shouldShift ? new Date(new Date(w.opensAt).getTime() + windowShiftMs) : new Date(w.opensAt);
    const closesAt = shouldShift ? new Date(new Date(w.closesAt).getTime() + windowShiftMs) : new Date(w.closesAt);
    return {
      semester: w.semester,
      startTime: opensAt,
      endTime: closesAt,
      isOpen: w.isOpen
    };
  });
  const insertedWindows = await RegistrationWindow.insertMany(windowDocs, { ordered: true });
  console.log(`Inserted registration windows: ${insertedWindows.length} (shifted open windows by ${Math.round(windowShiftMs/3600000)}h)`);

  // Registration slots (shift all slots by same offset)
  const slotDocs = slotsRaw.map((s, i) => {
    const student = mustFind(userByRoll, s.rollNumber, 'user rollNumber', `slot[${i}]`);
    const slotStart = SHIFT_DATES ? new Date(new Date(s.slotStart).getTime() + windowShiftMs) : new Date(s.slotStart);
    const slotEnd = SHIFT_DATES ? new Date(new Date(s.slotEnd).getTime() + windowShiftMs) : new Date(s.slotEnd);
    return {
      student: student._id,
      semester: s.semester,
      slotStart,
      slotEnd
    };
  });
  const insertedSlots = await RegistrationSlot.insertMany(slotDocs, { ordered: true });
  console.log(`Inserted registration slots: ${insertedSlots.length}`);

  // Exams (date_sheet_exams + online_exams)
  const now = new Date();
  const dateSheetDocs = dateSheetRaw.map((e, i) => {
    const course = mustFind(courseByCode, e.courseCode, 'course code', `date_sheet_exams[${i}]`);
    return {
      course: course._id,
      courseCode: e.courseCode,
      title: e.title,
      type: e.type,
      semester: e.semester,
      date: e.date,
      startTime: e.startTime,
      durationMinutes: e.durationMinutes,
      room: e.room,
      totalMarks: e.totalMarks,
      questions: [],
      opensAt: null,
      closesAt: null,
      isDateSheetPublished: !!e.isDateSheetPublished,
      isResultPublished: !!e.isResultPublished,
      demoNote: e.demoNote || ''
    };
  });

  const onlineDocs = onlineExamsRaw.map((e, i) => {
    const course = mustFind(courseByCode, e.courseCode, 'course code', `online_exams[${i}]`);
    return {
      course: course._id,
      courseCode: e.courseCode,
      title: e.title,
      type: e.type || 'quiz',
      semester: course.semester,
      date: null,
      startTime: null,
      durationMinutes: e.durationMinutes,
      room: null,
      totalMarks: e.totalMarks,
      questions: (e.questions || []).map(q => ({
        text: q.text,
        options: q.options,
        correctIndex: q.correctIndex,
        marks: q.marks
      })),
      opensAt: new Date(now.getTime() + (Number(e.opensInMinutes) * 60 * 1000)),
      closesAt: new Date(now.getTime() + (Number(e.closesInMinutes) * 60 * 1000)),
      isDateSheetPublished: false,
      isResultPublished: false,
      demoNote: e.demoNote || ''
    };
  });

  const insertedExams = await Exam.insertMany([...dateSheetDocs, ...onlineDocs], { ordered: true });
  console.log(`Inserted exams: ${insertedExams.length} (date sheet: ${dateSheetDocs.length}, online: ${onlineDocs.length})`);

  // Exam attempts - empty, indexes only
  await ExamAttempt.syncIndexes();
  console.log('Exam attempts: 0 (indexes synced)');

  // Results
  const publishedAt = new Date();
  const resultDocs = resultsRaw.map((r, i) => {
    const student = mustFind(userByRoll, r.rollNumber, 'user rollNumber', `result[${i}]`);
    return {
      exam: null,
      student: student._id,
      courseCode: r.courseCode,
      creditHours: r.creditHours,
      marks: r.marks,
      totalMarks: r.totalMarks,
      grade: r.grade,
      gradePoints: r.gradePoints,
      semester: r.semester,
      publishedAt
    };
  });
  const insertedResults = await Result.insertMany(resultDocs, { ordered: true });
  console.log(`Inserted results: ${insertedResults.length}`);

  // Course catalog
  const catalogDocs = catalogRaw.map(c => ({
    courseCode: c.courseCode,
    title: c.title,
    creditHours: c.creditHours,
    semester: c.semester,
    offeredThisTerm: !!c.offeredThisTerm
  }));
  const insertedCatalog = await CourseCatalog.insertMany(catalogDocs, { ordered: true });
  console.log(`Inserted course catalog: ${insertedCatalog.length}`);

  // Grading scale
  const gradingDocs = gradingRaw.map(g => ({
    minMarks: g.minMarks,
    grade: g.grade,
    gradePoints: g.gradePoints
  }));
  const insertedGrading = await GradingScale.insertMany(gradingDocs, { ordered: true });
  console.log(`Inserted grading scales: ${insertedGrading.length}`);

  // Summary
  const counts = {
    users: await User.countDocuments(),
    courses: await Course.countDocuments(),
    registrations: await Registration.countDocuments(),
    challans: await Challan.countDocuments(),
    registrationwindows: await RegistrationWindow.countDocuments(),
    registrationslots: await RegistrationSlot.countDocuments(),
    exams: await Exam.countDocuments(),
    examattempts: await ExamAttempt.countDocuments(),
    results: await Result.countDocuments(),
    coursecatalogs: await CourseCatalog.countDocuments(),
    gradingscales: await GradingScale.countDocuments()
  };
  console.log('COUNTS ' + JSON.stringify(counts));

  await mongoose.disconnect();
  console.log('Seed complete');
}

main().catch(async (err) => {
  console.error('SEED FAILED:', err.message);
  console.error(err.stack);
  try { await mongoose.disconnect(); } catch (_) {}
  process.exit(1);
});
