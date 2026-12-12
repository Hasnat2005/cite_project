const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  status: { type: String, enum: ['registered', 'waitlisted', 'dropped'], default: 'registered' },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

registrationSchema.index({ student: 1, course: 1 }, { unique: true });

registrationSchema.index({ course: 1, status: 1, createdAt: 1 });

module.exports = mongoose.model('Registration', registrationSchema, 'registrations');
