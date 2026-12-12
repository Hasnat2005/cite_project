const mongoose = require('mongoose');

const registrationSlotSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  semester: { type: Number, required: true },
  slotStart: { type: Date, required: true },
  slotEnd: { type: Date, required: true }
}, { timestamps: true });

module.exports = mongoose.model('RegistrationSlot', registrationSlotSchema, 'registrationslots');
