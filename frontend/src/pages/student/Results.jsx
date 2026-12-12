import { useEffect, useState } from 'react';
import { ChevronDown, GraduationCap, Printer } from 'lucide-react';
import { Badge, Button, Card, DataTable, EmptyState, ErrorState, PageHeader, Skeleton, SkeletonRows, useApi } from '../../ui';
import './groupB.css';

const fix2 = v => (v == null || isNaN(Number(v)) ? '-' : Number(v).toFixed(2));

function gradeTone(g) {
  if (!g) return 'neutral';
  if (g.startsWith('A')) return 'success';
  if (g.startsWith('B')) return 'info';
  if (g === 'F') return 'danger';
  return 'warn';
}

const MAX_GPA = 4;

function GpaChart({ semesters }) {
  const W = 600, H = 220, padL = 32, padR = 12, padT = 20, padB = 28;
  const innerW = W - padL - padR, innerH = H - padT - padB;
  const n = semesters.length;
  const step = innerW / n;
  const barW = Math.min(56, step * 0.5);
  const y = v => padT + innerH - (Math.max(0, Math.min(MAX_GPA, Number(v) || 0)) / MAX_GPA) * innerH;
  const cx = i => padL + step * i + step / 2;
  const line = semesters.map((s, i) => `${i ? 'L' : 'M'}${cx(i).toFixed(1)},${y(s.cgpa).toFixed(1)}`).join(' ');
  const summary = semesters.map(s => `semester ${s.semester}: GPA ${fix2(s.gpa)}, CGPA ${fix2(s.cgpa)}`).join('; ');

  return (
    <>
      <svg className="gb-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`GPA by semester on a 4.00 scale. ${summary}.`}>
        {[0, 1, 2, 3, 4].map(t => (
          <g key={t}>
            <line className="grid-line" x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} />
            <text className="axis-text" x={padL - 8} y={y(t) + 4} textAnchor="end">{t.toFixed(1)}</text>
          </g>
        ))}
        {semesters.map((s, i) => (
          <g key={s.semester}>
            <rect className="bar" x={cx(i) - barW / 2} y={y(s.gpa)} width={barW} height={Math.max(0, padT + innerH - y(s.gpa))} rx="4" />
            <text className="bar-label" x={cx(i)} y={y(s.gpa) - 6} textAnchor="middle">{fix2(s.gpa)}</text>
            <text className="axis-text" x={cx(i)} y={H - 8} textAnchor="middle">Sem {s.semester}</text>
          </g>
        ))}
        {n > 1 && <path className="line" d={line} />}
        {semesters.map((s, i) => <circle key={s.semester} className="dot" cx={cx(i)} cy={y(s.cgpa)} r="4" />)}
      </svg>
      <div className="gb-chart-legend" aria-hidden>
        <span><i className="k-bar" />Semester GPA</span>
        <span><i className="k-line" />Running CGPA</span>
      </div>
      <table className="sr-only">
        <caption>GPA and CGPA by semester</caption>
        <thead><tr><th>Semester</th><th>GPA</th><th>CGPA</th></tr></thead>
        <tbody>{semesters.map(s => <tr key={s.semester}><td>{s.semester}</td><td>{fix2(s.gpa)}</td><td>{fix2(s.cgpa)}</td></tr>)}</tbody>
      </table>
    </>
  );
}

const courseColumns = [
  { key: 'course', label: 'Course', render: c => <span><span className="gb-code">{c.courseCode}</span> <span className="muted">{c.title}</span></span> },
  { key: 'creditHours', label: 'Credits', align: 'right', render: c => <span className="num">{c.creditHours}</span> },
  { key: 'marks', label: 'Marks', align: 'right', render: c => <span className="num">{c.marks}</span> },
  { key: 'totalMarks', label: 'Total', align: 'right', render: c => <span className="num">{c.totalMarks}</span> },
  { key: 'percentage', label: 'Percentage', align: 'right', render: c => <span className="num">{c.percentage != null ? `${Number(c.percentage).toFixed(1)}%` : '-'}</span> },
  { key: 'grade', label: 'Grade', render: c => <Badge tone={gradeTone(c.grade)} icon={false}>{c.grade}</Badge> },
  { key: 'gradePoints', label: 'Points', align: 'right', render: c => <span className="num">{fix2(c.gradePoints)}</span> },
];

export default function StudentResults() {
  const { data, error, loading, reload } = useApi('/results/my');
  const semesters = data?.semesters || [];
  const [open, setOpen] = useState({});

  // Latest semester starts expanded.
  const latest = semesters.length ? semesters[semesters.length - 1].semester : null;
  useEffect(() => { if (latest != null) setOpen(o => (Object.keys(o).length ? o : { [latest]: true })); }, [latest]);
  const toggle = (sem) => setOpen(o => ({ ...o, [sem]: !o[sem] }));

  return (
    <div className="page">
      <PageHeader title="My results" description="Semester grades, GPA and cumulative CGPA."
        actions={semesters.length > 0 ? <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print transcript</Button> : null} />

      {loading && !data && (
        <div className="gb-hero">
          <Card><Skeleton h={14} w="40%" /><Skeleton h={48} w="60%" style={{ marginTop: 12 }} /></Card>
          <Card><SkeletonRows rows={5} /></Card>
        </div>
      )}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && semesters.length === 0 && (
        <Card flat><EmptyState icon={GraduationCap} title="No results published yet" text="Your grades appear here once the exam office publishes them." /></Card>
      )}

      {data && semesters.length > 0 && (
        <div className="gb-hero">
          <Card className="gb-cgpa">
            <span className="gb-cgpa-label">Overall CGPA</span>
            <span className="gb-cgpa-value">{fix2(data.cgpa)}</span>
            <span className="small muted">out of 4.00</span>
            <dl className="kv">
              <dt>Credit hours earned</dt><dd>{data.totalCreditHours ?? 0}</dd>
              <dt>Semesters</dt><dd>{semesters.length}</dd>
            </dl>
          </Card>
          <Card title="GPA trend">
            <GpaChart semesters={semesters} />
          </Card>
        </div>
      )}

      {semesters.map(s => {
        const isOpen = !!open[s.semester];
        const pid = `gb-sem-${s.semester}`;
        return (
          <section className="gb-acc" key={s.semester}>
            <button type="button" className="gb-acc-btn" aria-expanded={isOpen} aria-controls={pid} onClick={() => toggle(s.semester)}>
              <h2>Semester {s.semester}</h2>
              <span className="row num" style={{ gap: 8 }}>
                <Badge tone="info" icon={false}>GPA {fix2(s.gpa)}</Badge>
                <Badge tone="success" icon={false}>CGPA {fix2(s.cgpa)}</Badge>
                <Badge tone="neutral" icon={false}>{s.creditHours} credits</Badge>
              </span>
              <ChevronDown aria-hidden />
            </button>
            <div id={pid} className={'gb-acc-panel' + (isOpen ? '' : ' is-collapsed')}>
              <DataTable columns={courseColumns} rows={s.courses} rowKey="courseCode" empty="No courses in this semester." />
              <p className="small muted num" style={{ margin: '12px 0 0' }}>
                Semester GPA <strong>{fix2(s.gpa)}</strong> over {s.creditHours} credit hours · running CGPA <strong>{fix2(s.cgpa)}</strong>
              </p>
            </div>
          </section>
        );
      })}

      {data?.scale?.length > 0 && (
        <Card title="Grading scale" className="section">
          <DataTable rowKey="grade" rows={data.scale} columns={[
            { key: 'minMarks', label: 'Minimum marks', render: r => <span className="num">{r.minMarks}%+</span> },
            { key: 'grade', label: 'Grade', render: r => <strong>{r.grade}</strong> },
            { key: 'gradePoints', label: 'Grade points', align: 'right', render: r => <span className="num">{fix2(r.gradePoints)}</span> },
          ]} />
        </Card>
      )}
    </div>
  );
}
