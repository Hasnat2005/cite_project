require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const feeRoutes = require('./routes/feeRoutes');
const adminRoutes = require('./routes/adminRoutes');

const User = require('./models/User');
const Course = require('./models/Course');
const Registration = require('./models/Registration');
const Challan = require('./models/Challan');
const RegistrationWindow = require('./models/RegistrationWindow');
const RegistrationSlot = require('./models/RegistrationSlot');
const Exam = require('./models/Exam');
const ExamAttempt = require('./models/ExamAttempt');
const Result = require('./models/Result');
const CourseCatalog = require('./models/CourseCatalog');
const GradingScale = require('./models/GradingScale');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res, next) => {
  try {
    const stateMap = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
    const dbState = mongoose.connection.readyState;
    const [users, courses, registrations, challans, registrationwindows, registrationslots, exams, examattempts, results, coursecatalogs, gradingscales] = await Promise.all([
      User.countDocuments(),
      Course.countDocuments(),
      Registration.countDocuments(),
      Challan.countDocuments(),
      RegistrationWindow.countDocuments(),
      RegistrationSlot.countDocuments(),
      Exam.countDocuments(),
      ExamAttempt.countDocuments(),
      Result.countDocuments(),
      CourseCatalog.countDocuments(),
      GradingScale.countDocuments()
    ]);

    res.json({
      status: 'ok',
      db: {
        state: stateMap[dbState] || String(dbState),
        connected: dbState === 1,
        name: mongoose.connection.name || null
      },
      counts: {
        users,
        courses,
        registrations,
        challans,
        registrationwindows,
        registrationslots,
        exams,
        examattempts,
        results,
        coursecatalogs,
        gradingscales
      }
    });
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/fees', feeRoutes);
app.use('/api/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    console.log(`MongoDB connected: ${mongoose.connection.name}`);
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
