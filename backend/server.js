require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const feeRoutes = require('./routes/feeRoutes');
const adminRoutes = require('./routes/adminRoutes');
const courseRoutes = require('./routes/courseRoutes');
const registrationRoutes = require('./routes/registrationRoutes');
const examRoutes = require('./routes/examRoutes');
const resultRoutes = require('./routes/resultRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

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
app.set('trust proxy', 1);
app.use(express.json({ limit: '200kb' }));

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
app.use('/api/courses', courseRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/results', resultRoutes);
app.use('/api/notifications', notificationRoutes);

// Production: serve the built React app from ../frontend/dist (single deployable service)
const path = require('path');
const fs = require('fs');
const dist = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

function start(port = PORT) {
  return connectDB().then(() => {
    console.log(`MongoDB connected: ${mongoose.connection.name}`);
    require('./controllers/examController').startAutoSubmitSweeper();
    return new Promise((resolve) => { const srv = app.listen(port, () => { console.log(`Server running on port ${srv.address().port}`); resolve(srv); }); });
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
}

module.exports = { app, start, mongoose };
