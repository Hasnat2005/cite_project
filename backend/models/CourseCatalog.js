const mongoose = require('mongoose');

const courseCatalogSchema = new mongoose.Schema({
  courseCode: { type: String, required: true },
  title: { type: String, required: true },
  creditHours: { type: Number, required: true },
  semester: { type: Number, required: true },
  offeredThisTerm: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('CourseCatalog', courseCatalogSchema, 'coursecatalogs');
