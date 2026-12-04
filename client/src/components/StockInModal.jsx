import React, { useState } from 'react';
import { X, Plus, Trash2, Truck } from 'lucide-react';
import { api } from '../services/api';

const emptyRow = () => ({ productId: '', quantity: '', rate: '' });

/** Record stock received from a supplier. Adds stock and updates the buying price. */
export function StockInModal({ isOpen, onClose, products, onSaved }) {
  const [supplier, setSupplier] = useState('');
  const [invoice, setInvoice] = useState('');
  const [rows, setRows] = useState([emptyRow()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const setRow = (i, patch) => setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const items = rows
      .filter((r) => r.productId && Number(r.quantity) > 0)
      .map((r) => ({ productId: r.productId, quantityReceived: Number(r.quantity), purchaseRate: Number(r.rate) || 0 }));
    if (!supplier.trim()) return setError('Enter the supplier name.');
    if (items.length === 0) return setError('Add at least one product with a quantity.');
    setSaving(true);
    try {
      await api.post('/inventory/purchases', { supplierName: supplier.trim(), purchaseInvoiceNumber: invoice.trim(), items });
      setSupplier(''); setInvoice(''); setRows([emptyRow()]);
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-3">
      <form onSubmit={submit} className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-blue-600" />
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Stock In from supplier</h3>
              <p className="text-[11px] text-slate-500">Adds to your stock and saves the buying price</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5 space-y-3 overflow-y-auto">
          {error && <p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier name *</label>
              <input value={supplier} onChange={(e) => setSupplier(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice no. (optional)</label>
              <input value={invoice} onChange={(e) => setInvoice(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs" />
            </div>
          </div>
          <div className="space-y-2">
            {rows.map((row, i) => (
              <div key={i} className="grid grid-cols-[1fr_70px_80px_28px] gap-2 items-center">
                <select value={row.productId} onChange={(e) => {
                  const p = products.find((x) => x._id === e.target.value);
                  setRow(i, { productId: e.target.value, rate: row.rate || (p ? String((p.purchasePrice || 0) / 100) : '') });
                }} className="px-2 py-2 border border-slate-300 rounded-xl text-xs min-w-0">
                  <option value="">Choose product</option>
                  {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                </select>
                <input type="number" min="0" step="any" placeholder="Qty" value={row.quantity} onChange={(e) => setRow(i, { quantity: e.target.value })} className="px-2 py-2 border border-slate-300 rounded-xl text-xs" />
                <input type="number" min="0" step="any" placeholder="Rate ₹" value={row.rate} onChange={(e) => setRow(i, { rate: e.target.value })} className="px-2 py-2 border border-slate-300 rounded-xl text-xs" />
                <button type="button" onClick={() => setRows((prev) => prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev)} className="text-rose-600" aria-label="Remove row"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setRows((prev) => [...prev, emptyRow()])} className="text-xs font-bold text-blue-600 flex items-center gap-1">
            <Plus className="h-3.5 w-3.5" /> Add another product
          </button>
        </div>
        <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">{saving ? 'Saving...' : 'Save stock in'}</button>
        </div>
      </form>
    </div>
  );
}
