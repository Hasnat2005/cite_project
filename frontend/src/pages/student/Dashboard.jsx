import { CampusCard } from '../../ui';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarClock, ClipboardList, GraduationCap, Hourglass, ReceiptText, Timer, Wallet, XCircle } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { Badge, Card, EmptyState, ErrorState, Skeleton, fmtDate, fmtDateTime, useApi } from '../../ui';
import '../groupA.css';

const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;
const fix2 = (v) => (v == null || isNaN(Number(v)) ? '–' : Number(v).toFixed(2));

function useCountdown(target) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!target) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [target]);
  if (!target) return null;
  return new Date(target).getTime() - now;
}

function fmtMs(ms) {
  if (ms == null || ms <= 0) return '0s';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return [d && `${d}d`, (d || h) && `${h}h`, `${m}m`, `${sec}s`].filter(Boolean).join(' ');
}

const CHALLAN_BADGE = {
  paid: <Badge tone="success">Paid</Badge>,
  generated: <Badge tone="warn">Unpaid</Badge>,
  rejected: <Badge tone="danger">Rejected</Badge>,
};

function CardSkeleton() {
  return <div aria-hidden style={{ display: 'grid', gap: 10 }}><Skeleton h={14} w="40%" /><Skeleton h={32} w="60%" /><Skeleton h={12} w="80%" /></div>;
}

function Hero({ tone = 'primary', icon: Icon, kicker, title, children, to, cta }) {
  return (
    <section className={`ga-hero ${tone === 'primary' ? 'ga-hero-primary' : `ga-tone-${tone}`}`} aria-label="Your next step">
      <div className="ga-hero-icon"><Icon aria-hidden /></div>
      <div className="ga-hero-text">
        <div className="ga-hero-kicker">{kicker}</div>
        <h2>{title}</h2>
        {children}
      </div>
      {to && <Link to={to} className="btn btn-primary">{cta}<ArrowRight aria-hidden /></Link>}
    </section>
  );
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const fee = useApi('/fees/my-challan');
  const reg = useApi('/registrations/my');
  const exams = useApi('/exams/available');
  const sheet = useApi('/exams/datesheet/my');
  const cgpa = useApi('/results/cgpa');

  const challan = fee.data?.challan || null;
  const r = reg.data;
  const slotMs = useCountdown(r?.slot && !r.slot.started ? r.slot.slotStart : null);
  const slotWaiting = !!(r?.slot && !r.slot.started && slotMs != null && slotMs > 0);

  // refresh registration state once the slot countdown hits zero
  const reloadReg = reg.reload;
  const slotDue = r?.slot && !r.slot.started && slotMs != null && slotMs <= 0;
  useEffect(() => { if (slotDue) reloadReg({ silent: true }); }, [slotDue, reloadReg]);

  const maxCredits = r?.maxCredits ?? 18;
  const credits = r?.totalCredits ?? 0;
  const registered = (r?.registrations || []).filter(x => x.status === 'registered').length;
  const waitlisted = (r?.registrations || []).filter(x => x.status === 'waitlisted').length;
  const openExam = (exams.data?.exams || []).find(e => e.state === 'open' && e.attemptStatus !== 'submitted' && e.attemptStatus !== 'auto-submitted');

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const upcoming = (sheet.data?.published ? sheet.data.entries || [] : [])
    .filter(e => !e.date || new Date(/^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date + 'T00:00:00' : e.date) >= today)
    .slice(0, 4);

  const firstName = (user?.name || '').split(' ')[0];

  // ---- the one next action ----
  let hero;
  const heroLoading = (fee.loading && !fee.data) || (reg.loading && !reg.data) || (exams.loading && !exams.data);
  if (heroLoading) {
    hero = <section className="ga-hero" aria-label="Loading your next step"><Skeleton h={52} w={52} /><div className="ga-hero-text"><CardSkeleton /></div></section>;
  } else if (fee.error && !fee.data) {
    hero = <ErrorState message={`We couldn't work out your next step: ${fee.error}`} onRetry={() => { fee.reload(); reg.reload(); exams.reload(); }} />;
  } else if (challan && challan.status === 'generated') {
    hero = (
      <Hero tone="warning" icon={Wallet} kicker="Next step" title={`Pay your fee of ${money(challan.amount)}`} to="/student/fees" cta="Pay fee">
        <p>Due {challan.dueDate ? fmtDate(challan.dueDate) : 'soon'}. Registration and exams stay locked until it is paid.</p>
      </Hero>
    );
  } else if (challan && challan.status === 'rejected') {
    hero = (
      <Hero tone="danger" icon={XCircle} kicker="Needs attention" title="Your challan was rejected" to="/student/fees" cta="View challan">
        <p>Contact the accounts office to get a new challan issued.</p>
      </Hero>
    );
  } else if (slotWaiting) {
    hero = (
      <Hero icon={Hourglass} kicker="Next step" title="Wait for your registration slot" to="/student/registration" cta="See courses">
        <p>Opens in <span className="ga-count">{fmtMs(slotMs)}</span> · {fmtDateTime(r.slot.slotStart)}</p>
      </Hero>
    );
  } else if (r?.windowOpen && r?.slot && credits < maxCredits) {
    hero = (
      <Hero tone="success" icon={ClipboardList} kicker="Next step" title="Register your courses now" to="/student/registration" cta="Register courses">
        <p>Your slot is open. You have <span className="num">{credits}</span> of <span className="num">{maxCredits}</span> credits.</p>
      </Hero>
    );
  } else if (openExam) {
    hero = (
      <Hero icon={Timer} kicker="Next step" title={`Take ${openExam.courseCode}: ${openExam.title}`} to="/student/exam" cta={openExam.attemptStatus === 'in_progress' ? 'Resume exam' : 'Take exam'}>
        <p><span className="num">{openExam.durationMinutes}</span> minutes · closes {fmtDateTime(openExam.closesAt)}</p>
      </Hero>
    );
  } else {
    hero = (
      <Hero icon={GraduationCap} kicker="You're up to date" title="View your results" to="/student/results" cta="View results">
        <p>Nothing needs your action right now.</p>
      </Hero>
    );
  }

  return (
    <div className="page">
      <div className="ga-banner ga-photo">
        <h1>{firstName ? `Welcome back, ${firstName}` : 'Welcome back'}</h1>
        <p>{[user?.rollNumber, user?.program, user?.semester != null && `Semester ${user.semester}`].filter(Boolean).join(' · ')}</p>
      </div>

      {hero}

      <div className="ga-grid">
        <Card title="Fee challan" actions={challan && CHALLAN_BADGE[challan.status]}>
          {fee.loading && !fee.data ? <CardSkeleton />
            : fee.error ? <ErrorState message={fee.error} onRetry={fee.reload} />
            : !challan ? <EmptyState icon={ReceiptText} title="No challan yet" text="It appears here once the accounts office issues it." />
            : (<>
              <div className="ga-big">{money(challan.amount)}</div>
              <div className="ga-sub"><span className="mono">{challan.challanNumber}</span> · due {challan.dueDate ? fmtDate(challan.dueDate) : '–'}</div>
              {challan.feeDefaulter && challan.status !== 'paid' && <div className="ga-sub" style={{ color: 'var(--danger)', fontWeight: 600 }}>Marked as fee defaulter until paid.</div>}
            </>)}
          <div className="ga-card-foot"><Link to="/student/fees" className="btn btn-secondary btn-sm">Open fee page</Link></div>
        </Card>

        <Card title="Registration slot" actions={r && (r.windowOpen ? <Badge tone="success">Window open</Badge> : <Badge tone="neutral">Window closed</Badge>)}>
          {reg.loading && !r ? <CardSkeleton />
            : reg.error ? <ErrorState message={reg.error} onRetry={reg.reload} />
            : !r?.slot ? <EmptyState icon={CalendarClock} title="No slot assigned yet" text={r?.window ? `Window: ${fmtDateTime(r.window.startTime)} – ${fmtDateTime(r.window.endTime)}` : 'Slots are assigned when the registration window is set.'} />
            : slotWaiting ? (<>
              <div className="ga-big">{fmtMs(slotMs)}</div>
              <div className="ga-sub">until your slot opens · {fmtDateTime(r.slot.slotStart)}</div>
            </>) : (<>
              <div className="ga-big">Open</div>
              <div className="ga-sub">Started {fmtDateTime(r.slot.slotStart)}{r.slot.slotEnd ? ` · ends ${fmtDateTime(r.slot.slotEnd)}` : ''}</div>
            </>)}
          <div className="ga-card-foot"><Link to="/student/registration" className="btn btn-secondary btn-sm">Open registration</Link></div>
        </Card>

        <Card title="Credits">
          {reg.loading && !r ? <CardSkeleton />
            : reg.error ? <ErrorState message={reg.error} onRetry={reg.reload} />
            : (<>
              <div className="ga-big">{credits} <small>of {maxCredits}</small></div>
              <div className={`progress ga-progress${credits >= maxCredits ? ' ga-full-bar' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={maxCredits} aria-valuenow={credits} aria-label="Credits registered">
                <span style={{ width: `${Math.min(100, (credits / (maxCredits || 1)) * 100)}%` }} />
              </div>
              <div className="ga-sub"><span className="num">{registered}</span> registered · <span className="num">{waitlisted}</span> waitlisted</div>
            </>)}
          <div className="ga-card-foot"><Link to="/student/courses" className="btn btn-secondary btn-sm">My courses</Link></div>
        </Card>

        <Card title="Upcoming exams">
          {sheet.loading && !sheet.data ? <CardSkeleton />
            : sheet.error ? <ErrorState message={sheet.error} onRetry={sheet.reload} />
            : sheet.data?.feeBlocked ? <EmptyState icon={Wallet} title="Locked until fee is paid" text="Pay your fee to see your date sheet." />
            : !sheet.data?.published ? <EmptyState icon={CalendarClock} title="Date sheet not published" text={sheet.data?.message || 'It appears here once the exams office publishes it.'} />
            : upcoming.length === 0 ? <EmptyState icon={BookOpen} title="No upcoming exams" />
            : (
              <ul className="ga-list">
                {upcoming.map(e => (
                  <li key={e.id}>
                    <span className="ga-li-main"><strong>{e.courseCode}</strong> {e.title}</span>
                    <span className="ga-li-side">{fmtDate(e.date)}{e.startTime ? `, ${e.startTime}` : ''}</span>
                  </li>
                ))}
              </ul>
            )}
          <div className="ga-card-foot"><Link to="/student/datesheet" className="btn btn-secondary btn-sm">Full date sheet</Link></div>
        </Card>

        <Card title="CGPA">
          {cgpa.loading && !cgpa.data ? <CardSkeleton />
            : cgpa.error ? <ErrorState message={cgpa.error} onRetry={cgpa.reload} />
            : !cgpa.data?.semesters?.length ? <EmptyState icon={GraduationCap} title="No results yet" text="Your CGPA appears once results are published." />
            : (<>
              <div className="ga-big">{fix2(cgpa.data.cgpa)}</div>
              <div className="ga-sub"><span className="num">{cgpa.data.totalCreditHours ?? 0}</span> credit hours · <span className="num">{cgpa.data.semesters.length}</span> semester{cgpa.data.semesters.length === 1 ? '' : 's'}</div>
            </>)}
          <div className="ga-card-foot"><Link to="/student/results" className="btn btn-secondary btn-sm">View results</Link></div>
        </Card>
      </div>
      <CampusCard />
    </div>
  );
}
