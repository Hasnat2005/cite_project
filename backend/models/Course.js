const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, index: true },
  title: { type: String, required: true },
  creditHours: { type: Number, required: true },
  semester: { type: Number, required: true },
  department: { type: String, default: '' },
  totalSeats: { type: Number, required: true },
  enrolledCount: { type: Number, default: 0 }
}, { timestamps: true });

courseSchema.index({ semester: 1 });

module.exports = mongoose.model('Course', courseSchema, 'courses');
