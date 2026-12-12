const mongoose = require('mongoose');

const registrationWindowSchema = new mongoose.Schema({
  semester: { type: Number, required: true },
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
  isOpen: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('RegistrationWindow', registrationWindowSchema, 'registrationwindows');
