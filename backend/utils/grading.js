const GradingScale = require('../models/GradingScale');

const DEFAULT_SCALE = [
  { minMarks: 85, grade: 'A', gradePoints: 4.0 }, { minMarks: 80, grade: 'A-', gradePoints: 3.67 },
  { minMarks: 75, grade: 'B+', gradePoints: 3.33 }, { minMarks: 70, grade: 'B', gradePoints: 3.0 },
  { minMarks: 65, grade: 'B-', gradePoints: 2.67 }, { minMarks: 60, grade: 'C+', gradePoints: 2.33 },
  { minMarks: 55, grade: 'C', gradePoints: 2.0 }, { minMarks: 50, grade: 'D', gradePoints: 1.0 },
  { minMarks: 0, grade: 'F', gradePoints: 0.0 }
];

let cache = null;
async function getScale() {
  if (cache) return cache;
  const rows = await GradingScale.find().sort({ minMarks: -1 }).lean();
  cache = rows.length ? rows.map(r => ({ minMarks: r.minMarks, grade: r.grade, gradePoints: r.gradePoints })) : DEFAULT_SCALE;
  return cache;
}

// percentage (0-100) -> { grade, gradePoints }
async function gradeFor(percentage) {
  const scale = await getScale();
  const p = Math.round(percentage * 100) / 100;
  const row = scale.find(s => p >= s.minMarks) || scale[scale.length - 1];
  return { grade: row.grade, gradePoints: row.gradePoints };
}

const round2 = (n) => Math.round(n * 100) / 100;

module.exports = { getScale, gradeFor, round2 };
