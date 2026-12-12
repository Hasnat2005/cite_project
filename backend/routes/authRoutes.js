const express = require('express');
const { login, me, logout } = require('../controllers/authController');
const { auth } = require('../middleware/auth');
const rateLimit = require('../middleware/rateLimit');

const router = express.Router();

router.post('/login', rateLimit({ windowMs: 60_000, max: 30, keyPrefix: 'login' }), login);
router.get('/me', auth, me);
router.post('/logout', auth, logout);

module.exports = router;
