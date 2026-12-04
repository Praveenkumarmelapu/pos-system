import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarClock, PackageX } from 'lucide-react';
import { api } from '../services/api';

function daysLeft(dateStr) {
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
}

/** Plain list of what needs attention: expired, expiring soon, running low. */
export function StockAlertsPanel() {
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get('/reports/stock-alerts')
      .then((res) => { if (alive && res.data.success) setData(res.data.data); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  if (!data) return null;
  const { expired = [], expiringSoon = [], lowStock = [] } = data;
  if (expired.length + expiringSoon.length + lowStock.length === 0) {
    return (
      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
        All good. Nothing is expired or running low.
      </div>
    );
  }

  const Section = ({ icon: Icon, title, tone, rows, render }) => rows.length === 0 ? null : (
    <div className={`rounded-2xl border p-4 ${tone}`}>
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide mb-2">
        <Icon className="h-4 w-4" />
        <span>{title} ({rows.length})</span>
      </div>
      <ul className="space-y-1 text-xs">
        {rows.slice(0, 8).map((p) => (
          <li key={p._id} className="flex items-center justify-between gap-3">
            <span className="truncate font-semibold">{p.name}</span>
            <span className="shrink-0">{render(p)}</span>
          </li>
        ))}
      </ul>
      {rows.length > 8 && <Link to="/products" className="text-[11px] font-bold underline mt-2 inline-block">See all in Products</Link>}
    </div>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      <Section icon={PackageX} title="Expired" tone="bg-rose-50 border-rose-200 text-rose-900" rows={expired}
        render={(p) => `${Math.abs(daysLeft(p.expiryDate))} day(s) ago · ${p.stockQuantity} ${p.unit}`} />
      <Section icon={CalendarClock} title="Expiring in 30 days" tone="bg-amber-50 border-amber-200 text-amber-900" rows={expiringSoon}
        render={(p) => `${daysLeft(p.expiryDate)} day(s) · ${p.stockQuantity} ${p.unit}`} />
      <Section icon={AlertTriangle} title="Running low" tone="bg-orange-50 border-orange-200 text-orange-900" rows={lowStock}
        render={(p) => `${p.stockQuantity} ${p.unit} left`} />
    </div>
  );
}
