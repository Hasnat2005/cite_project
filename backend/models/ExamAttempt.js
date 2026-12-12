const mongoose = require('mongoose');

const examAttemptSchema = new mongoose.Schema({
  exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  answers: [{ type: Number }],
  startedAt: { type: Date, default: null },
  submittedAt: { type: Date, default: null },
  score: { type: Number, default: null },
  status: { type: String, enum: ['in_progress', 'submitted', 'auto-submitted'], default: 'in_progress' }
}, { timestamps: true });

examAttemptSchema.index({ exam: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('ExamAttempt', examAttemptSchema, 'examattempts');
