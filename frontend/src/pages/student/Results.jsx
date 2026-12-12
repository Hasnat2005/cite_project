import { Badge, Empty, ErrorBox, Loading, useApi } from '../../components/ui';

const fix2 = v => (v == null || isNaN(Number(v)) ? '-' : Number(v).toFixed(2));

function gradeTone(g) {
  if (!g) return 'neutral';
  if (g.startsWith('A')) return 'success';
  if (g.startsWith('B')) return 'info';
  if (g === 'F') return 'danger';
  return 'warn';
}

export default function StudentResults() {
  const { data, error, loading, reload } = useApi('/results/my');
  const semesters = data?.semesters || [];

  return (
    <div className="page">
      <div className="page-header-row">
        <div>
          <h2>My Results</h2>
          <p className="muted no-print">Semester-wise grades, GPA and cumulative CGPA.</p>
        </div>
        {semesters.length > 0 && <button className="btn btn-secondary no-print" onClick={() => window.print()}>Print transcript</button>}
      </div>

      {loading && !data && <Loading text="Loading results..." />}
      {error && <ErrorBox message={error} onRetry={reload} />}

      {data && (
        <div className="stats">
          <div className="stat ok"><div className="stat-label">Overall CGPA</div><div className="stat-value">{fix2(data.cgpa)}</div></div>
          <div className="stat"><div className="stat-label">Credit hours earned</div><div className="stat-value">{data.totalCreditHours ?? 0}</div></div>
          <div className="stat"><div className="stat-label">Semesters</div><div className="stat-value">{semesters.length}</div></div>
        </div>
      )}

      {data && semesters.length === 0 && <Empty text="No results have been published yet." />}

      {semesters.map(s => (
        <div className="card section" key={s.semester}>
          <div className="card-header-row">
            <h3 style={{ margin: 0 }}>Semester {s.semester}</h3>
            <div className="row">
              <Badge tone="info">GPA {fix2(s.gpa)}</Badge>
              <Badge tone="success">CGPA {fix2(s.cgpa)}</Badge>
              <Badge tone="neutral">{s.creditHours} CH</Badge>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table table-cards">
              <thead>
                <tr><th>Code</th><th>Course</th><th>CH</th><th>Marks</th><th>%</th><th>Grade</th><th>Grade points</th></tr>
              </thead>
              <tbody>
                {s.courses.map(c => (
                  <tr key={c.courseCode}>
                    <td data-label="Code"><strong>{c.courseCode}</strong></td>
                    <td data-label="Course">{c.title}</td>
                    <td data-label="CH">{c.creditHours}</td>
                    <td data-label="Marks">{c.marks} / {c.totalMarks}</td>
                    <td data-label="%">{c.percentage != null ? `${Number(c.percentage).toFixed(1)}%` : '-'}</td>
                    <td data-label="Grade"><Badge tone={gradeTone(c.grade)}>{c.grade}</Badge></td>
                    <td data-label="Grade points">{fix2(c.gradePoints)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {data?.scale?.length > 0 && (
        <div className="card section">
          <h3 style={{ marginTop: 0 }}>Grading scale</h3>
          <div className="table-wrap">
            <table className="table compact">
              <thead><tr><th>Minimum marks (%)</th><th>Grade</th><th>Grade points</th></tr></thead>
              <tbody>
                {data.scale.map(r => (
                  <tr key={r.grade}><td>{r.minMarks}+</td><td><strong>{r.grade}</strong></td><td>{fix2(r.gradePoints)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
