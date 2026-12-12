const Result = require('../models/Result');
const CourseCatalog = require('../models/CourseCatalog');
const Course = require('../models/Course');
const { getScale, gradeFor, round2 } = require('../utils/grading');

// Build per-semester course results (several published exams in one course are combined).
async function buildTranscript(studentId) {
  const rows = await Result.find({ student: studentId, publishedAt: { $ne: null } })
    .populate('exam', 'title type isResultPublished').lean();
  const visible = rows.filter(r => !r.exam || r.exam.isResultPublished);
  const codes = [...new Set(visible.map(r => r.courseCode))];
  const [cat, cur] = await Promise.all([CourseCatalog.find({ courseCode: { $in: codes } }).lean(), Course.find({ code: { $in: codes } }).lean()]);
  const titles = new Map([...cat.map(c => [c.courseCode, c.title]), ...cur.map(c => [c.code, c.title])]);

  const groups = new Map(); // `${sem}|${code}` -> aggregate
  for (const r of visible) {
    const k = `${r.semester}|${r.courseCode}`;
    const g = groups.get(k) || { semester: r.semester, courseCode: r.courseCode, title: titles.get(r.courseCode) || r.courseCode, creditHours: r.creditHours, marks: 0, totalMarks: 0, exams: [], historyGP: null, historyGrade: null };
    g.marks += r.marks; g.totalMarks += r.totalMarks;
    g.exams.push({ id: r._id, exam: r.exam ? r.exam.title : 'Final result', marks: r.marks, totalMarks: r.totalMarks });
    if (!r.exam && g.exams.length === 1) { g.historyGP = r.gradePoints; g.historyGrade = r.grade; }
    groups.set(k, g);
  }
  const courses = [];
  for (const g of groups.values()) {
    const percentage = g.totalMarks ? (g.marks / g.totalMarks) * 100 : 0;
    let grade, gradePoints;
    if (g.exams.length === 1 && g.historyGP !== null) { grade = g.historyGrade; gradePoints = g.historyGP; }
    else ({ grade, gradePoints } = await gradeFor(percentage));
    courses.push({ semester: g.semester, courseCode: g.courseCode, title: g.title, creditHours: g.creditHours, marks: g.marks, totalMarks: g.totalMarks, percentage: round2(percentage), grade, gradePoints, exams: g.exams });
  }
  courses.sort((a, b) => a.semester - b.semester || a.courseCode.localeCompare(b.courseCode));

  // GPA per semester and running CGPA, weighted by credit hours.
  const semesters = [];
  let cumPts = 0, cumCh = 0;
  for (const sem of [...new Set(courses.map(c => c.semester))]) {
    const list = courses.filter(c => c.semester === sem);
    const pts = list.reduce((s, c) => s + c.gradePoints * c.creditHours, 0);
    const ch = list.reduce((s, c) => s + c.creditHours, 0);
    cumPts += pts; cumCh += ch;
    semesters.push({ semester: sem, courses: list, creditHours: ch, gpa: ch ? round2(pts / ch) : 0, cgpa: cumCh ? round2(cumPts / cumCh) : 0 });
  }
  return { semesters, cgpa: cumCh ? round2(cumPts / cumCh) : 0, totalCreditHours: cumCh };
}

// GET /api/results/my
async function myResults(req, res, next) {
  try {
    const t = await buildTranscript(req.user._id);
    res.json({ ...t, scale: await getScale() });
  } catch (e) { next(e); }
}

// GET /api/results/cgpa
async function myCgpa(req, res, next) {
  try {
    const t = await buildTranscript(req.user._id);
    res.json({ cgpa: t.cgpa, totalCreditHours: t.totalCreditHours, semesters: t.semesters.map(s => ({ semester: s.semester, gpa: s.gpa, cgpa: s.cgpa, creditHours: s.creditHours })), scale: await getScale() });
  } catch (e) { next(e); }
}

module.exports = { myResults, myCgpa, buildTranscript };
