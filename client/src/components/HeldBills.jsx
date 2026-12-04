import React, { useState } from 'react';
import { PauseCircle, X, Play, Trash2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/formatters';

function billTotalPaise(bill) {
  const sum = (bill.items || []).reduce((acc, i) => {
    const base = Math.max(0, Math.round(i.sellingPrice * i.quantity) - Math.round((i.discountAmount || 0) * 100));
    return acc + base + Math.round((base * (i.taxRate || 0)) / 100);
  }, 0);
  return Math.max(0, sum - Math.round((bill.billDiscount || 0) * 100));
}

/** Hold the current bill and bring back parked bills. */
export function HeldBills() {
  const { items, heldBills, holdCurrent, resumeHeld, discardHeld } = useCart();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="flex items-center gap-1.5">
        {items.length > 0 && (
          <button
            type="button"
            onClick={holdCurrent}
            className="text-xs text-amber-700 font-semibold flex items-center gap-1 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 rounded-lg transition-colors"
          >
            <PauseCircle className="h-3.5 w-3.5" />
            <span>Hold</span>
          </button>
        )}
        {heldBills.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-xs text-blue-700 font-semibold flex items-center gap-1 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg transition-colors"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Held ({heldBills.length})</span>
          </button>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-3" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">Held bills</h3>
                <p className="text-[11px] text-slate-500">Tap Resume to continue a bill. Saved on this device.</p>
              </div>
              <button onClick={() => setOpen(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100">
              {heldBills.length === 0 && <p className="p-5 text-xs text-slate-500">No held bills.</p>}
              {heldBills.map((bill) => (
                <div key={bill.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-800">{formatCurrency(billTotalPaise(bill))}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {bill.items.length} item{bill.items.length === 1 ? '' : 's'}
                      {bill.customer?.name ? ` · ${bill.customer.name}` : ''}
                      {' · '}
                      {new Date(bill.savedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { resumeHeld(bill.id); setOpen(false); }}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => { if (window.confirm('Delete this held bill?')) discardHeld(bill.id); }}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                    aria-label="Delete held bill"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
