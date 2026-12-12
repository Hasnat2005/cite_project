import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api';
import { Alert, Badge, Empty, ErrorBox, Loading, fmtDateTime, useApi } from '../../components/ui';

function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = n => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

const STATE_TONE = { upcoming: 'info', open: 'success', closed: 'neutral' };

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

  const answered = answers.filter(a => a !== null && a !== undefined).length;
  const low = remaining <= 60000;
  const anySaving = Object.values(saveState).includes('saving');

  return (
    <div className="page">
      <div className={'exam-timer' + (low ? ' low' : '')} role="timer" aria-live={low ? 'assertive' : 'off'}>
        <div>
          <div style={{ fontSize: 12, opacity: 0.85 }}>{attempt.courseCode} · {attempt.title}</div>
          <div className="time">{fmtClock(remaining)}</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 13 }}>
          <div>{answered}/{attempt.questions.length} answered</div>
          <div>{anySaving ? 'Saving...' : 'All answers saved'}</div>
        </div>
      </div>

      {error && <Alert type="error" onClose={() => setError('')}>{error}</Alert>}
      {submitting && <Alert type="info">Submitting your exam...</Alert>}

      {attempt.questions.map(q => {
        const st = saveState[q.index];
        return (
          <div className="card question" key={q.index}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <strong>Question {q.index + 1}</strong>
              <span className="row">
                <span className="muted" style={{ fontSize: 12, margin: 0 }}>{q.marks} mark{q.marks === 1 ? '' : 's'}</span>
                {st === 'saving' && <span className="save-state muted">Saving...</span>}
                {st === 'saved' && <Badge tone="success">Saved</Badge>}
                {st === 'error' && <Badge tone="danger">Not saved</Badge>}
              </span>
            </div>
            <h4>{q.text}</h4>
            <div role="radiogroup" aria-label={`Question ${q.index + 1}`}>
              {q.options.map((opt, oi) => (
                <label key={oi} className={'option' + (answers[q.index] === oi ? ' selected' : '')}>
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
          </div>
        );
      })}

      <div className="card">
        {!confirming ? (
          <button className="btn btn-primary" disabled={submitting || remaining <= 0} onClick={() => setConfirming(true)}>Submit exam</button>
        ) : (
          <div className="confirm-box" style={{ marginTop: 0 }}>
            <h4>Submit now?</h4>
            <p style={{ marginTop: 0 }}>You answered {answered} of {attempt.questions.length} questions. You cannot change answers after submitting.</p>
            <div className="row">
              <button className="btn btn-danger" disabled={submitting} onClick={() => submit(false)}>{submitting ? 'Submitting...' : 'Yes, submit'}</button>
              <button className="btn btn-secondary" disabled={submitting} onClick={() => setConfirming(false)}>Keep working</button>
            </div>
          </div>
        )}
      </div>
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

  return (
    <div className="page">
      <h2>Take Exam</h2>
      <p className="muted">Online quizzes and exams for your registered courses. Answers save automatically.</p>

      {feedback && (
        <Alert type={feedback.type} onClose={() => setFeedback(null)}>
          <div><strong>{feedback.auto ? 'Time is up - exam auto-submitted. ' : ''}</strong>{feedback.message}</div>
          {feedback.resultPublished && feedback.score != null && (
            <div style={{ marginTop: 6 }}>Score: <strong>{feedback.score} / {feedback.totalMarks}</strong></div>
          )}
          {feedback.status && !feedback.resultPublished && <div style={{ marginTop: 6 }}>Your score will appear once results are published.</div>}
        </Alert>
      )}

      {list.loading && !data && <Loading text="Loading exams..." />}
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {starting && <Loading text="Opening exam..." />}

      {data && !data.feePaid && (
        <div className="big-block" role="alert">Exam entry blocked: fee unpaid <div style={{ fontSize: 14, fontWeight: 400, marginTop: 6 }}><Link to="/student/fees">Go to Fee & Challan</Link></div></div>
      )}

      {data && exams.length === 0 && <Empty text="No exams available for your courses right now." />}

      {data && exams.length > 0 && (
        <div className="card">
          <div className="table-wrap">
            <table className="table table-cards">
              <thead>
                <tr><th>Course</th><th>Exam</th><th>Duration</th><th>Marks</th><th>Window</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {exams.map(e => {
                  const done = e.attemptStatus === 'submitted' || e.attemptStatus === 'auto-submitted';
                  return (
                    <tr key={e.id}>
                      <td data-label="Course"><strong>{e.courseCode}</strong></td>
                      <td data-label="Exam">{e.title}<div className="muted" style={{ fontSize: 12, margin: 0 }}>{e.questionCount} questions</div></td>
                      <td data-label="Duration">{e.durationMinutes} min</td>
                      <td data-label="Marks">{e.totalMarks}</td>
                      <td data-label="Window" style={{ fontSize: 13 }}>{fmtDateTime(e.opensAt)}<br />to {fmtDateTime(e.closesAt)}</td>
                      <td data-label="Status">
                        {done ? <Badge tone="success">{e.attemptStatus === 'auto-submitted' ? 'Auto-submitted' : 'Submitted'}</Badge>
                          : e.attemptStatus === 'in_progress' ? <Badge tone="warn">In progress</Badge>
                          : <Badge tone={STATE_TONE[e.state]}>{e.state === 'open' ? 'Open' : e.state === 'upcoming' ? 'Upcoming' : 'Closed'}</Badge>}
                        {done && e.score != null && <div style={{ fontSize: 13, marginTop: 4 }}>Score: {e.score}/{e.totalMarks}</div>}
                      </td>
                      <td data-label="Action">
                        {done ? <span className="muted">-</span>
                          : e.state === 'open' ? (
                            <button className="btn btn-primary btn-sm" disabled={!!starting || !data.feePaid} onClick={() => start(e)}>
                              {starting === e.id ? 'Opening...' : e.attemptStatus === 'in_progress' ? 'Resume' : 'Take exam'}
                            </button>
                          ) : <span className="muted">{e.state === 'upcoming' ? 'Not open yet' : 'Closed'}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
