const mongoose = require('mongoose');

const gradingScaleSchema = new mongoose.Schema({
  minMarks: { type: Number, required: true },
  grade: { type: String, required: true },
  gradePoints: { type: Number, required: true }
}, { timestamps: true });

module.exports = mongoose.model('GradingScale', gradingScaleSchema, 'gradingscales');
