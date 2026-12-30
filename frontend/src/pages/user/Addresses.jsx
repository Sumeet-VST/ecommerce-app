import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../services/api.js';
import Button from '../../components/common/Button.jsx';
// import { getErrorMessage } from '../../utils/errors.js';
import cleanField from '../../utils/cleanField.js';
import { getErrorMessage, getFieldErrors } from '../../utils/errors.js';

const EMPTY = { full_name: '', phone: '', line1: '', line2: '', city: '', state: '', postal_code: '' };
const LABELS = { full_name: 'Full name', phone: 'Phone', line1: 'Address line 1', line2: 'Address line 2 (optional)', city: 'City', state: 'State', postal_code: 'PIN code' };

export default function Addresses() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [errors, setErrors] = useState({});

  const load = useCallback(
    () =>
      api
        .get('/addresses')
        .then((res) => setList(res.data.data))
        .catch((err) => toast.error(getErrorMessage(err, 'Could not load addresses'))),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

const run = async (action) => {
  setErrors({});
  try {
    await action();
    await load();
    return true;
  } catch (err) {
    const fields = getFieldErrors(err);
    setErrors(fields);
    toast.error(Object.values(fields)[0] ?? getErrorMessage(err, 'Something went wrong'));
    return false;
  }
};

  const reset = () => {
    setErrors({});
    setForm(EMPTY);
    setEditId(null);
  };

  const save = async (e) => {
    e.preventDefault();
    if (await run(() => (editId ? api.put(`/addresses/${editId}`, form) : api.post('/addresses', form)))) reset();
  };

  const edit = (a) => {
    setErrors({});
    setEditId(a.id);
    setForm(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, a[k] ?? ''])));
  };

  return (
    <div className="container-page max-w-2xl space-y-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900">My addresses</h1>

      {list.map((a) => (
        <div key={a.id} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <p className="font-semibold text-slate-900">{a.full_name}{a.is_default && ' (Default)'}</p>
          <p className="text-sm text-slate-600">{[a.line1, a.line2, a.city, a.state, a.postal_code, a.phone].filter(Boolean).join(', ')}</p>
          <div className="mt-2 flex gap-4 text-sm font-medium text-brand-600">
            <button type="button" onClick={() => edit(a)}>Edit</button>
            {!a.is_default && <button type="button" onClick={() => run(() => api.patch(`/addresses/${a.id}/default`))}>Make default</button>}
            <button type="button" className="text-red-600" onClick={() => window.confirm('Delete this address?') && run(() => api.delete(`/addresses/${a.id}`))}>Delete</button>
          </div>
        </div>
      ))}

      <form onSubmit={save} className="grid gap-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="font-semibold text-slate-900">{editId ? 'Edit address' : 'Add address'}</h2>
        {Object.keys(EMPTY).map((k) => (
          <label key={k} className="text-sm text-slate-700">
            {LABELS[k]}
            <input
              value={form[k]}
              required={k !== 'line2'}
              onChange={(e) => setForm({ ...form, [k]: cleanField(k, e.target.value) })}
              inputMode={k === 'phone' || k === 'postal_code' ? 'numeric' : undefined}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            {errors[k] && <span className="mt-1 block text-sm text-red-600">{errors[k]}</span>}
          </label>
        ))}
        <div className="flex gap-2">
          <Button type="submit">Save</Button>
          {editId && <Button type="button" variant="secondary" onClick={reset}>Cancel edit</Button>}
        </div>
      </form>
    </div>
  );
}