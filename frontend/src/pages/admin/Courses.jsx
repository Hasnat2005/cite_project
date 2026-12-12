import { useEffect, useState } from 'react';
import { BookOpen, Check, Pencil, Plus, Search } from 'lucide-react';
import { apiFetch } from '../../api';
import {
  Alert, Button, Card, DataTable, Drawer, ErrorBox, Field, Input, PageHeader, Pagination, SeatMeter, Select,
  TableSkeleton, EmptyState, SEMESTERS, useToast,
} from './adminUi';
import '../../admin.css';

const blank = { code: '', title: '', creditHours: 3, semester: 1, department: '', totalSeats: 40 };

export default function AdminCourses() {
  const toast = useToast();
  const [data, setData] = useState({ courses: [], page: 1, pages: 1, total: 0 });
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [semester, setSemester] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(blank);
  const [editId, setEditId] = useState(null);
  const [drawer, setDrawer] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [seatEdit, setSeatEdit] = useState({});
  const [seatSaving, setSeatSaving] = useState(null);
  const [seatErr, setSeatErr] = useState('');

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

  const openAdd = () => { setEditId(null); setForm(blank); setFormErr(''); setDrawer(true); };
  const closeDrawer = () => { if (!saving) { setDrawer(false); setEditId(null); setForm(blank); setFormErr(''); } };

  const submit = async (e) => {
    e.preventDefault(); setFormErr('');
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
        toast(d?.message || `${form.code} updated.`);
      } else {
        const d = await apiFetch('/admin/courses', { method: 'POST', body: JSON.stringify({ ...body, code: form.code.trim().toUpperCase() }) });
        toast(d?.message || `${form.code.trim().toUpperCase()} added.`);
      }
      const wasEdit = editId;
      setForm(blank); setEditId(null); setDrawer(false);
      await load(wasEdit ? data.page : 1);
    } catch (e2) { setFormErr(e2.message || 'Failed to save course'); }
    finally { setSaving(false); }
  };

  const startEdit = (c) => {
    setEditId(c.id); setFormErr('');
    setForm({ code: c.code, title: c.title, creditHours: c.creditHours, semester: c.semester, department: c.department || '', totalSeats: c.totalSeats });
    setDrawer(true);
  };

  const saveSeats = async (c) => {
    const v = Number(seatEdit[c.id]);
    setSeatErr('');
    if (!(v >= 1)) { setSeatErr('Seats must be at least 1.'); return; }
    if (v < (c.enrolledCount || 0)) { setSeatErr(`Seats for ${c.code} cannot be less than enrolled count (${c.enrolledCount}).`); return; }
    setSeatSaving(c.id);
    try {
      const d = await apiFetch(`/admin/courses/${c.id}`, { method: 'PATCH', body: JSON.stringify({ totalSeats: v }) });
      toast(d?.message || `Seats for ${c.code} updated to ${v}.`);
      setSeatEdit(s => { const n = { ...s }; delete n[c.id]; return n; });
      await load(data.page);
    } catch (e) { setSeatErr(e.message || 'Failed to update seats'); }
    finally { setSeatSaving(null); }
  };

  const columns = [
    { key: 'code', label: 'Code', sort: true, render: c => <strong className="num">{c.code}</strong> },
    { key: 'title', label: 'Title', sort: true },
    { key: 'creditHours', label: 'Credits', sort: true, align: 'right', render: c => <span className="num">{c.creditHours}</span> },
    { key: 'semester', label: 'Semester', sort: true, align: 'right', render: c => <span className="num">{c.semester}</span> },
    { key: 'department', label: 'Department', sort: true },
    { key: 'seats', label: 'Seats', sort: c => c.seatsLeft, render: c => <SeatMeter total={c.totalSeats} enrolled={c.enrolledCount || 0} compact /> },
    {
      key: 'capacity', label: 'Capacity', render: c => {
        const dirty = seatEdit[c.id] !== undefined && String(seatEdit[c.id]) !== String(c.totalSeats);
        return (
          <div className="adm-actions" style={{ flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
            <Input className="adm-inline-input num" type="number" min={c.enrolledCount || 1} aria-label={`Total seats for ${c.code}`}
              value={seatEdit[c.id] ?? c.totalSeats} onChange={e => setSeatEdit(s => ({ ...s, [c.id]: e.target.value }))} />
            {dirty && <Button size="sm" icon={Check} loading={seatSaving === c.id} onClick={() => saveSeats(c)}>Save</Button>}
          </div>
        );
      },
    },
    { key: 'actions', label: 'Actions', render: c => <Button variant="secondary" size="sm" icon={Pencil} onClick={() => startEdit(c)}>Edit</Button> },
  ];

  const filtered = search || semester;

  return (
    <div className="page">
      <PageHeader title="Courses" description="Add courses, edit details and adjust seat capacity."
        actions={<Button icon={Plus} onClick={openAdd}>Add course</Button>} />

      <Card>
        <div className="adm-toolbar">
          <form className="adm-grow" onSubmit={e => { e.preventDefault(); setSearch(input.trim()); }}>
            <Field label="Search by code or title">{id => (
              <div className="adm-search">
                <Input id={id} type="search" value={input} onChange={e => setInput(e.target.value)} placeholder="e.g. CS101" />
                <Button type="submit" icon={Search}>Search</Button>
                {(input || search) && <Button type="button" variant="ghost" onClick={() => { setInput(''); setSearch(''); }}>Clear</Button>}
              </div>
            )}</Field>
          </form>
          <Field label="Semester">{id => (
            <Select id={id} value={semester} onChange={e => setSemester(e.target.value)}>
              <option value="">All semesters</option>
              {SEMESTERS.map(s => <option key={s} value={s}>Semester {s}</option>)}
            </Select>
          )}</Field>
        </div>
        <Alert type="error" message={seatErr} onClose={() => setSeatErr('')} />
        <ErrorBox message={error} onRetry={() => load(data.page)} />
        {loading ? <TableSkeleton rows={6} /> : !error && (data.courses.length === 0 ? (
          <EmptyState icon={BookOpen} title={filtered ? 'No courses match these filters' : 'No courses yet'}
            text={filtered ? 'Try a different code or semester.' : 'Add the first course to open it for registration.'}
            action={!filtered && <Button icon={Plus} onClick={openAdd}>Add course</Button>} />
        ) : <DataTable columns={columns} rows={data.courses} />)}
        <Pagination page={data.page} pages={data.pages} total={data.total} onPage={load} disabled={loading} />
      </Card>

      <Drawer open={drawer} onClose={closeDrawer} title={editId ? `Edit ${form.code}` : 'Add course'}>
        <form className="adm-form-stack" onSubmit={submit} noValidate>
          <Alert type="error" message={formErr} />
          <Field label="Code" hint={editId ? 'Course code cannot be changed.' : 'Saved in capitals, e.g. CS101.'}>{id =>
            <Input id={id} value={form.code} disabled={!!editId} onChange={e => set('code', e.target.value)} placeholder="CS101" />}</Field>
          <Field label="Title">{id => <Input id={id} value={form.title} onChange={e => set('title', e.target.value)} placeholder="Introduction to computing" />}</Field>
          <div className="adm-form">
            <Field label="Credit hours" hint="1 to 6">{id => <Input id={id} className="num" type="number" min="1" max="6" value={form.creditHours} onChange={e => set('creditHours', e.target.value)} />}</Field>
            <Field label="Semester" hint="1 to 8">{id => <Input id={id} className="num" type="number" min="1" max="8" value={form.semester} onChange={e => set('semester', e.target.value)} />}</Field>
          </div>
          <Field label="Department">{id => <Input id={id} value={form.department} onChange={e => set('department', e.target.value)} placeholder="CS" />}</Field>
          <Field label="Total seats">{id => <Input id={id} className="num" type="number" min="1" value={form.totalSeats} onChange={e => set('totalSeats', e.target.value)} />}</Field>
          <div className="adm-actions adm-actions-end">
            <Button type="button" variant="secondary" onClick={closeDrawer} disabled={saving}>Cancel</Button>
            <Button type="submit" loading={saving}>{editId ? 'Save changes' : 'Add course'}</Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
