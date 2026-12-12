const mongoose = require('mongoose');

const challanSchema = new mongoose.Schema({
  challanNumber: { type: String, required: true, unique: true, index: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  term: { type: String, default: '' },
  amount: { type: Number, required: true },
  dueDate: { type: String, default: '' },
  status: { type: String, enum: ['generated', 'paid', 'rejected'], default: 'generated' },
  paidAt: { type: Date, default: null },
  verificationCode: { type: String, default: null }
}, { timestamps: true });

challanSchema.index({ verificationCode: 1 }, { unique: true, partialFilterExpression: { verificationCode: { $type: 'string' } } });
challanSchema.index({ status: 1 });
challanSchema.index({ student: 1 });

module.exports = mongoose.model('Challan', challanSchema, 'challans');
