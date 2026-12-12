import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Hourglass, ListOrdered, Lock } from 'lucide-react';
import { apiFetch } from '../../api';
import { Alert, Badge, Button, Card, Dialog, EmptyState, ErrorState, PageHeader, SkeletonRows, StatCard, fmtDateTime, useApi } from '../../ui';
import './groupB.css';

export default function MyCourses() {
  const { data, error, loading, reload } = useApi('/registrations/my');
  const [confirmId, setConfirmId] = useState(null);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const drop = async (reg) => {
    if (pending) return;
    setPending(true); setFeedback(null);
    try {
      const d = await apiFetch(`/registrations/${reg.id}`, { method: 'DELETE' });
      setFeedback({ type: 'success', text: d.message || `${reg.course.code} dropped.` });
      setConfirmId(null);
    } catch (e) {
      setFeedback({ type: 'error', text: e.status === 429 ? 'Too many requests. Please wait a moment and try again.' : e.message });
    } finally {
      setPending(false);
      reload({ silent: true });
    }
  };

  const regs = data?.registrations || [];
  const registered = regs.filter(r => r.status === 'registered');
  const waitlisted = regs.filter(r => r.status === 'waitlisted');
  const canDrop = !!data?.windowOpen;
  const confirming = regs.find(r => r.id === confirmId) || null;
  const confirmingWait = confirming?.status === 'waitlisted';

  const renderList = (rows, isWait) => (
    <ul className="gb-list">
      {rows.map(r => (
        <li key={r.id} className="gb-reg">
          <div className="gb-reg-main">
            <div className="row" style={{ gap: 8 }}>
              <span className="gb-code">{r.course?.code}</span>
              {isWait ? <Badge tone="warn">Waitlisted</Badge> : <Badge tone="success">Registered</Badge>}
            </div>
            <div className="gb-course-title">{r.course?.title}</div>
            <div className="gb-meta">
              <span className="num">{r.course?.creditHours} credit hour{r.course?.creditHours === 1 ? '' : 's'}</span>
              <span className="num">Since {fmtDateTime(r.createdAt)}</span>
            </div>
          </div>
          {isWait && (
            <div className="gb-reg-side" style={{ justifyItems: 'start', textAlign: 'left' }}>
              <span className="small muted">Waitlist position</span>
              <span className="gb-position">#{r.position ?? '–'}</span>
            </div>
          )}
          <div className="gb-reg-side">
            <Button variant="secondary" size="sm" disabled={pending || !canDrop} disabledReason="Registration window closed" onClick={() => setConfirmId(r.id)}>
              {isWait ? 'Leave waitlist' : 'Drop'}
            </Button>
            {!canDrop && <span className="gb-reason"><Lock aria-hidden />Window closed</span>}
          </div>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="page">
      <PageHeader title="My courses" description="Your registered and waitlisted courses for this semester."
        actions={<Link to="/student/registration" className="btn btn-secondary">Find more courses</Link>} />

      {loading && !data && <Card><SkeletonRows rows={5} /></Card>}
      {error && <ErrorState message={error} onRetry={reload} />}
      {feedback && <Alert type={feedback.type} title={feedback.type === 'success' ? 'Done' : 'Couldn’t drop the course'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      {data && (
        <>
          <div className="stats">
            <StatCard icon={BookOpen} label="Registered" value={registered.length} />
            <StatCard icon={Hourglass} label="Waitlisted" value={waitlisted.length} />
            <StatCard icon={ListOrdered} label="Credits used" value={`${data.totalCredits} / ${data.maxCredits}`}
              tone={data.totalCredits >= data.maxCredits ? 'danger' : undefined}
              hint={data.totalCredits >= data.maxCredits ? 'At the credit limit' : `${data.maxCredits - data.totalCredits} credit hours available`} />
          </div>
          {!canDrop && <Alert type="info" title="Drops are closed">The registration window is closed, so courses can't be dropped right now.</Alert>}

          <section className="section">
            <div className="gb-section-title"><h2>Registered courses</h2></div>
            {registered.length === 0
              ? <Card flat><EmptyState icon={BookOpen} title="You haven't registered any course yet" text="Open registration to pick courses for this semester."
                  action={<Link to="/student/registration" className="btn btn-primary btn-sm">Register courses</Link>} /></Card>
              : renderList(registered, false)}
          </section>

          <section className="section">
            <div className="gb-section-title"><h2>Waitlist</h2></div>
            {waitlisted.length === 0
              ? <Card flat><EmptyState icon={Hourglass} title="You're not on any waitlist" text="When a course is full, you can join its waitlist from registration." /></Card>
              : renderList(waitlisted, true)}
          </section>
        </>
      )}

      <Dialog open={!!confirming} onClose={() => !pending && setConfirmId(null)}
        title={confirmingWait ? `Leave the waitlist for ${confirming?.course?.code}?` : `Drop ${confirming?.course?.code}?`}
        actions={<>
          <Button variant="secondary" disabled={pending} onClick={() => setConfirmId(null)}>Keep course</Button>
          <Button variant="danger" loading={pending} onClick={() => confirming && drop(confirming)}>
            {confirmingWait ? 'Leave waitlist' : 'Drop course'}
          </Button>
        </>}>
        {confirming && (confirmingWait ? (
          <p>You'll lose position <strong className="num">#{confirming.position ?? '–'}</strong> on the waitlist for <strong>{confirming.course?.code} {confirming.course?.title}</strong>. If you join again later, you go to the end of the line.</p>
        ) : (
          <p>You'll be removed from <strong>{confirming.course?.code} {confirming.course?.title}</strong> (<span className="num">{confirming.course?.creditHours}</span> credit hours). Your seat goes to the next student on the waitlist, so you may not get it back.</p>
        ))}
      </Dialog>
    </div>
  );
}
