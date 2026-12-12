import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CalendarClock, Clock, Gauge, Lock, Search, Wallet } from 'lucide-react';
import { apiFetch } from '../../api';
import {
  Alert, Badge, Button, EmptyState, ErrorState, Field, Input, PageHeader, Pagination, SeatMeter, Skeleton, SkeletonRows, Tabs, fmtDateTime, useApi,
} from '../../ui';
import './groupB.css';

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
// Alert tone per error code (presentation only)
const CODE_TYPES = {
  WINDOW_CLOSED: 'error', SLOT_NOT_STARTED: 'info', FEE_UNPAID: 'error', ALREADY_REGISTERED: 'info', ALREADY_WAITLISTED: 'info',
  CREDIT_LIMIT: 'warn', COURSE_FULL: 'warn', WRONG_SEMESTER: 'error', RATE_LIMIT: 'warn',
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

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'seats', label: 'Has seats' },
  { value: 'mine', label: 'My courses' },
];

export default function StudentRegistration() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('all');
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
      setFeedback({ type: CODE_TYPES[code] || 'error', title: CODE_TITLES[code] || 'Registration failed', text, code, courseId: course.id, course, canWaitlist: !!e.data?.canWaitlist });
    } finally {
      setPending(null);
      list.reload({ silent: true });
      my.reload({ silent: true });
    }
  };

  const used = info?.totalCredits ?? 0;
  const max = info?.maxCredits ?? 18;
  const pct = Math.min(100, (used / max) * 100);

  // waitlist positions from my registrations
  const positionByCourse = useMemo(() => {
    const m = {};
    (info?.registrations || []).forEach(r => { if (r.status === 'waitlisted' && r.course?.id) m[String(r.course.id)] = r.position; });
    return m;
  }, [info]);

  const courses = list.data?.courses || [];
  const shown = courses.filter(c => filter === 'all' ? true : filter === 'seats' ? c.seatsLeft > 0 : !!c.myStatus);

  // Why a course action is disabled, shown next to its button.
  const reasonFor = (c) => {
    if (!info) return null;
    if (!windowOpen) return { icon: Lock, text: 'Registration window closed' };
    if (!feePaid) return { icon: Wallet, text: 'Fee unpaid', link: true };
    if (slotLocked) return { icon: Clock, text: `Your slot opens in ${fmtMs(slotStartMs)}` };
    if (used + (c.creditHours || 0) > max) return { icon: Gauge, text: `Would exceed ${max} credits` };
    return null;
  };

  const feedbackAction = () => {
    if (!feedback) return null;
    const { code, course } = feedback;
    if (code === 'COURSE_FULL' && feedback.canWaitlist && course)
      return <Button variant="secondary" size="sm" loading={pending === course.id} disabled={!!pending} onClick={() => register(course, true)}>Join waitlist for {course.code}</Button>;
    if (code === 'FEE_UNPAID') return <Link to="/student/fees" className="btn btn-secondary btn-sm">Pay fee</Link>;
    if (code === 'ALREADY_REGISTERED' || code === 'ALREADY_WAITLISTED' || code === 'CREDIT_LIMIT')
      return <Link to="/student/courses" className="btn btn-secondary btn-sm">{code === 'CREDIT_LIMIT' ? 'Review my courses' : 'Open my courses'}</Link>;
    return null;
  };

  return (
    <div className="page">
      <PageHeader title="Course registration" description="Search courses for your semester and register during your assigned slot. Seats are given first come, first served." />

      {my.error && <ErrorState message={my.error} onRetry={my.reload} />}

      {blockedReason && (
        <Alert type={slotLocked ? 'info' : 'error'} title="Registration unavailable"
          action={!feePaid && windowOpen ? <Link to="/student/fees" className="btn btn-secondary btn-sm">Pay fee</Link> : null}>
          {blockedReason}
          {slotLocked && <> Buttons unlock automatically in <span className="num">{fmtMs(slotStartMs)}</span>.</>}
        </Alert>
      )}

      {feedback && (
        <Alert type={feedback.type} title={feedback.title} onClose={() => setFeedback(null)} action={feedbackAction()}>
          {feedback.text}
        </Alert>
      )}

      <div className="gb-toolbar">
        <Field label="Search courses">
          {(id) => (
            <Input id={id} type="search" placeholder="Course code or title" value={search} onChange={e => setSearch(e.target.value)} />
          )}
        </Field>
        <Tabs label="Filter courses" tabs={FILTERS} value={filter} onChange={setFilter} />
      </div>

      {list.loading && !list.data && (
        <ul className="gb-list" aria-label="Loading courses">
          {[0, 1, 2, 3].map(i => <li key={i} className="gb-course"><Skeleton h={18} w="60%" /><Skeleton h={12} w="40%" /></li>)}
        </ul>
      )}
      {list.error && <ErrorState message={list.error} onRetry={list.reload} />}
      {list.data && courses.length === 0 && (
        <EmptyState icon={query ? Search : BookOpen} title={query ? `No courses match "${query}"` : 'No courses offered for your semester'}
          text={query ? 'Try a course code like CS101, or clear the search.' : 'Check back when the department publishes the course list.'}
          action={query ? <Button variant="secondary" size="sm" onClick={() => setSearch('')}>Clear search</Button> : null} />
      )}
      {list.data && courses.length > 0 && shown.length === 0 && (
        <EmptyState title={filter === 'mine' ? 'None of your courses are on this page' : 'No course on this page has seats left'}
          text="Filters apply to the current page of results."
          action={<Button variant="secondary" size="sm" onClick={() => setFilter('all')}>Show all</Button>} />
      )}

      {shown.length > 0 && (
        <ul className="gb-list">
          {shown.map(c => {
            const full = c.seatsLeft <= 0;
            const busy = pending === c.id;
            const reason = reasonFor(c);
            const disabled = !!pending || !!blockedReason || !!reason;
            const position = positionByCourse[String(c.id)];
            const R = reason?.icon;
            return (
              <li key={c.id} className={'gb-course' + (c.myStatus ? ' is-mine' : '')}>
                <div className="gb-course-main">
                  <div className="row" style={{ gap: 8 }}>
                    <span className="gb-code">{c.code}</span>
                    {c.myStatus === 'registered' ? <Badge tone="success">Registered</Badge>
                      : c.myStatus === 'waitlisted' ? <Badge tone="warn">Waitlisted</Badge>
                      : full ? <Badge tone="danger">Full</Badge>
                      : <Badge tone="neutral" icon={false}>Open</Badge>}
                  </div>
                  <div className="gb-course-title">{c.title}</div>
                  <div className="gb-meta"><span className="num">{c.creditHours} credit hour{c.creditHours === 1 ? '' : 's'}</span></div>
                </div>
                <SeatMeter total={c.totalSeats} enrolled={c.enrolledCount} waitlistPosition={c.myStatus === 'waitlisted' ? position : null} compact />
                <div className="gb-course-action">
                  {c.myStatus ? (
                    <>
                      <Link to="/student/courses" className="btn btn-secondary btn-sm">Manage</Link>
                      <span className="gb-reason">{c.myStatus === 'registered' ? 'Already registered' : 'Already on the waitlist'}</span>
                    </>
                  ) : (
                    <>
                      {(full || waitlistOffer === c.id) ? (
                        <Button variant="warn" size="sm" loading={busy} disabled={disabled} disabledReason={reason?.text || blockedReason} onClick={() => register(c, true)}>
                          {busy ? 'Joining…' : 'Join waitlist'}
                        </Button>
                      ) : (
                        <Button variant="primary" size="sm" loading={busy} disabled={disabled} disabledReason={reason?.text || blockedReason} onClick={() => register(c)}>
                          {busy ? 'Registering…' : 'Register'}
                        </Button>
                      )}
                      {reason && (
                        <span className="gb-reason">
                          <R aria-hidden /><span className="num">{reason.text}</span>
                          {reason.link && <Link to="/student/fees">Pay fee</Link>}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {list.data && (
        <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} disabled={list.loading} onPage={setPage} />
      )}

      <aside className="gb-tray" aria-label="Your registration summary">
        {my.loading && !info ? <SkeletonRows rows={2} /> : (
          <>
            <div className="gb-tray-credits">
              <div className="gb-tray-top">
                <span className="muted">Credits used</span>
                <strong className="num">{used} / {max}</strong>
              </div>
              <div className={'progress' + (used >= max ? ' gb-progress-full' : used >= max - 2 ? ' gb-progress-warn' : '')}
                role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={used} aria-label={`${used} of ${max} credit hours used`}>
                <div style={{ width: `${pct}%` }} />
              </div>
            </div>
            {info && (
              <div className="gb-tray-status">
                {windowOpen ? <Badge tone="success">Window open</Badge> : <Badge tone="danger">Window closed</Badge>}
                {feePaid ? <Badge tone="success">Fee paid</Badge> : <Badge tone="danger">Fee unpaid</Badge>}
                <span className="row num" style={{ gap: 6 }}>
                  <CalendarClock size={16} aria-hidden />
                  {!info.slot ? 'Slot not assigned'
                    : slotLocked ? <>Slot opens in <strong>{fmtMs(slotStartMs)}</strong></>
                    : <>Slot active until {fmtDateTime(info.slot.slotEnd)}</>}
                </span>
                {info.window && <span className="small hide-mobile num">Window {fmtDateTime(info.window.startTime)} – {fmtDateTime(info.window.endTime)}</span>}
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
