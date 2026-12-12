const express = require('express');
const { auth, requireRole } = require('../middleware/auth');
const rateLimit = require('../middleware/rateLimit');
const c = require('../controllers/registrationController');

const router = express.Router();
const regLimit = rateLimit({ windowMs: 60_000, max: 20, keyPrefix: 'reg', keyFn: (req) => String(req.user._id) });

router.use(auth, requireRole('student'));
router.get('/my', c.myRegistrations);
router.post('/', regLimit, c.register);
router.delete('/:id', regLimit, c.drop);

module.exports = router;
