const express = require('express');
const { auth } = require('../middleware/auth');
const Notification = require('../models/Notification');

const router = express.Router();
router.use(auth);
router.get('/my', async (req, res, next) => {
  try {
    const items = await Notification.find({ student: req.user._id }).sort({ createdAt: -1 }).limit(30).lean();
    res.json({ notifications: items.map(n => ({ id: n._id, type: n.type, message: n.message, read: n.read, createdAt: n.createdAt })), unread: items.filter(n => !n.read).length });
  } catch (e) { next(e); }
});
router.patch('/read-all', async (req, res, next) => {
  try { await Notification.updateMany({ student: req.user._id, read: false }, { $set: { read: true } }); res.json({ ok: true }); } catch (e) { next(e); }
});
module.exports = router;
