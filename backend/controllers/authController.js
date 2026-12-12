const bcrypt = require('bcryptjs');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');

function safeUser(user) {
  return {
    id: user._id,
    name: user.name,
    rollNumber: user.rollNumber,
    email: user.email,
    role: user.role,
    semester: user.semester,
    department: user.department,
    program: user.program,
    feeDefaulter: user.feeDefaulter,
    registeredCredits: user.registeredCredits || 0
  };
}

async function login(req, res, next) {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) {
      return res.status(400).json({ message: 'Roll number/email and password are required' });
    }

    const id = String(identifier).trim();
    const user = await User.findOne({
      $or: [{ rollNumber: id }, { email: id.toLowerCase() }]
    });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const ok = await bcrypt.compare(String(password), user.passwordHash);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

    const token = generateToken(user);
    res.json({ token, user: safeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  res.json({ user: safeUser(req.user) });
}

async function logout(req, res) {
  // JWT is stateless; client clears token. Endpoint exists for API completeness.
  res.json({ message: 'Logged out' });
}

module.exports = { login, me, logout, safeUser };
