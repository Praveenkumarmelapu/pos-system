import React, { useEffect, useState, useCallback } from 'react';
import { Banknote, QrCode, CreditCard, FileText, Printer, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

function todayIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function DayClosePage() {
  const [date, setDate] = useState(todayIST());
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/reports/closing?date=${date}`);
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Could not load the report.');
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { load(); }, [load]);

  const modes = data ? [
    { label: 'Cash', icon: Banknote, row: data.cash, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'UPI', icon: QrCode, row: data.upi, tone: 'text-blue-700 bg-blue-50' },
    { label: 'Card', icon: CreditCard, row: data.card, tone: 'text-indigo-700 bg-indigo-50' },
    { label: 'Udhaar (credit)', icon: FileText, row: data.credit, tone: 'text-purple-700 bg-purple-50' }
  ] : [];

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-5 font-sans">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Day Close</h2>
          <p className="text-xs text-slate-500">Today's money at a glance. Check it against your cash drawer before you close the shop.</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="date" value={date} max={todayIST()} onChange={(e) => setDate(e.target.value || todayIST())} className="px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold" />
          <button onClick={load} className="p-2.5 border border-slate-200 bg-white rounded-xl text-slate-600" aria-label="Refresh"><RefreshCw className="h-4 w-4" /></button>
          <button onClick={() => window.print()} className="px-3 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"><Printer className="h-4 w-4" />Print</button>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {loading && !data && <p className="text-xs text-slate-500">Loading...</p>}

      {data && (
        <>
          <div className="p-5 rounded-3xl bg-blue-600 text-white">
            <p className="text-xs font-semibold opacity-80">Total sales on {data.date}</p>
            <p className="text-3xl font-extrabold mt-1">{formatCurrency(data.netSales)}</p>
            <p className="text-xs opacity-80 mt-1">{data.bills} bill{data.bills === 1 ? '' : 's'}{data.firstInvoice ? ` · ${data.firstInvoice} to ${data.lastInvoice}` : ''}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {modes.map(({ label, icon: Icon, row, tone }) => (
              <div key={label} className="p-4 rounded-2xl bg-white border border-slate-200">
                <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${tone}`}><Icon className="h-4 w-4" /></div>
                <p className="text-[11px] font-semibold text-slate-500 mt-2">{label}</p>
                <p className="text-lg font-extrabold text-slate-900">{formatCurrency(row.amount)}</p>
                <p className="text-[11px] text-slate-400">{row.count} bill{row.count === 1 ? '' : 's'}</p>
              </div>
            ))}
          </div>

          <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200">
            <p className="text-xs font-bold text-emerald-900 uppercase tracking-wide">Cash that should be in the drawer</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">{formatCurrency(data.expectedCashInDrawer)}</p>
            <p className="text-[11px] text-emerald-800 mt-1">Cash sales minus cash refunds today. Add your opening cash to compare.</p>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 text-xs space-y-1.5">
            <div className="flex justify-between"><span className="text-slate-500">Sales before refunds</span><span className="font-bold">{formatCurrency(data.grossSales)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Refunds given</span><span className="font-bold text-rose-600">- {formatCurrency(data.refundTotal)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Discounts given</span><span className="font-bold">{formatCurrency(data.discountTotal)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">GST collected</span><span className="font-bold">{formatCurrency(data.taxTotal)}</span></div>
            <div className="flex justify-between border-t border-slate-100 pt-1.5"><span className="text-slate-700 font-semibold">Estimated profit</span><span className="font-extrabold text-emerald-700">{formatCurrency(data.estimatedProfit)}</span></div>
          </div>
        </>
      )}
    </div>
  );
}
