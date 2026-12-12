import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api';
import { Alert, Badge, Empty, ErrorBox, Loading, fmtDateTime, useApi } from '../../components/ui';

const CODE_TITLES = {
  WINDOW_CLOSED: 'Registration window closed',
  SLOT_NOT_STARTED: 'Your slot has not started',
  FEE_UNPAID: 'Fee not paid',
  ALREADY_REGISTERED: 'Already registered',
  ALREADY_WAITLISTED: 'Already on waitlist',
  CREDIT_LIMIT: 'Credit hour limit reached',
  COURSE_FULL: 'Course is full',
  WRONG_SEMESTER: 'Not offered for your semester',
  RATE_LIMIT: 'Too many requests',
};

function useCountdown(target) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!target) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [target]);
  if (!target) return null;
  const ms = new Date(target).getTime() - now;
  return ms;
}

function fmtMs(ms) {
  if (ms == null || ms <= 0) return '0s';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return [d && `${d}d`, (d || h) && `${h}h`, `${m}m`, `${sec}s`].filter(Boolean).join(' ');
}

export default function StudentRegistration() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const my = useApi('/registrations/my');
  const list = useApi(`/courses?search=${encodeURIComponent(query)}&page=${page}&limit=10`);
  const [pending, setPending] = useState(null); // courseId being submitted
  const [feedback, setFeedback] = useState(null); // {type, title, text}
  const [waitlistOffer, setWaitlistOffer] = useState(null); // courseId that can be waitlisted

  // debounce search
  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const info = my.data;
  const slotStartMs = useCountdown(info?.slot && !info.slot.started ? info.slot.slotStart : null);
  const slotLocked = !!(info?.slot && !info.slot.started && (slotStartMs == null || slotStartMs > 0));

  // When slot countdown reaches zero, refresh status from server
  useEffect(() => {
    if (info?.slot && !info.slot.started && slotStartMs != null && slotStartMs <= 0) my.reload({ silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotStartMs != null && slotStartMs <= 0]);

  const windowOpen = info ? !!info.windowOpen : false;
  const feePaid = info ? !!info.feePaid : false;
  const blockedReason = !info ? null
    : !windowOpen ? 'Registration window is closed.'
    : !feePaid ? 'Pay your fee to register courses.'
    : slotLocked ? 'Your registration slot has not started yet.'
    : null;

  const register = async (course, waitlist = false) => {
    if (pending) return;
    setPending(course.id); setFeedback(null);
    try {
      const body = waitlist ? { courseId: course.id, waitlist: true } : { courseId: course.id };
      const d = await apiFetch('/registrations', { method: 'POST', body: JSON.stringify(body) });
      const status = d.registration?.status || (waitlist ? 'waitlisted' : 'registered');
      // optimistic update
      list.setData(prev => prev && ({
        ...prev,
        courses: prev.courses.map(c => c.id !== course.id ? c : {
          ...c,
          myStatus: status,
          registrationId: d.registration?.id,
          ...(status === 'registered' ? { seatsLeft: Math.max(0, c.seatsLeft - 1), enrolledCount: c.enrolledCount + 1 } : {}),
        }),
      }));
      setWaitlistOffer(null);
      setFeedback({
        type: 'success',
        title: status === 'waitlisted' ? 'Added to waitlist' : 'Registered',
        text: (d.message || `${course.code} done.`) + (d.position ? ` Your waitlist position: ${d.position}.` : ''),
      });
    } catch (e) {
      const code = e.status === 429 ? 'RATE_LIMIT' : e.data?.code;
      if (code === 'COURSE_FULL' && e.data?.canWaitlist) setWaitlistOffer(course.id);
      let text = e.message;
      if (code === 'SLOT_NOT_STARTED' && e.data?.slot?.slotStart) text += ` Your slot starts ${fmtDateTime(e.data.slot.slotStart)}.`;
      setFeedback({ type: code === 'COURSE_FULL' || code === 'RATE_LIMIT' ? 'warn' : 'error', title: CODE_TITLES[code] || 'Registration failed', text, code, courseId: course.id });
    } finally {
      setPending(null);
      list.reload({ silent: true });
      my.reload({ silent: true });
    }
  };

  const used = info?.totalCredits ?? 0;
  const max = info?.maxCredits ?? 18;

  return (
    <div className="page">
      <h2>Course Registration</h2>
      <p className="muted">Search courses and register during your assigned slot.</p>

      {my.loading && !info && <Loading text="Loading registration status..." />}
      {my.error && <ErrorBox message={my.error} onRetry={my.reload} />}

      {info && (
        <div className="stats">
          <div className={'stat ' + (windowOpen ? 'ok' : 'bad')}>
            <div className="stat-label">Registration window</div>
            <div className="stat-value">{windowOpen ? 'Open' : 'Closed'}</div>
            {info.window && <div className="muted" style={{ fontSize: 12, margin: 0 }}>{fmtDateTime(info.window.startTime)} – {fmtDateTime(info.window.endTime)}</div>}
          </div>
          <div className={'stat ' + (!info.slot ? 'warn' : info.slot.started && !slotLocked ? 'ok' : 'warn')}>
            <div className="stat-label">Your slot</div>
            <div className="stat-value" style={{ fontSize: 16 }}>
              {info.slot ? `${fmtDateTime(info.slot.slotStart)}` : 'Not assigned'}
            </div>
            {info.slot && <div className="muted" style={{ fontSize: 12, margin: 0 }}>
              {slotLocked ? `Starts in ${fmtMs(slotStartMs)}` : `Active until ${fmtDateTime(info.slot.slotEnd)}`}
            </div>}
          </div>
          <div className={'stat ' + (feePaid ? 'ok' : 'bad')}>
            <div className="stat-label">Fee status</div>
            <div className="stat-value">{feePaid ? 'Paid' : 'Unpaid'}</div>
            {!feePaid && <Link to="/student/fees" style={{ fontSize: 13 }}>Pay fee</Link>}
          </div>
          <div className={'stat ' + (used >= max ? 'bad' : 'ok')}>
            <div className="stat-label">Credits used</div>
            <div className="stat-value">{used} / {max}</div>
            <div className={'progress' + (used >= max ? ' full' : '')}><div style={{ width: `${Math.min(100, (used / max) * 100)}%` }} /></div>
          </div>
        </div>
      )}

      {blockedReason && <Alert type={slotLocked ? 'info' : 'error'}><strong>Registration unavailable:</strong> {blockedReason}
        {slotLocked && ` Buttons unlock automatically in ${fmtMs(slotStartMs)}.`}</Alert>}

      {feedback && (
        <Alert type={feedback.type} onClose={() => setFeedback(null)}>
          <strong>{feedback.title}:</strong> {feedback.text}
        </Alert>
      )}

      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          <input
            className="search-input"
            type="search"
            placeholder="Search by course code or title..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            aria-label="Search courses"
          />
        </div>

        {list.loading && !list.data && <Loading text="Loading courses..." />}
        {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
        {list.data && list.data.courses.length === 0 && <Empty text={query ? `No courses match "${query}".` : 'No courses offered for your semester.'} />}

        {list.data && list.data.courses.length > 0 && (
          <div className="table-wrap">
            <table className="table table-cards">
              <thead>
                <tr><th>Code</th><th>Title</th><th>Credits</th><th>Seats</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {list.data.courses.map(c => {
                  const full = c.seatsLeft <= 0;
                  const busy = pending === c.id;
                  const disabled = !!pending || !!blockedReason;
                  return (
                    <tr key={c.id}>
                      <td data-label="Code"><strong>{c.code}</strong></td>
                      <td data-label="Title">{c.title}</td>
                      <td data-label="Credits">{c.creditHours}</td>
                      <td data-label="Seats">
                        {full ? <Badge tone="danger">Full</Badge> : <span>{c.seatsLeft} left</span>}
                        <span className="muted" style={{ fontSize: 12 }}> ({c.enrolledCount}/{c.totalSeats})</span>
                      </td>
                      <td data-label="Status">
                        {c.myStatus === 'registered' ? <Badge tone="success">Registered</Badge>
                          : c.myStatus === 'waitlisted' ? <Badge tone="warn">Waitlisted</Badge>
                          : <span className="muted">-</span>}
                      </td>
                      <td data-label="Action">
                        {c.myStatus ? (
                          <Link to="/student/courses" className="btn btn-secondary btn-sm">Manage</Link>
                        ) : (full || waitlistOffer === c.id) ? (
                          <button className="btn btn-warn btn-sm" disabled={disabled} onClick={() => register(c, true)}>
                            {busy ? 'Joining...' : 'Join waitlist'}
                          </button>
                        ) : (
                          <button className="btn btn-primary btn-sm" disabled={disabled} onClick={() => register(c)}>
                            {busy ? 'Registering...' : 'Register'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {list.data && list.data.pages > 1 && (
          <div className="pagination-row">
            <span className="muted" style={{ margin: 0 }}>Page {list.data.page} of {list.data.pages} ({list.data.total} courses)</span>
            <div className="row">
              <button className="btn btn-secondary btn-sm" disabled={page <= 1 || list.loading} onClick={() => setPage(p => p - 1)}>Previous</button>
              <button className="btn btn-secondary btn-sm" disabled={page >= list.data.pages || list.loading} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
