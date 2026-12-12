const mongoose = require('mongoose');

const challanSchema = new mongoose.Schema({
  challanNumber: { type: String, required: true, unique: true, index: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  term: { type: String, default: '' },
  amount: { type: Number, required: true },
  dueDate: { type: String, default: '' },
  status: { type: String, enum: ['generated', 'paid', 'rejected'], default: 'generated' },
  paidAt: { type: Date, default: null },
  verificationCode: { type: String, default: null, unique: true, sparse: true }
}, { timestamps: true });

module.exports = mongoose.model('Challan', challanSchema, 'challans');
