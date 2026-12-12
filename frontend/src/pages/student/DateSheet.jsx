import { CalendarDays, CalendarX, Clock, MapPin, Printer, Timer } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, fmtDate, fmtDateTime, useApi } from '../../ui';
import './groupB.css';

function groupByDay(entries) {
  const groups = [];
  const idx = {};
  entries.forEach(e => {
    const k = e.date || 'tba';
    if (idx[k] == null) { idx[k] = groups.length; groups.push({ key: k, date: e.date, items: [] }); }
    groups[idx[k]].items.push(e);
  });
  return groups;
}

export default function StudentDateSheet() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi('/exams/datesheet/my');
  const entries = data?.entries || [];
  const days = groupByDay(entries);
  const canPrint = data?.published && entries.length > 0;

  return (
    <div className="page">
      <div className="gb-screen">
        <PageHeader title="My date sheet" description="Midterm and final exam schedule for your registered courses."
          actions={canPrint ? <Button icon={Printer} onClick={() => window.print()}>Print date sheet</Button> : null} />

        {loading && !data && (
          <div className="gb-day" aria-label="Loading date sheet">
            <Skeleton h={22} w="40%" />
            {[0, 1, 2].map(i => <Card key={i} flat><Skeleton h={16} w="70%" /><Skeleton h={12} w="45%" style={{ marginTop: 8 }} /></Card>)}
          </div>
        )}
        {error && <ErrorState message={error} onRetry={reload} />}

        {data && data.feeBlocked && (
          <Alert type="error" title="Exam entry blocked: fee unpaid">
            You can see your schedule, but you won't be allowed into the exam hall until your fee is paid.
          </Alert>
        )}

        {data && !data.published && (
          <Card flat><EmptyState icon={CalendarX} title="Date sheet not published yet" text={data.message || 'The exam office hasn’t published the date sheet. You’ll get a notification when it’s out.'} /></Card>
        )}

        {data && data.published && entries.length === 0 && (
          <Card flat><EmptyState icon={CalendarDays} title="No exams scheduled" text="None of your registered courses have an exam on the date sheet yet." /></Card>
        )}

        {canPrint && days.map(day => (
          <section className="gb-day" key={day.key} aria-labelledby={`day-${day.key}`}>
            <div className="gb-day-head">
              <h2 id={`day-${day.key}`}>{day.date ? fmtDate(day.date) : 'Date to be announced'}</h2>
              <span className="small muted num">{day.items.length} exam{day.items.length === 1 ? '' : 's'}</span>
            </div>
            <ol className="gb-day-entries">
              {day.items.map(e => (
                <li key={e.id} className={'gb-entry' + (e.isRevised ? ' is-revised' : '')}>
                  <div className="gb-entry-time">{e.startTime || 'TBA'}</div>
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 8 }}>
                      <span className="gb-code">{e.courseCode}</span>
                      <span className="gb-course-title" style={{ fontWeight: 500 }}>{e.courseTitle}</span>
                      {e.isRevised && <Badge tone="warn">Revised</Badge>}
                    </div>
                    <div className="gb-meta" style={{ marginTop: 4 }}>
                      <span>{e.title} <span style={{ textTransform: 'capitalize' }}>({e.type})</span></span>
                      <span className="num"><Timer aria-hidden />{e.durationMinutes ? `${e.durationMinutes} min` : 'Duration TBA'}</span>
                      <span><MapPin aria-hidden />{e.room || 'Room TBA'}</span>
                      {e.isRevised && e.revisedAt && <span className="num"><Clock aria-hidden />Changed {fmtDateTime(e.revisedAt)}</span>}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      {canPrint && (
        <div className="gb-print">
          <h1>University Chaos portal: examination date sheet</h1>
          <p>
            {user?.name}{user?.rollNumber ? ` (${user.rollNumber})` : ''}{user?.program ? ` · ${user.program}` : ''}{user?.semester ? ` · Semester ${user.semester}` : ''}<br />
            Printed {new Date().toLocaleString()}
          </p>
          {data.feeBlocked && <p><strong>Exam entry blocked: fee unpaid</strong></p>}
          <table>
            <thead><tr><th>Date</th><th>Time</th><th>Course</th><th>Exam</th><th>Duration</th><th>Room</th><th>Note</th></tr></thead>
            <tbody>
              {entries.map(e => (
                <tr key={e.id}>
                  <td>{fmtDate(e.date)}</td>
                  <td>{e.startTime || 'TBA'}</td>
                  <td>{e.courseCode} {e.courseTitle}</td>
                  <td>{e.title} ({e.type})</td>
                  <td>{e.durationMinutes ? `${e.durationMinutes} min` : '–'}</td>
                  <td>{e.room || 'TBA'}</td>
                  <td>{e.isRevised ? `Revised${e.revisedAt ? ' ' + fmtDateTime(e.revisedAt) : ''}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
