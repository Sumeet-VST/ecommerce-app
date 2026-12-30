import { useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../services/api.js';
import useSettings from '../../hooks/useSettings.js';
import Button from '../../components/common/Button.jsx';
import PageLoader from '../../components/common/PageLoader.jsx';
import { getErrorMessage } from '../../utils/errors.js';

const FIELDS = [
  ['storefront', 'hero_title', 'Home title'],
  ['storefront', 'hero_subtitle', 'Home subtitle'],
  ['storefront', 'about', 'About us'],
  ['storefront', 'contact_email', 'Contact email'],
  ['storefront', 'contact_phone', 'Contact phone'],
  ['storefront', 'contact_address', 'Contact address'],
  ['shipping', 'flat_fee', 'Shipping fee (Rs.)'],
  ['shipping', 'free_shipping_threshold', 'Free shipping above (Rs.)'],
];

function SettingsForm({ initial }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (group, key, value) => setForm({ ...form, [group]: { ...form[group], [key]: value } });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put('/admin/settings', form);
      toast.success('Settings saved');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save'));
    }
    setBusy(false);
  };

  return (
    <form onSubmit={save} className="grid max-w-2xl gap-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      {FIELDS.map(([group, key, label]) => {
        const Tag = key === 'about' ? 'textarea' : 'input';
        return (
          <label key={key} className="text-sm text-slate-700">
            {label}
            <Tag
              type={group === 'shipping' ? 'number' : undefined}
              min={group === 'shipping' ? 0 : undefined}
              rows={key === 'about' ? 5 : undefined}
              value={form[group][key] ?? ''}
              onChange={(e) => set(group, key, e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
        );
      })}
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={form.shipping.cod_enabled} onChange={(e) => set('shipping', 'cod_enabled', e.target.checked)} />
        Allow Cash on Delivery
      </label>
      <Button type="submit" disabled={busy}>Save</Button>
    </form>
  );
}

export default function Settings() {
  const settings = useSettings();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
      {settings ? <SettingsForm initial={settings} /> : <PageLoader label="Loading settings..." />}
    </div>
  );
}