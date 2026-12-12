// npm run load-test
// Empties the 5-seat course CSC366, fires ~50 simultaneous registration requests from
// different paid semester-6 students, prints how many succeeded (must be exactly 5), then restores data.
require('dotenv').config();
const mongoose = require('mongoose');
const { start } = require('./server');
const generateToken = require('./utils/generateToken');
const User = require('./models/User');
const Course = require('./models/Course');
const Challan = require('./models/Challan');
const Registration = require('./models/Registration');
const RegistrationWindow = require('./models/RegistrationWindow');
const RegistrationSlot = require('./models/RegistrationSlot');

const COURSE = process.argv[2] || 'CSC366';
const REQUESTS = 50;

(async () => {
  const srv = await start(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const course = await Course.findOne({ code: COURSE });
  if (!course) throw new Error(`Course ${COURSE} not found - run npm run seed`);

  // ---- snapshot ----
  const snap = {
    enrolledCount: course.enrolledCount,
    regs: await Registration.find({ course: course._id }).lean(),
    window: await RegistrationWindow.findOne({ semester: course.semester }).lean()
  };
  const paidIds = (await Challan.find({ status: 'paid' }).select('student').lean()).map(c => c.student);
  const students = await User.find({ role: 'student', semester: course.semester, _id: { $in: paidIds }, registeredCredits: { $lte: 18 - course.creditHours } })
    .limit(REQUESTS).lean();
  const affected = new Map(students.map(s => [String(s._id), s.registeredCredits]));
  for (const r of snap.regs) if (!affected.has(String(r.student))) {
    const u = await User.findById(r.student).lean(); affected.set(String(u._id), u.registeredCredits);
  }
  const slotSnap = await RegistrationSlot.find({ student: { $in: students.map(s => s._id) } }).lean();

  try {
    // ---- prepare: empty the course, make sure the window and slots are open ----
    for (const r of snap.regs) if (r.status === 'registered') await User.updateOne({ _id: r.student }, { $inc: { registeredCredits: -course.creditHours } });
    await Registration.deleteMany({ course: course._id });
    await Course.updateOne({ _id: course._id }, { $set: { enrolledCount: 0 } });
    const now = Date.now();
    await RegistrationWindow.updateOne({ semester: course.semester }, { $set: { isOpen: true, startTime: new Date(now - 3600e3), endTime: new Date(now + 3600e3) } }, { upsert: true });
    await RegistrationSlot.updateMany({ student: { $in: students.map(s => s._id) } }, { $set: { slotStart: new Date(now - 60e3) } });

    console.log(`Load test: ${REQUESTS} simultaneous POST /api/registrations -> ${COURSE} (${course.totalSeats} seats, emptied) from ${students.length} different paid students`);
    const reqs = [];
    for (let i = 0; i < REQUESTS; i++) {
      const s = students[i % students.length];
      reqs.push(fetch(`${base}/api/registrations`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${generateToken(s)}` },
        body: JSON.stringify({ courseId: String(course._id) })
      }).then(async r => ({ status: r.status, body: await r.json().catch(() => ({})) })));
    }
    const t0 = Date.now();
    const results = await Promise.all(reqs);
    const ok = results.filter(r => r.status === 201).length;
    const byCode = {};
    results.filter(r => r.status !== 201).forEach(r => { const k = r.body.code || r.status; byCode[k] = (byCode[k] || 0) + 1; });
    const after = await Course.findById(course._id).lean();
    const registered = await Registration.countDocuments({ course: course._id, status: 'registered' });
    console.log(`Finished in ${Date.now() - t0} ms`);
    console.log(`Rejected: ${JSON.stringify(byCode)}`);
    console.log(`DB check: enrolledCount=${after.enrolledCount}, registered rows=${registered}, totalSeats=${after.totalSeats}`);
    console.log(`SUCCESSFUL REGISTRATIONS: ${ok} / ${REQUESTS}  (expected exactly ${course.totalSeats}) -> ${ok === course.totalSeats && registered === ok && after.enrolledCount === ok ? 'PASS' : 'FAIL'}`);
  } finally {
    // ---- restore ----
    await Registration.deleteMany({ course: course._id });
    if (snap.regs.length) await Registration.insertMany(snap.regs);
    await Course.updateOne({ _id: course._id }, { $set: { enrolledCount: snap.enrolledCount } });
    for (const [id, credits] of affected) await User.updateOne({ _id: id }, { $set: { registeredCredits: credits } });
    if (snap.window) await RegistrationWindow.replaceOne({ _id: snap.window._id }, snap.window);
    for (const s of slotSnap) await RegistrationSlot.updateOne({ _id: s._id }, { $set: { slotStart: s.slotStart } });
    console.log('Data restored.');
    srv.close(); await mongoose.disconnect();
  }
})().catch(async (e) => { console.error('LOAD TEST ERROR:', e.message); try { await mongoose.disconnect(); } catch (_) {} process.exit(1); });
