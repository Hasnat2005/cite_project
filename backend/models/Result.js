const mongoose = require('mongoose');

const resultSchema = new mongoose.Schema({
  exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', default: null },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  courseCode: { type: String, required: true },
  creditHours: { type: Number, required: true },
  marks: { type: Number, required: true },
  totalMarks: { type: Number, required: true },
  grade: { type: String, required: true },
  gradePoints: { type: Number, required: true },
  semester: { type: Number, required: true },
  publishedAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Result', resultSchema, 'results');
