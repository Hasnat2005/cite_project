import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ClipboardList, Clock, Loader2, Lock, Send, Wallet } from 'lucide-react';
import { apiFetch } from '../../api';
import { Alert, Badge, Button, DataTable, Dialog, EmptyState, ErrorState, Loading, PageHeader, SkeletonRows, Card, fmtDateTime, useApi } from '../../ui';
import './groupB.css';

function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = n => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

const STATE_TONE = { upcoming: 'info', open: 'success', closed: 'neutral' };
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function ExamRunner({ examId, attempt, onDone }) {
  const offsetRef = useRef(new Date(attempt.serverNow).getTime() - Date.now());
  const deadline = new Date(attempt.deadline).getTime();
  const [answers, setAnswers] = useState(() => {
    const a = Array.isArray(attempt.answers) ? [...attempt.answers] : [];
    while (a.length < attempt.questions.length) a.push(null);
    return a;
  });
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const [saveState, setSaveState] = useState({}); // index -> saving|saved|error
  const seqRef = useRef({});
  const [remaining, setRemaining] = useState(deadline - (Date.now() + offsetRef.current));
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittedRef = useRef(false);

  // Focus layout: hide app navigation while the exam is running.
  useEffect(() => {
    document.body.classList.add('gb-exam-focus');
    return () => document.body.classList.remove('gb-exam-focus');
  }, []);

  const submit = useCallback(async (auto) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true); setError('');
    try {
      const body = { answers: answersRef.current };
      if (auto) body.auto = true;
      const d = await apiFetch(`/exams/${examId}/submit`, { method: 'POST', body: JSON.stringify(body) });
      onDone({ type: 'success', auto, ...d });
    } catch (e) {
      const code = e.data?.code;
      if (code === 'LATE_SUBMISSION' || code === 'TIME_UP' || code === 'ALREADY_SUBMITTED') {
        onDone({ type: 'warn', message: e.message });
      } else {
        submittedRef.current = false; // allow retry on network/server error
        setError(e.message);
        setSubmitting(false);
      }
    }
  }, [examId, onDone]);

  useEffect(() => {
    const t = setInterval(() => {
      const r = deadline - (Date.now() + offsetRef.current);
      setRemaining(r);
      if (r <= 0) { clearInterval(t); submit(true); }
    }, 250);
    return () => clearInterval(t);
  }, [deadline, submit]);

  const choose = async (index, option) => {
    if (remaining <= 0 || submitting) return;
    setAnswers(prev => { const n = [...prev]; n[index] = option; return n; });
    const seq = (seqRef.current[index] || 0) + 1;
    seqRef.current[index] = seq;
    setSaveState(s => ({ ...s, [index]: 'saving' }));
    try {
      await apiFetch(`/exams/${examId}/answer`, { method: 'PATCH', body: JSON.stringify({ index, answer: option }) });
      if (seqRef.current[index] === seq) setSaveState(s => ({ ...s, [index]: 'saved' }));
    } catch (e) {
      if (e.data?.code === 'TIME_UP') { submit(true); return; }
      if (seqRef.current[index] === seq) setSaveState(s => ({ ...s, [index]: 'error' }));
      setError(`Answer for question ${index + 1} was not saved: ${e.message}. Click the option again to retry.`);
    }
  };

  const isAnswered = (i) => answers[i] !== null && answers[i] !== undefined;
  const answered = answers.filter(a => a !== null && a !== undefined).length;
  const total = attempt.questions.length;
  const low = remaining <= 60000;
  const warn = remaining <= 5 * 60000;
  const states = Object.values(saveState);
  const anySaving = states.includes('saving');
  const anyError = states.includes('error');
  const unanswered = attempt.questions.filter(q => !isAnswered(q.index));

  const jump = (i) => {
    const el = document.getElementById(`gbq-${i}`);
    if (!el) return;
    el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  };

  const save = anyError ? { cls: 'error', icon: AlertTriangle, text: 'Not saved' }
    : anySaving ? { cls: 'saving', icon: Loader2, text: 'Saving' }
    : { cls: 'saved', icon: CheckCircle2, text: states.length ? 'Saved' : 'Answers save automatically' };
  const SaveIcon = save.icon;

  return (
    <div className="page gb-exam">
      <div className={'gb-timerbar' + (low ? ' is-danger' : warn ? ' is-warning' : '')}>
        <div className="gb-timer" role="timer" aria-live={low ? 'assertive' : 'off'} aria-label={`Time left ${fmtClock(remaining)}`}>
          <Clock aria-hidden />
          <div style={{ minWidth: 0 }}>
            <div className="gb-time num">{fmtClock(remaining)}</div>
            <div className="gb-timer-sub">{attempt.courseCode} · {attempt.title}</div>
          </div>
        </div>
        <div className="gb-timer-side">
          <span className="num">{answered}/{total} answered</span>
          <span className={`gb-save gb-save-${save.cls}`} aria-live="polite"><SaveIcon className={save.cls === 'saving' ? 'spin' : undefined} aria-hidden />{save.text}</span>
          <Button size="sm" icon={Send} disabled={submitting || remaining <= 0} onClick={() => setConfirming(true)}>Review</Button>
        </div>
      </div>

      {error && <Alert type="error" title="Answer not saved" onClose={() => setError('')}>{error}</Alert>}
      {submitting && <Alert type="info" title="Submitting your exam">Keep this page open until it finishes.</Alert>}
      {low && !submitting && <Alert type="error" title="Less than a minute left">Your answers will be submitted automatically when the timer reaches zero.</Alert>}

      <div className="gb-exam-grid">
        <nav className="card gb-nav-card" aria-label="Question navigator">
          <h2>Questions</h2>
          <div className="gb-qnav">
            {attempt.questions.map(q => {
              const st = saveState[q.index];
              const done = isAnswered(q.index);
              return (
                <button key={q.index} type="button" className={'gb-qbtn num' + (st === 'error' ? ' is-error' : done ? ' is-answered' : '')}
                  aria-label={`Question ${q.index + 1}, ${st === 'error' ? 'not saved' : done ? 'answered' : 'unanswered'}`} onClick={() => jump(q.index)}>
                  {q.index + 1}
                </button>
              );
            })}
          </div>
          <div className="gb-legend" aria-hidden>
            <span><i className="is-answered" />Answered</span>
            <span><i />Unanswered</span>
          </div>
        </nav>

        <div style={{ minWidth: 0 }}>
          {attempt.questions.map(q => {
            const st = saveState[q.index];
            return (
              <section className="gb-question" key={q.index} id={`gbq-${q.index}`} tabIndex={-1} aria-labelledby={`gbq-${q.index}-t`}>
                <div className="gb-question-head">
                  <strong style={{ color: 'var(--text)' }}>Question {q.index + 1} of {total}</strong>
                  <span className="row" style={{ gap: 8 }}>
                    <span className="num">{q.marks} mark{q.marks === 1 ? '' : 's'}</span>
                    {st === 'saving' && <span className="gb-save gb-save-saving"><Loader2 className="spin" aria-hidden />Saving</span>}
                    {st === 'saved' && <Badge tone="success">Saved</Badge>}
                    {st === 'error' && <Badge tone="danger">Not saved</Badge>}
                  </span>
                </div>
                <h3 id={`gbq-${q.index}-t`}>{q.text}</h3>
                <div role="radiogroup" aria-labelledby={`gbq-${q.index}-t`}>
                  {q.options.map((opt, oi) => (
                    <label key={oi} className={'gb-option' + (answers[q.index] === oi ? ' is-selected' : '')}>
                      <input
                        type="radio"
                        name={`q-${q.index}`}
                        checked={answers[q.index] === oi}
                        disabled={remaining <= 0 || submitting}
                        onChange={() => choose(q.index, oi)}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </section>
            );
          })}

          <Card>
            <div className="gb-exam-foot">
              <span className="num muted">{answered} of {total} answered</span>
              <Button icon={Send} disabled={submitting || remaining <= 0} onClick={() => setConfirming(true)}>Review and submit</Button>
            </div>
          </Card>
        </div>
      </div>

      <Dialog open={confirming} onClose={() => !submitting && setConfirming(false)} title="Review before submitting"
        actions={<>
          <Button variant="secondary" disabled={submitting} onClick={() => setConfirming(false)}>Keep working</Button>
          <Button variant="danger" loading={submitting} onClick={() => submit(false)}>{submitting ? 'Submitting…' : 'Submit exam'}</Button>
        </>}>
        <p className="num">You answered <strong>{answered} of {total}</strong> questions. You can't change answers after submitting.</p>
        {anyError && <Alert type="error" title="Some answers aren't saved">Go back and choose those options again before you submit.</Alert>}
        {unanswered.length > 0 ? (
          <>
            <strong className="small">Unanswered ({unanswered.length})</strong>
            <ul className="gb-unanswered">
              {unanswered.map(q => (
                <li key={q.index}>
                  <Button variant="secondary" size="sm" className="num" onClick={() => { setConfirming(false); setTimeout(() => jump(q.index), 0); }}>
                    Question {q.index + 1}
                  </Button>
                </li>
              ))}
            </ul>
          </>
        ) : <Alert type="success" title="All questions answered">You're ready to submit.</Alert>}
      </Dialog>
    </div>
  );
}

export default function TakeExam() {
  const list = useApi('/exams/available');
  const reloadList = list.reload;
  const [active, setActive] = useState(null); // {examId, attempt}
  const [starting, setStarting] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const autoResumed = useRef(false);

  const start = useCallback(async (exam) => {
    setStarting(exam.id); setFeedback(null);
    try {
      const d = await apiFetch(`/exams/${exam.id}/start`, { method: 'POST' });
      setActive({ examId: exam.id, attempt: d });
      window.scrollTo(0, 0);
    } catch (e) {
      setFeedback({ type: e.data?.code === 'TIME_UP' ? 'warn' : 'error', message: e.message });
      reloadList({ silent: true });
    } finally {
      setStarting(null);
    }
  }, [reloadList]);

  // Auto-resume an in-progress attempt (refresh-safe)
  useEffect(() => {
    if (autoResumed.current || !list.data || active) return;
    const inProg = list.data.exams?.find(e => e.attemptStatus === 'in_progress' && e.state === 'open');
    if (inProg) { autoResumed.current = true; start(inProg); }
  }, [list.data, active, start]);

  const onDone = useCallback((result) => {
    setActive(null);
    setFeedback(result);
    reloadList({ silent: true });
    window.scrollTo(0, 0);
  }, [reloadList]);

  if (active) return <ExamRunner examId={active.examId} attempt={active.attempt} onDone={onDone} />;

  const data = list.data;
  const exams = data?.exams || [];

  const columns = [
    { key: 'course', label: 'Course', render: e => <span className="gb-code">{e.courseCode}</span> },
    { key: 'exam', label: 'Exam', render: e => <div>{e.title}<div className="small muted num">{e.questionCount} questions</div></div> },
    { key: 'duration', label: 'Duration', render: e => <span className="num">{e.durationMinutes} min</span> },
    { key: 'marks', label: 'Marks', render: e => <span className="num">{e.totalMarks}</span> },
    { key: 'window', label: 'Window', render: e => <span className="small num">{fmtDateTime(e.opensAt)}<br />to {fmtDateTime(e.closesAt)}</span> },
    {
      key: 'status', label: 'Status', render: e => {
        const done = e.attemptStatus === 'submitted' || e.attemptStatus === 'auto-submitted';
        return (
          <div>
            {done ? <Badge tone="success">{e.attemptStatus === 'auto-submitted' ? 'Auto-submitted' : 'Submitted'}</Badge>
              : e.attemptStatus === 'in_progress' ? <Badge tone="warn">In progress</Badge>
              : <Badge tone={STATE_TONE[e.state]}>{e.state === 'open' ? 'Open' : e.state === 'upcoming' ? 'Upcoming' : 'Closed'}</Badge>}
            {done && e.score != null && <div className="small num" style={{ marginTop: 4 }}>Score {e.score}/{e.totalMarks}</div>}
          </div>
        );
      },
    },
    {
      key: 'action', label: 'Action', render: e => {
        const done = e.attemptStatus === 'submitted' || e.attemptStatus === 'auto-submitted';
        if (done) return <span className="muted">–</span>;
        if (e.state !== 'open') return <span className="gb-reason"><Lock aria-hidden />{e.state === 'upcoming' ? `Opens ${fmtDateTime(e.opensAt)}` : 'Closed'}</span>;
        return (
          <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
            <Button size="sm" loading={starting === e.id} disabled={!!starting || !data.feePaid} disabledReason={!data.feePaid ? 'Fee unpaid' : undefined} onClick={() => start(e)}>
              {starting === e.id ? 'Opening…' : e.attemptStatus === 'in_progress' ? 'Resume' : 'Take exam'}
            </Button>
            {!data.feePaid && <span className="gb-reason"><Wallet aria-hidden />Fee unpaid</span>}
          </div>
        );
      },
    },
  ];

  return (
    <div className="page">
      <PageHeader title="Take exam" description="Online quizzes and exams for your registered courses. Answers save as you go, and the exam submits itself when time runs out." />

      {feedback && (
        <Alert type={feedback.type} title={feedback.auto ? 'Time is up: exam auto-submitted' : feedback.type === 'success' ? 'Exam submitted' : 'Exam not available'} onClose={() => setFeedback(null)}>
          <div>{feedback.message}</div>
          {feedback.resultPublished && feedback.score != null && (
            <div style={{ marginTop: 6 }}>Score: <strong className="num">{feedback.score} / {feedback.totalMarks}</strong></div>
          )}
          {feedback.status && !feedback.resultPublished && <div style={{ marginTop: 6 }}>Your score will appear once results are published.</div>}
        </Alert>
      )}

      {list.loading && !data && <Card><SkeletonRows rows={4} /></Card>}
      {list.error && <ErrorState message={list.error} onRetry={list.reload} />}
      {starting && <Loading text="Opening exam…" />}

      {data && !data.feePaid && (
        <Alert type="error" title="Exam entry blocked: fee unpaid" action={<Link to="/student/fees" className="btn btn-secondary btn-sm">Go to fee and challan</Link>}>
          Pay your semester fee to unlock online exams.
        </Alert>
      )}

      {data && exams.length === 0 && (
        <Card flat><EmptyState icon={ClipboardList} title="No exams right now" text="Exams for your registered courses will appear here when teachers schedule them." /></Card>
      )}

      {data && exams.length > 0 && <DataTable columns={columns} rows={exams} />}
    </div>
  );
}
