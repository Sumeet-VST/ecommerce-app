import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../../services/api.js';
import PageLoader from '../../components/common/PageLoader.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatPrice } from '../../utils/format.js';
import { orderStatusLabel } from '../../utils/orderStatus.js';

const card = 'rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200';

function List({ title, rows }) {
  return (
    <section className={card}>
      <h2 className="font-semibold text-slate-900">{title}</h2>
      {rows.length === 0 && <p className="mt-2 text-sm text-slate-500">Nothing to show.</p>}
      <ul className="mt-2 divide-y divide-slate-100">
        {rows.map(([label, value]) => (
          <li key={label} className="flex justify-between gap-3 py-2 text-sm">
            <span className="text-slate-700">{label}</span>
            <span className="font-semibold text-slate-900">{value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Analytics() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/analytics')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(getErrorMessage(err, 'Could not load analytics')));
  }, []);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <PageLoader label="Loading analytics..." />;

  const { summary, daily, statuses, top, lowStock } = data;
  const stats = [
    ['Revenue', formatPrice(summary.revenue)],
    ['Total orders', summary.orders],
    ['Average paid order', formatPrice(Math.round(summary.average))],
    ['Customers', summary.customers],
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Analytics</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className={card}>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <section className={card}>
        <h2 className="mb-3 font-semibold text-slate-900">Sales, last 30 days</h2>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={daily}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="day" fontSize={12} />
            <YAxis fontSize={12} width={70} />
            <Tooltip formatter={(v) => formatPrice(v)} />
            <Bar dataKey="sales" name="Sales" fill="#4f46e5" />
          </BarChart>
        </ResponsiveContainer>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <List title="Orders by status" rows={statuses.map((s) => [orderStatusLabel(s.status), s.count])} />
        <List title="Top products" rows={top.map((p) => [p.name, `${p.sold} sold`])} />
        <List title="Low stock (5 or fewer)" rows={lowStock.map((p) => [p.name, p.stock])} />
      </div>
    </div>
  );
}