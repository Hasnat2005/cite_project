const mongoose = require('mongoose');
const Course = require('../models/Course');
const User = require('../models/User');
const Registration = require('../models/Registration');
const Notification = require('../models/Notification');
const { MAX_CREDITS, fail, isFeePaid, getWindowState, getSlot, assertCanRegister } = require('../utils/rules');

// ---- Course list with a few-second cache (per semester) ----
const courseCache = new Map(); // semester -> { at, data }
const CACHE_MS = 3000;
function clearCourseCache() { courseCache.clear(); }

async function cachedCourses(semester) {
  const hit = courseCache.get(semester);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  const data = await Course.find({ semester })
    .select('code title creditHours semester department totalSeats enrolledCount')
    .sort({ code: 1 }).lean();
  courseCache.set(semester, { at: Date.now(), data });
  return data;
}

// GET /api/courses?search=&page=&limit=
async function listCourses(req, res, next) {
  try {
    const all = await cachedCourses(req.user.semester);
    const search = String(req.query.search || '').trim().toLowerCase();
    const filtered = search ? all.filter(c => c.code.toLowerCase().includes(search) || c.title.toLowerCase().includes(search)) : all;
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const pageItems = filtered.slice((page - 1) * limit, page * limit);
    const regs = await Registration.find({ student: req.user._id, status: { $ne: 'dropped' } }).select('course status').lean();
    const statusByCourse = new Map(regs.map(r => [String(r.course), { status: r.status, id: r._id }]));
    res.json({
      courses: pageItems.map(c => ({
        id: c._id, code: c.code, title: c.title, creditHours: c.creditHours,
        totalSeats: c.totalSeats, enrolledCount: c.enrolledCount,
        seatsLeft: Math.max(c.totalSeats - c.enrolledCount, 0),
        myStatus: statusByCourse.get(String(c._id))?.status || null,
        registrationId: statusByCourse.get(String(c._id))?.id || null
      })),
      page, limit, total: filtered.length, pages: Math.ceil(filtered.length / limit) || 1
    });
  } catch (e) { next(e); }
}

// POST /api/registrations  { courseId, waitlist?: boolean }
async function register(req, res, next) {
  const user = req.user;
  const { courseId, waitlist } = req.body || {};
  try {
    if (!mongoose.Types.ObjectId.isValid(courseId)) throw fail(400, 'BAD_COURSE', 'Invalid course.');
    const course = await Course.findById(courseId).lean();
    if (!course) throw fail(404, 'COURSE_NOT_FOUND', 'Course not found.');
    if (course.semester !== user.semester) throw fail(403, 'WRONG_SEMESTER', 'This course is not offered for your semester.');

    await assertCanRegister(user);

    const existing = await Registration.findOne({ student: user._id, course: course._id }).lean();
    if (existing && existing.status === 'registered') throw fail(409, 'ALREADY_REGISTERED', `You are already registered in ${course.code}.`);
    if (existing && existing.status === 'waitlisted') throw fail(409, 'ALREADY_WAITLISTED', `You are already on the waitlist for ${course.code}.`);

    // 1) Reserve credit hours atomically: only succeeds if total stays within the limit.
    const ch = course.creditHours;
    const creditOk = await User.findOneAndUpdate(
      { _id: user._id, registeredCredits: { $lte: MAX_CREDITS - ch } },
      { $inc: { registeredCredits: ch } }, { new: true }
    );
    if (!creditOk) {
      throw fail(400, 'CREDIT_LIMIT', `Credit limit exceeded: adding ${course.code} (${ch} cr) would exceed the ${MAX_CREDITS}-credit maximum.`);
    }

    // 2) Reserve a seat atomically: condition enrolledCount < totalSeats checked inside the update itself.
    const seat = await Course.findOneAndUpdate(
      { _id: course._id, $expr: { $lt: ['$enrolledCount', '$totalSeats'] } },
      { $inc: { enrolledCount: 1 } }, { new: true }
    );
    if (!seat) {
      await User.updateOne({ _id: user._id }, { $inc: { registeredCredits: -ch } }); // release credits
      if (!waitlist) throw fail(409, 'COURSE_FULL', `${course.code} is full. You can join the waitlist.`, { canWaitlist: true });
      return joinWaitlist(user, course, existing, res);
    }

    // 3) Record the registration. Unique (student, course) index blocks double clicks.
    try {
      let reg;
      if (existing) {
        reg = await Registration.findOneAndUpdate({ _id: existing._id, status: 'dropped' },
          { $set: { status: 'registered', createdAt: new Date() } }, { new: true });
        if (!reg) throw Object.assign(new Error('dup'), { code: 11000 });
      } else {
        reg = await Registration.create({ student: user._id, course: course._id, status: 'registered' });
      }
      return res.status(201).json({ message: `Registered in ${course.code}.`, registration: { id: reg._id, status: reg.status }, seatsLeft: seat.totalSeats - seat.enrolledCount });
    } catch (e) {
      // Roll back both reservations (duplicate request lost the race)
      await Course.updateOne({ _id: course._id }, { $inc: { enrolledCount: -1 } });
      await User.updateOne({ _id: user._id }, { $inc: { registeredCredits: -ch } });
      if (e.code === 11000) throw fail(409, 'ALREADY_REGISTERED', `You are already registered in ${course.code}.`);
      throw e;
    }
  } catch (e) {
    if (e.code && typeof e.code === 'string') return res.status(e.statusCode).json({ message: e.message, code: e.code, ...e.extra });
    next(e);
  }
}

async function joinWaitlist(user, course, existing, res) {
  if ((user.registeredCredits || 0) + course.creditHours > MAX_CREDITS) {
    return res.status(400).json({ code: 'CREDIT_LIMIT', message: `Credit limit exceeded: cannot waitlist ${course.code}.` });
  }
  try {
    let reg;
    if (existing) reg = await Registration.findOneAndUpdate({ _id: existing._id, status: 'dropped' }, { $set: { status: 'waitlisted', createdAt: new Date() } }, { new: true });
    else reg = await Registration.create({ student: user._id, course: course._id, status: 'waitlisted' });
    if (!reg) return res.status(409).json({ code: 'ALREADY_WAITLISTED', message: 'Already on the waitlist.' });
    const position = await Registration.countDocuments({ course: course._id, status: 'waitlisted', createdAt: { $lte: reg.createdAt } });
    return res.status(201).json({ message: `${course.code} is full. You joined the waitlist (position ${position}).`, registration: { id: reg._id, status: 'waitlisted' }, position });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ code: 'ALREADY_WAITLISTED', message: 'Already on the waitlist.' });
    throw e;
  }
}

// Give a freed seat to the first eligible waitlisted student. Returns true if the seat was handed over.
async function promoteFromWaitlist(course) {
  const queue = await Registration.find({ course: course._id, status: 'waitlisted' }).sort({ createdAt: 1 }).limit(20).lean();
  for (const w of queue) {
    if (!(await isFeePaid(w.student))) continue;
    const credit = await User.findOneAndUpdate(
      { _id: w.student, registeredCredits: { $lte: MAX_CREDITS - course.creditHours } },
      { $inc: { registeredCredits: course.creditHours } });
    if (!credit) continue;
    const promoted = await Registration.findOneAndUpdate({ _id: w._id, status: 'waitlisted' }, { $set: { status: 'registered' } });
    if (!promoted) { await User.updateOne({ _id: w.student }, { $inc: { registeredCredits: -course.creditHours } }); continue; }
    await Notification.create({ student: w.student, type: 'waitlist', message: `Good news! A seat opened in ${course.code} ${course.title} and you have been registered automatically.` });
    return true;
  }
  return false;
}

// DELETE /api/registrations/:id
async function drop(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: 'Invalid registration id.' });
    const { open } = await getWindowState(req.user.semester);
    if (!open) return res.status(403).json({ code: 'WINDOW_CLOSED', message: 'Registration window is closed: courses can only be dropped while it is open.' });

    const reg = await Registration.findOneAndUpdate(
      { _id: id, student: req.user._id, status: { $in: ['registered', 'waitlisted'] } },
      { $set: { status: 'dropped' } });
    if (!reg) return res.status(404).json({ code: 'NOT_FOUND', message: 'Registration not found.' });
    const course = await Course.findById(reg.course).lean();
    if (reg.status === 'waitlisted') return res.json({ message: `Left the waitlist for ${course.code}.` });

    await User.updateOne({ _id: req.user._id }, { $inc: { registeredCredits: -course.creditHours } });
    // Seat is transferred directly to the waitlist head (enrolledCount unchanged), otherwise released.
    const promoted = await promoteFromWaitlist(course);
    if (!promoted) await Course.updateOne({ _id: course._id, enrolledCount: { $gt: 0 } }, { $inc: { enrolledCount: -1 } });
    res.json({ message: `Dropped ${course.code}.${promoted ? ' The seat went to the next student on the waitlist.' : ''}`, promoted });
  } catch (e) { next(e); }
}

// GET /api/registrations/my
async function myRegistrations(req, res, next) {
  try {
    const regs = await Registration.find({ student: req.user._id, status: { $in: ['registered', 'waitlisted'] } })
      .populate('course', 'code title creditHours').sort({ createdAt: 1 }).lean();
    const [win, slot, paid, me] = await Promise.all([getWindowState(req.user.semester), getSlot(req.user._id), isFeePaid(req.user._id), User.findById(req.user._id).select('registeredCredits').lean()]);
    const items = [];
    for (const r of regs) {
      let position = null;
      if (r.status === 'waitlisted') position = await Registration.countDocuments({ course: r.course._id, status: 'waitlisted', createdAt: { $lte: r.createdAt } });
      items.push({ id: r._id, status: r.status, createdAt: r.createdAt, position, course: { id: r.course._id, code: r.course.code, title: r.course.title, creditHours: r.course.creditHours } });
    }
    res.json({
      registrations: items,
      totalCredits: me?.registeredCredits || 0,
      maxCredits: MAX_CREDITS,
      windowOpen: win.open,
      window: win.window ? { startTime: win.window.startTime, endTime: win.window.endTime, isOpen: win.window.isOpen } : null,
      slot: slot ? { slotStart: slot.slotStart, slotEnd: slot.slotEnd, started: new Date() >= new Date(slot.slotStart) } : null,
      feePaid: paid
    });
  } catch (e) { next(e); }
}

module.exports = { listCourses, register, drop, myRegistrations, clearCourseCache, promoteFromWaitlist };
