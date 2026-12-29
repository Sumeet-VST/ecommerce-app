import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, X } from 'lucide-react';
import { adminSaveVariants } from '../../services/catalog.service.js';
import { getErrorMessage } from '../../utils/errors.js';
import Button from '../common/Button.jsx';

// The database stores JSONB keys in its own order, so we sort them to get a
// stable column order after reloads.
const deriveNames = (variants) => {
  const keys = [...new Set(variants.flatMap((v) => Object.keys(v.attributes ?? {})))].sort();
  return keys.length ? [keys[0], keys[1] ?? ''] : ['Size', ''];
};

const toRows = (variants, names) =>
  variants.map((v) => ({
    id: v.id,
    v1: v.attributes?.[names[0]] ?? '',
    v2: names[1] ? v.attributes?.[names[1]] ?? '' : '',
    sku: v.sku ?? '',
    price: v.price == null ? '' : String(v.price),
    sale_price: v.sale_price == null ? '' : String(v.sale_price),
    stock: String(v.stock_quantity),
    is_active: v.is_active,
  }));

const blankRow = () => ({ id: null, v1: '', v2: '', sku: '', price: '', sale_price: '', stock: '0', is_active: true });
const cell = 'w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm';

export default function VariantsManager({ productId, initial, onSaved }) {
  const [names, setNames] = useState(() => deriveNames(initial));
  const [rows, setRows] = useState(() => toRows(initial, deriveNames(initial)));
  const [saving, setSaving] = useState(false);

  const setRow = (i, field, value) =>
    setRows((list) => list.map((r, x) => (x === i ? { ...r, [field]: value } : r)));

  const validate = () => {
    const n1 = names[0].trim();
    const n2 = names[1].trim();
    if (rows.length && !n1) return 'Enter a name for the first option type (e.g. Size)';
    if (n1 && n2 && n1.toLowerCase() === n2.toLowerCase()) return 'Option type names must be different';
    for (const [i, r] of rows.entries()) {
      if (!r.v1.trim()) return `Row ${i + 1}: enter a value for ${n1 || 'the first option'}`;
      if (n2 && !r.v2.trim()) return `Row ${i + 1}: enter a value for ${n2}`;
      if (!Number.isInteger(Number(r.stock)) || Number(r.stock) < 0) return `Row ${i + 1}: stock must be a whole number, 0 or more`;
      if (r.price !== '' && Number(r.price) < 0) return `Row ${i + 1}: invalid price`;
      if (r.sale_price !== '' && Number(r.sale_price) < 0) return `Row ${i + 1}: invalid sale price`;
    }
    return null;
  };

  const handleSave = async () => {
    const problem = validate();
    if (problem) return toast.error(problem);

    const n1 = names[0].trim();
    const n2 = names[1].trim();
    const payload = rows.map((r) => ({
      ...(r.id ? { id: r.id } : {}),
      attributes: { [n1]: r.v1.trim(), ...(n2 ? { [n2]: r.v2.trim() } : {}) },
      sku: r.sku.trim(),
      price: r.price === '' ? null : Number(r.price),
      sale_price: r.sale_price === '' ? null : Number(r.sale_price),
      stock_quantity: Number(r.stock),
      is_active: r.is_active,
    }));

    setSaving(true);
    try {
      const saved = await adminSaveVariants(productId, payload);
      setRows(toRows(saved, [n1, n2]));
      onSaved(saved);
      toast.success(saved.length ? 'Options saved' : 'Options turned off');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save options'));
    } finally {
      setSaving(false);
    }
  };

  return (
    // Pressing Enter inside these inputs must not submit the main product form
    <div onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && e.preventDefault()}>
      <p className="text-sm text-slate-600">
        Use options for sizes, colors and so on. Each option has its own stock. Leave price empty to use the product price.
        With no rows, the product uses its single stock number.
      </p>

      <div className="mt-4 grid max-w-md grid-cols-2 gap-3">
        <label className="text-sm font-medium text-slate-700">
          Option type 1
          <input value={names[0]} onChange={(e) => setNames([e.target.value, names[1]])} placeholder="Size" className={`${cell} mt-1`} />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Option type 2 (optional)
          <input value={names[1]} onChange={(e) => setNames([names[0], e.target.value])} placeholder="Color" className={`${cell} mt-1`} />
        </label>
      </div>

      {rows.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-[44rem] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="pb-2 pr-2">{names[0] || 'Option 1'}</th>
                {names[1].trim() && <th className="pb-2 pr-2">{names[1]}</th>}
                <th className="pb-2 pr-2">SKU</th>
                <th className="pb-2 pr-2">Price</th>
                <th className="pb-2 pr-2">Sale price</th>
                <th className="pb-2 pr-2">Stock</th>
                <th className="pb-2 pr-2">Active</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id ?? `new-${i}`}>
                  <td className="py-1 pr-2"><input aria-label="First option value" value={r.v1} onChange={(e) => setRow(i, 'v1', e.target.value)} className={cell} /></td>
                  {names[1].trim() && <td className="py-1 pr-2"><input aria-label="Second option value" value={r.v2} onChange={(e) => setRow(i, 'v2', e.target.value)} className={cell} /></td>}
                  <td className="py-1 pr-2"><input aria-label="SKU" value={r.sku} onChange={(e) => setRow(i, 'sku', e.target.value)} className={cell} /></td>
                  <td className="py-1 pr-2"><input aria-label="Price" type="number" min="0" step="0.01" placeholder="same" value={r.price} onChange={(e) => setRow(i, 'price', e.target.value)} className={cell} /></td>
                  <td className="py-1 pr-2"><input aria-label="Sale price" type="number" min="0" step="0.01" value={r.sale_price} onChange={(e) => setRow(i, 'sale_price', e.target.value)} className={cell} /></td>
                  <td className="py-1 pr-2"><input aria-label="Stock" type="number" min="0" step="1" value={r.stock} onChange={(e) => setRow(i, 'stock', e.target.value)} className={cell} /></td>
                  <td className="py-1 pr-2 text-center"><input aria-label="Active" type="checkbox" checked={r.is_active} onChange={(e) => setRow(i, 'is_active', e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600" /></td>
                  <td className="py-1">
                    <button type="button" onClick={() => setRows((list) => list.filter((_, x) => x !== i))} aria-label="Remove option" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                      <X className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={() => setRows((list) => [...list, blankRow()])}>
          <Plus className="h-4 w-4" /> Add option
        </Button>
        <Button type="button" size="sm" loading={saving} onClick={handleSave}>Save options</Button>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Options save separately from the rest of the product. Removing an option also removes it from shoppers' carts.
      </p>
    </div>
  );
}