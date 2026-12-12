const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  text: { type: String, required: true },
  options: [{ type: String }],
  correctIndex: { type: Number, required: true },
  marks: { type: Number, required: true }
}, { _id: false });

const examSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  courseCode: { type: String, default: '' },
  title: { type: String, required: true },
  type: { type: String, enum: ['midterm', 'final', 'quiz'], required: true },
  semester: { type: Number },
  date: { type: String, default: null },
  startTime: { type: String, default: null },
  durationMinutes: { type: Number, required: true },
  room: { type: String, default: null },
  totalMarks: { type: Number, required: true },
  questions: [questionSchema],
  opensAt: { type: Date, default: null },
  closesAt: { type: Date, default: null },
  isDateSheetPublished: { type: Boolean, default: false },
  isResultPublished: { type: Boolean, default: false },
  demoNote: { type: String, default: '' },
  isRevised: { type: Boolean, default: false },
  revisedAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

examSchema.index({ course: 1 });
examSchema.index({ date: 1, startTime: 1 });

module.exports = mongoose.model('Exam', examSchema, 'exams');
