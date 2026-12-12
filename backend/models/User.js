const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  rollNumber: { type: String, required: true, unique: true, index: true },
  email: { type: String, required: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['student', 'admin', 'teacher'], required: true },
  semester: { type: Number, default: null },
  department: { type: String, default: '' },
  program: { type: String, default: '' },
  feeDefaulter: { type: Boolean, default: false },
  registeredCredits: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema, 'users');
