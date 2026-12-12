// Shared eligibility helpers (all rules enforced on the server).
const Challan = require('../models/Challan');
const RegistrationWindow = require('../models/RegistrationWindow');
const RegistrationSlot = require('../models/RegistrationSlot');
const Registration = require('../models/Registration');

const MAX_CREDITS = 18;

function fail(status, code, message, extra = {}) {
  const err = new Error(message);
  err.statusCode = status;
  err.code = code;
  err.extra = extra;
  return err;
}

async function isFeePaid(studentId) {
  return !!(await Challan.exists({ student: studentId, status: 'paid' }));
}

async function getWindowState(semester) {
  const w = await RegistrationWindow.findOne({ semester }).lean();
  const now = new Date();
  const open = !!(w && w.isOpen && now >= new Date(w.startTime) && now <= new Date(w.endTime));
  return { window: w, open };
}

async function getSlot(studentId) {
  return RegistrationSlot.findOne({ student: studentId }).lean();
}

// Throws a distinct error for every failure reason. Used by register and waitlist.
async function assertCanRegister(user) {
  const { open, window } = await getWindowState(user.semester);
  if (!open) throw fail(403, 'WINDOW_CLOSED', 'Registration window is closed for your semester.', { window });
  const slot = await getSlot(user._id);
  if (slot && new Date() < new Date(slot.slotStart)) {
    throw fail(403, 'SLOT_NOT_STARTED', `Your registration slot has not started yet. It opens at ${new Date(slot.slotStart).toLocaleString()}.`, { slot });
  }
  if (!(await isFeePaid(user._id))) throw fail(403, 'FEE_UNPAID', 'Fee unpaid: please pay your challan before registering.');
}

async function isRegisteredIn(studentId, courseId) {
  return !!(await Registration.exists({ student: studentId, course: courseId, status: 'registered' }));
}

module.exports = { MAX_CREDITS, fail, isFeePaid, getWindowState, getSlot, assertCanRegister, isRegisteredIn };
