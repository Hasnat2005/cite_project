import { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { Loading, ErrorBox, Empty, Alert, Pagination } from './adminUi';
import '../../admin.css';

const blank = { code: '', title: '', creditHours: 3, semester: 1, department: '', totalSeats: 40 };

export default function AdminCourses() {
  const [data, setData] = useState({ courses: [], page: 1, pages: 1, total: 0 });
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [semester, setSemester] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState(blank);
  const [editId, setEditId] = useState(null);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [seatEdit, setSeatEdit] = useState({});
  const [seatSaving, setSeatSaving] = useState(null);

  const load = async (page = 1) => {
    setLoading(true); setError('');
    try {
      const p = new URLSearchParams({ page: String(page), limit: '10' });
      if (search) p.set('search', search);
      if (semester) p.set('semester', semester);
      const d = await apiFetch(`/admin/courses?${p}`);
      setData({ courses: d.courses || [], page: d.page || page, pages: d.pages || 1, total: d.total || 0 });
    } catch (e) { setError(e.message || 'Failed to load courses'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(1); }, [search, semester]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault(); setFormErr(''); setMsg('');
    if (!editId && !form.code.trim()) return setFormErr('Course code is required.');
    if (!form.title.trim()) return setFormErr('Title is required.');
    const ch = Number(form.creditHours), sem = Number(form.semester), seats = Number(form.totalSeats);
    if (!(ch >= 1 && ch <= 6)) return setFormErr('Credit hours must be between 1 and 6.');
    if (!(sem >= 1 && sem <= 8)) return setFormErr('Semester must be between 1 and 8.');
    if (!(seats >= 1)) return setFormErr('Total seats must be at least 1.');
    setSaving(true);
    try {
      const body = { title: form.title.trim(), creditHours: ch, semester: sem, department: form.department.trim(), totalSeats: seats };
      if (editId) {
        const d = await apiFetch(`/admin/courses/${editId}`, { method: 'PATCH', body: JSON.stringify(body) });
        setMsg(d?.message || 'Course updated.');
      } else {
        const d = await apiFetch('/admin/courses', { method: 'POST', body: JSON.stringify({ ...body, code: form.code.trim().toUpperCase() }) });
        setMsg(d?.message || 'Course created.');
      }
      setForm(blank); setEditId(null);
      await load(editId ? data.page : 1);
    } catch (e2) { setFormErr(e2.message || 'Failed to save course'); }
    finally { setSaving(false); }
  };

  const startEdit = (c) => {
    setEditId(c.id); setFormErr(''); setMsg('');
    setForm({ code: c.code, title: c.title, creditHours: c.creditHours, semester: c.semester, department: c.department || '', totalSeats: c.totalSeats });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveSeats = async (c) => {
    const v = Number(seatEdit[c.id]);
    setMsg(''); setError('');
    if (!(v >= 1)) { setError('Seats must be at least 1.'); return; }
    if (v < (c.enrolledCount || 0)) { setError(`Seats cannot be less than enrolled count (${c.enrolledCount}).`); return; }
    setSeatSaving(c.id);
    try {
      const d = await apiFetch(`/admin/courses/${c.id}`, { method: 'PATCH', body: JSON.stringify({ totalSeats: v }) });
      setMsg(d?.message || `Seats for ${c.code} updated to ${v}.`);
      setSeatEdit(s => { const n = { ...s }; delete n[c.id]; return n; });
      await load(data.page);
    } catch (e) { setError(e.message || 'Failed to update seats'); }
    finally { setSeatSaving(null); }
  };

  return (
    <div className="page">
      <h2>Course Management</h2>
      <p className="muted">Add courses, edit details and adjust seat capacity.</p>

      <div className="card adm-section">
        <h3>{editId ? `Edit ${form.code}` : 'Add Course'}</h3>
        {formErr && <Alert type="error" message={formErr} />}
        <form className="adm-form" onSubmit={submit} noValidate>
          <label>Code<input value={form.code} disabled={!!editId} onChange={e => set('code', e.target.value)} placeholder="CS101" /></label>
          <label>Title<input value={form.title} onChange={e => set('title', e.target.value)} placeholder="Intro to Computing" /></label>
          <label>Credit Hours<input type="number" min="1" max="6" value={form.creditHours} onChange={e => set('creditHours', e.target.value)} /></label>
          <label>Semester<input type="number" min="1" max="8" value={form.semester} onChange={e => set('semester', e.target.value)} /></label>
          <label>Department<input value={form.department} onChange={e => set('department', e.target.value)} placeholder="CS" /></label>
          <label>Total Seats<input type="number" min="1" value={form.totalSeats} onChange={e => set('totalSeats', e.target.value)} /></label>
          <div className="adm-actions full">
            <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving...' : editId ? 'Save Changes' : 'Add Course'}</button>
            {editId && <button className="btn btn-secondary" type="button" onClick={() => { setEditId(null); setForm(blank); setFormErr(''); }}>Cancel</button>}
          </div>
        </form>
      </div>

      <div className="card">
        <div className="filters-row" style={{ marginBottom: 12 }}>
          <form className="filter-item filter-search" onSubmit={e => { e.preventDefault(); setSearch(input.trim()); }}>
            <span>Search (code / title)</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input value={input} onChange={e => setInput(e.target.value)} placeholder="CS101" />
              <button className="btn btn-primary" type="submit">Search</button>
              <button className="btn btn-secondary" type="button" onClick={() => { setInput(''); setSearch(''); }}>Clear</button>
            </div>
          </form>
          <label className="filter-item">
            <span>Semester</span>
            <select value={semester} onChange={e => setSemester(e.target.value)}>
              <option value="">All</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>
        <Alert message={msg} onClose={() => setMsg('')} />
        <ErrorBox message={error} onRetry={() => load(data.page)} />
        {loading ? <Loading text="Loading courses..." /> : data.courses.length === 0 ? <Empty text="No courses found." /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Code</th><th>Title</th><th>Cr</th><th>Sem</th><th>Dept</th><th>Enrolled</th><th>Seats</th><th>Left</th><th>Actions</th></tr></thead>
              <tbody>
                {data.courses.map(c => (
                  <tr key={c.id}>
                    <td><strong>{c.code}</strong></td><td>{c.title}</td><td>{c.creditHours}</td><td>{c.semester}</td><td>{c.department}</td>
                    <td>{c.enrolledCount}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input className="adm-inline-input" type="number" min={c.enrolledCount || 1} aria-label={`Seats for ${c.code}`}
                          value={seatEdit[c.id] ?? c.totalSeats} onChange={e => setSeatEdit(s => ({ ...s, [c.id]: e.target.value }))} />
                        {seatEdit[c.id] !== undefined && String(seatEdit[c.id]) !== String(c.totalSeats) && (
                          <button className="btn btn-primary btn-sm" disabled={seatSaving === c.id} onClick={() => saveSeats(c)}>{seatSaving === c.id ? '...' : 'Save'}</button>
                        )}
                      </div>
                    </td>
                    <td className={c.seatsLeft <= 0 ? 'adm-text-bad' : ''}>{c.seatsLeft <= 0 ? 'FULL' : c.seatsLeft}</td>
                    <td><button className="btn btn-secondary btn-sm" onClick={() => startEdit(c)}>Edit</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={data.page} pages={data.pages} total={data.total} onPage={load} disabled={loading} />
      </div>
    </div>
  );
}
