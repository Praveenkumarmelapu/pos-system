import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

function istDate(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

const RANGES = [
  { id: 'today', label: 'Today', from: () => istDate(0) },
  { id: '7', label: 'Last 7 days', from: () => istDate(-6) },
  { id: '30', label: 'Last 30 days', from: () => istDate(-29) }
];

function Table({ rows, nameKey, showCategory }) {
  if (rows.length === 0) return <p className="p-5 text-xs text-slate-500">No sales in this period.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-left">
        <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
          <tr>
            <th className="px-4 py-2">{showCategory ? 'Product' : 'Category'}</th>
            <th className="px-3 py-2 text-right">Sold</th>
            <th className="px-3 py-2 text-right">Sales</th>
            <th className="px-3 py-2 text-right">Profit</th>
            <th className="px-3 py-2 text-right">Margin</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.productId || r.category}>
              <td className="px-4 py-2 font-semibold text-slate-800">
                {r[nameKey]}
                {showCategory && <span className="block text-[10px] font-normal text-slate-400">{r.category}</span>}
              </td>
              <td className="px-3 py-2 text-right">{r.quantity}{r.unit ? ` ${r.unit}` : ''}</td>
              <td className="px-3 py-2 text-right font-semibold">{formatCurrency(r.revenue)}</td>
              <td className={`px-3 py-2 text-right font-semibold ${r.profit < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{formatCurrency(r.profit)}</td>
              <td className="px-3 py-2 text-right">{r.marginPercent}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SalesInsightsPage() {
  const [range, setRange] = useState('7');
  const [view, setView] = useState('products');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const from = RANGES.find((r) => r.id === range).from();
    try {
      const res = await api.get(`/reports/product-sales?from=${from}&to=${istDate(0)}`);
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Could not load the report.');
    }
  }, [range]);

  useEffect(() => { load(); }, [load]);

  const totalRevenue = data?.products.reduce((s, p) => s + p.revenue, 0) || 0;
  const totalProfit = data?.products.reduce((s, p) => s + p.profit, 0) || 0;

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5 font-sans">
      <div>
        <h2 className="text-xl font-bold text-slate-900">What is selling</h2>
        <p className="text-xs text-slate-500">Best sellers and how much you earn on each. Sales are before GST. Refunds are not subtracted here.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <button key={r.id} onClick={() => setRange(r.id)} className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${range === r.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'}`}>{r.label}</button>
        ))}
      </div>

      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-slate-200"><p className="text-[11px] text-slate-500 font-semibold">Sales</p><p className="text-xl font-extrabold">{formatCurrency(totalRevenue)}</p></div>
            <div className="p-4 rounded-2xl bg-white border border-slate-200"><p className="text-[11px] text-slate-500 font-semibold">Profit</p><p className="text-xl font-extrabold text-emerald-700">{formatCurrency(totalProfit)}</p></div>
          </div>
          <div className="flex gap-2">
            {[['products', 'By product'], ['categories', 'By category']].map(([id, label]) => (
              <button key={id} onClick={() => setView(id)} className={`px-3.5 py-2 rounded-xl text-xs font-bold ${view === id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>{label}</button>
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            {view === 'products'
              ? <Table rows={data.products} nameKey="name" showCategory />
              : <Table rows={data.categories} nameKey="category" />}
          </div>
          <p className="text-[11px] text-slate-400">Profit uses the buying price saved on each product at the time of sale. Products with buying price 0 show 100% margin, so keep buying prices filled in.</p>
        </>
      )}
    </div>
  );
}
