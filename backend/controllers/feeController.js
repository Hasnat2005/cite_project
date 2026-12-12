const mongoose = require('mongoose');
const Challan = require('../models/Challan');
const { generateVerificationCode, maskName } = require('../utils/code');

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

async function getMyChallan(req, res, next) {
  try {
    const challan = await Challan.findOne({ student: req.user._id }).sort({ createdAt: -1 }).lean();
    if (!challan) return res.status(404).json({ message: 'No challan found for your account' });
    res.json({
      challan: {
        id: challan._id,
        challanNumber: challan.challanNumber,
        term: challan.term,
        amount: challan.amount,
        dueDate: challan.dueDate,
        status: challan.status,
        paidAt: challan.paidAt,
        verificationCode: challan.verificationCode || null,
        feeDefaulter: !!req.user.feeDefaulter
      }
    });
  } catch (err) { next(err); }
}

async function createUniqueCode() {
  // Try a few times to avoid the astronomically unlikely collision
  for (let i = 0; i < 8; i++) {
    const code = generateVerificationCode(8);
    const exists = await Challan.exists({ verificationCode: code });
    if (!exists) return code;
  }
  // fallback: longer code
  return generateVerificationCode(10);
}

async function payChallan(req, res, next) {
  try {
    const { challanId } = req.params;
    if (!isValidObjectId(challanId)) {
      return res.status(400).json({ message: 'Invalid challan id' });
    }

    // Single atomic conditional update: only own challan, only status generated
    const verificationCode = await createUniqueCode();
    const paidAt = new Date();
    const updated = await Challan.findOneAndUpdate(
      { _id: challanId, student: req.user._id, status: 'generated' },
      { $set: { status: 'paid', paidAt, verificationCode } },
      { new: true }
    ).lean();

    if (updated) {
      return res.json({
        message: 'Payment successful. Challan marked as paid.',
        challan: {
          id: updated._id,
          challanNumber: updated.challanNumber,
          term: updated.term,
          amount: updated.amount,
          dueDate: updated.dueDate,
          status: updated.status,
          paidAt: updated.paidAt,
          verificationCode: updated.verificationCode
        }
      });
    }

    // No update happened - determine why
    const existing = await Challan.findById(challanId).lean();
    if (!existing) return res.status(404).json({ message: 'Challan not found' });
    if (String(existing.student) !== String(req.user._id)) {
      return res.status(404).json({ message: 'Challan not found' });
    }
    if (existing.status === 'paid') {
      return res.status(200).json({
        message: 'Challan is already paid.',
        challan: {
          id: existing._id,
          challanNumber: existing.challanNumber,
          term: existing.term,
          amount: existing.amount,
          dueDate: existing.dueDate,
          status: existing.status,
          paidAt: existing.paidAt,
          verificationCode: existing.verificationCode
        }
      });
    }
    if (existing.status === 'rejected') {
      return res.status(400).json({ message: 'This challan was rejected and cannot be paid. Please contact the administration.' });
    }
    return res.status(400).json({ message: 'Challan cannot be paid in its current state' });
  } catch (err) {
    // Handle rare unique collision on verificationCode by retrying once
    if (err && err.code === 11000 && err.keyPattern && err.keyPattern.verificationCode) {
      try {
        const verificationCode = await createUniqueCode();
        const paidAt = new Date();
        const updated = await Challan.findOneAndUpdate(
          { _id: req.params.challanId, student: req.user._id, status: 'generated' },
          { $set: { status: 'paid', paidAt, verificationCode } },
          { new: true }
        ).lean();
        if (updated) {
          return res.json({
            message: 'Payment successful. Challan marked as paid.',
            challan: {
              id: updated._id,
              challanNumber: updated.challanNumber,
              term: updated.term,
              amount: updated.amount,
              dueDate: updated.dueDate,
              status: updated.status,
              paidAt: updated.paidAt,
              verificationCode: updated.verificationCode
            }
          });
        }
      } catch (e2) { return next(e2); }
    }
    next(err);
  }
}

async function verifyChallan(req, res, next) {
  try {
    const challanNumber = String(req.params.challanNumber || '').trim();
    const code = String(req.query.code || '').trim().toUpperCase();

    if (!challanNumber) return res.status(400).json({ message: 'Challan number is required' });

    const challan = await Challan.findOne({ challanNumber }).populate('student', 'name rollNumber').lean();
    if (!challan) {
      return res.json({
        challanNumber,
        result: 'NOT_FOUND',
        message: 'No challan found for this challan number.'
      });
    }

    // Precedence derived from tests: REJECTED -> UNPAID -> INVALID_CODE -> GENUINE_PAID
    let result;
    let message;
    if (challan.status === 'rejected') {
      result = 'REJECTED';
      message = 'This challan has been rejected by the administration.';
    } else if (challan.status !== 'paid') {
      result = 'UNPAID';
      message = 'This challan exists but is not paid.';
    } else if (!challan.verificationCode || challan.verificationCode.toUpperCase() !== code) {
      result = 'INVALID_CODE';
      message = 'Challan number exists, but the verification code is incorrect.';
    } else {
      result = 'GENUINE_PAID';
      message = 'Challan is genuine and paid.';
    }

    return res.json({
      challanNumber: challan.challanNumber,
      result,
      message,
      amount: challan.amount,
      term: challan.term,
      studentName: maskName(challan.student?.name),
      paidAt: challan.status === 'paid' ? challan.paidAt : null
    });
  } catch (err) { next(err); }
}

async function adminListChallans(req, res, next) {
  try {
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || '10', 10), 1), 100);
    const status = String(req.query.status || '').trim();
    const q = String(req.query.q || '').trim();

    const filter = {};
    if (status) {
      const allowed = ['generated', 'paid', 'rejected'];
      if (!allowed.includes(status)) return res.status(400).json({ message: 'Invalid status filter' });
      filter.status = status;
    }

    if (q) {
      // search by challan number or roll number
      const or = [{ challanNumber: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }];
      // find matching students by roll number
      const User = require('../models/User');
      const students = await User.find({ rollNumber: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }).select('_id').lean();
      if (students.length) or.push({ student: { $in: students.map(s => s._id) } });
      filter.$or = or;
    }

    const [total, challans] = await Promise.all([
      Challan.countDocuments(filter),
      Challan.find(filter)
        .populate('student', 'name rollNumber email semester program feeDefaulter')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
    ]);

    res.json({
      challans: challans.map(c => ({
        id: c._id,
        challanNumber: c.challanNumber,
        term: c.term,
        amount: c.amount,
        dueDate: c.dueDate,
        status: c.status,
        paidAt: c.paidAt,
        hasVerificationCode: !!c.verificationCode,
        student: c.student ? {
          id: c.student._id,
          name: c.student.name,
          rollNumber: c.student.rollNumber,
          email: c.student.email,
          semester: c.student.semester,
          program: c.student.program,
          feeDefaulter: c.student.feeDefaulter
        } : null
      })),
      pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) }
    });
  } catch (err) { next(err); }
}

async function rejectChallan(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ message: 'Invalid challan id' });

    const updated = await Challan.findOneAndUpdate(
      { _id: id, status: { $ne: 'rejected' } },
      { $set: { status: 'rejected', verificationCode: null } },
      { new: true }
    ).populate('student', 'name rollNumber').lean();

    if (updated) {
      return res.json({ message: 'Challan rejected.', challan: { id: updated._id, challanNumber: updated.challanNumber, status: updated.status } });
    }

    const existing = await Challan.findById(id).lean();
    if (!existing) return res.status(404).json({ message: 'Challan not found' });
    return res.status(200).json({ message: 'Challan is already rejected.', challan: { id: existing._id, challanNumber: existing.challanNumber, status: existing.status } });
  } catch (err) { next(err); }
}

module.exports = { getMyChallan, payChallan, verifyChallan, adminListChallans, rejectChallan };
