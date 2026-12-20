import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, CircleHelp, Landmark, Plus, RefreshCw, RotateCcw, Search, WalletCards, X } from 'lucide-react';
import { accountingApi } from './api.js';
import { financialAccountOptionLabel } from './financial-account-labels.js';
import './reconciliation.css';
import './reconciliation-layout.css';

const currency = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const today = () => {
  const value = new Date();
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
};
const list = payload => payload?.data || payload || [];
const errorMessage = error => Object.values(error?.details || {}).flat()[0] || error?.message || 'Something went wrong.';

function RecordReceiptModal({ accounts, onClose, onSaved }) {
  const [form, setForm] = useState({ payment_type: '', financial_account_id: '', receipt_date: today(), amount: '', sender_name: '', external_reference: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const compatibleAccounts = useMemo(() => accounts.filter(account => ({ cash: ['cash'], e_wallet: ['e_wallet'], bank_transfer: ['bank_account', 'checking_account'] }[form.payment_type] || []).includes(account.kind)), [accounts, form.payment_type]);
  const isDeduction = Number(form.amount) < 0;
  const update = event => setForm(current => ({ ...current, [event.target.name]: event.target.value, ...(event.target.name === 'payment_type' ? { financial_account_id: '' } : {}) }));
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      await accountingApi.createUnidentifiedReceipt({ ...form, financial_account_id: Number(form.financial_account_id), amount: Number(form.amount) });
      await onSaved(); onClose();
    } catch (requestError) { setError(errorMessage(requestError)); } finally { setSaving(false); }
  };
  return <div className="modal-backdrop reconciliation-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><form className="modal unidentified-modal" onSubmit={submit}>
    <div className="modal-head"><div><p className="eyebrow">ACTUAL ACCOUNT MOVEMENT</p><h2>Record an unidentified movement</h2><p>Add money received or deducted in the real account when its source is not yet in the system.</p></div><button type="button" className="icon-button" onClick={onClose}><X size={19}/></button></div>
    <div className="provisional-notice"><AlertTriangle size={19}/><span><strong>This is temporary.</strong> Enter a positive amount for money received or a negative amount for money deducted. It stays in suspense until matched, retained as personal, or cancelled.</span></div>
    <div className="reconciliation-form-grid">
      <label>Payment type<select name="payment_type" value={form.payment_type} onChange={update} required><option value="">Select payment type</option><option value="cash">Cash</option><option value="e_wallet">E-wallet</option><option value="bank_transfer">Bank transfer</option></select></label>
      <label>Financial account<select name="financial_account_id" value={form.financial_account_id} onChange={update} required disabled={!form.payment_type}><option value="">{form.payment_type ? 'Select compatible account' : 'Choose payment type first'}</option>{compatibleAccounts.map(account => <option value={account.id} key={account.id}>{financialAccountOptionLabel(account)}</option>)}</select></label>
      <label>Amount <small>{isDeduction ? 'Deduction—the account will decrease' : 'Use a minus sign for a deduction'}</small><input name="amount" type="number" step="0.01" value={form.amount} onChange={update} placeholder="Example: 1000 or -1000" required/></label>
      <label>Movement date<input name="receipt_date" type="date" value={form.receipt_date} onChange={update} required/></label>
      <label>Sender, payee, or source <small>Optional</small><input name="sender_name" value={form.sender_name} onChange={update} maxLength="255" placeholder="Person, merchant, or unknown source"/></label>
      <label>External reference <small>Optional</small><input name="external_reference" value={form.external_reference} onChange={update} maxLength="120" placeholder="GCash, bank, or statement reference"/></label>
      <label className="wide">Notes <small>Optional</small><textarea name="notes" rows="3" value={form.notes} onChange={update} maxLength="1000" placeholder="Anything that may help identify this movement later"/></label>
    </div>
    {error && <div className="reconciliation-error"><CircleHelp size={17}/>{error}</div>}
    <div className="modal-actions"><button type="button" className="text-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? <><RefreshCw className="spin" size={15}/>Recording…</> : <><Plus size={15}/>Record movement</>}</button></div>
  </form></div>;
}

function ResolveReceiptModal({ receipt, onClose, onSaved }) {
  const [form, setForm] = useState({ resolution_type: 'customer_payment', resolution_date: today(), resolution_reference: '', resolution_reason: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError('');
    try { await accountingApi.resolveUnidentifiedReceipt(receipt.id, form); await onSaved(); onClose(); }
    catch (requestError) { setError(errorMessage(requestError)); } finally { setSaving(false); }
  };
  const matched = form.resolution_type === 'customer_payment';
  const personal = form.resolution_type === 'personal';
  const cancelled = form.resolution_type === 'cancelled';
  const isDeduction = Number(receipt.amount) < 0;
  const absoluteAmount = currency.format(Math.abs(Number(receipt.amount)));
  return <div className="modal-backdrop reconciliation-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><form className="modal unidentified-modal resolve-modal" onSubmit={submit}>
    <div className="modal-head"><div><p className="eyebrow">RESOLVE PROVISIONAL MOVEMENT</p><h2>{receipt.record_code}</h2><p>{absoluteAmount} {isDeduction ? 'deducted from' : 'received into'} {receipt.financial_account?.name}</p></div><button type="button" className="icon-button" onClick={onClose}><X size={19}/></button></div>
    <div className="resolution-choice"><label className={matched ? 'selected' : ''}><input type="radio" name="resolution_type" value="customer_payment" checked={matched} onChange={update}/><span><strong>{isDeduction ? 'Matched to payment / expense' : 'Matched to customer payment'}</strong><small>Remove this provisional movement because the real transaction is now recorded.</small></span></label><label className={personal ? 'selected personal-choice' : ''}><input type="radio" name="resolution_type" value="personal" checked={personal} onChange={update}/><span><strong>Retain as personal</strong><small>Keep this movement in the account and classify it as owner personal funds.</small></span></label><label className={cancelled ? 'selected cancel-choice' : ''}><input type="radio" name="resolution_type" value="cancelled" checked={cancelled} onChange={update}/><span><strong>Cancel incorrect entry</strong><small>Reverse it because it was duplicated or entered by mistake.</small></span></label></div>
    <div className="reconciliation-form-grid">
      <label>Reversal date<input name="resolution_date" type="date" value={form.resolution_date} onChange={update} required/></label>
      <label>{matched ? (isDeduction ? 'Payment / expense reference' : 'Customer order / payment reference') : personal ? 'Personal reference' : 'Reference'}<input name="resolution_reference" value={form.resolution_reference} onChange={update} maxLength="120" required={matched} placeholder={matched ? (isDeduction ? 'Expense, transfer, or payment reference' : 'Example: CO-10-83415') : personal ? 'Optional owner or source reference' : 'Optional reference'}/></label>
      <label className="wide">Reason<textarea name="resolution_reason" rows="3" value={form.resolution_reason} onChange={update} maxLength="255" required placeholder={matched ? (isDeduction ? 'Confirmed as a recorded payment or expense' : 'Confirmed as customer payment in POS') : personal ? 'Confirmed as an owner personal movement' : 'Duplicate or incorrect entry'}/></label>
    </div>
    <div className={`reversal-warning ${personal ? 'personal-warning' : ''}`}>{personal ? <WalletCards size={18}/> : <RotateCcw size={18}/>}<span>{personal ? (isDeduction ? `The ${absoluteAmount} deduction remains reflected in the financial account. Only its classification changes from Unidentified Deductions to Owner Personal Funds.` : `The ${absoluteAmount} stays in the financial account. Only its classification changes from Unidentified Receipts to Owner Personal Funds.`) : matched ? `This removes the ${absoluteAmount} provisional ${isDeduction ? 'deduction' : 'receipt'}. The real recorded transaction remains valid, while the reversal is kept only for audit.` : `This removes the incorrect ${isDeduction ? 'deduction and restores' : 'receipt and subtracts'} ${absoluteAmount} ${isDeduction ? 'to' : 'from'} the financial account. The reversal remains visible for audit.`}</span></div>
    {error && <div className="reconciliation-error"><CircleHelp size={17}/>{error}</div>}
    <div className="modal-actions"><button type="button" className="text-button" onClick={onClose}>Keep open</button><button className="primary-button" disabled={saving}>{saving ? 'Saving…' : matched ? 'Match & remove' : personal ? 'Retain as personal' : 'Cancel & remove'}</button></div>
  </form></div>;
}

export default function ReconciliationWorkspace() {
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({ open_amount: 0, open_received: 0, open_deducted: 0, open_count: 0, matched_amount: 0, personal_amount: 0, cancelled_amount: 0 });
  const [accounts, setAccounts] = useState([]);
  const [filters, setFilters] = useState({ status: 'open', payment_type: '', search: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [recording, setRecording] = useState(false);
  const [resolving, setResolving] = useState(null);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams(); Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
      const [receiptPayload, accountPayload] = await Promise.all([
        accountingApi.unidentifiedReceipts(`?${params.toString()}`),
        accountingApi.financialAccounts('?active=1&per_page=100'),
      ]);
      setRecords(receiptPayload.records?.data || []); setSummary(receiptPayload.summary || {});
      setAccounts(list(accountPayload).filter(account => ['cash', 'bank_account', 'checking_account', 'e_wallet'].includes(account.kind)));
    } catch (requestError) { setError(errorMessage(requestError)); } finally { setLoading(false); }
  }, [filters]);
  useEffect(() => { load(); }, [load]);
  return <main className="content inner-page reconciliation-page">
    <div className="title-row reconciliation-title"><div><p className="eyebrow">MONEY CONTROL</p><h1>Reconciliation</h1><p>Record money received or deducted in real accounts but not yet found in the system, then resolve it with a complete audit trail.</p></div><button className="primary-button" onClick={() => setRecording(true)}><Plus size={16}/>Record unidentified movement</button></div>
    <section className="reconciliation-summary"><article className="open-money"><WalletCards size={22}/><span>Net unidentified movement</span><strong>{currency.format(Number(summary.open_amount || 0))}</strong><small>{currency.format(Number(summary.open_received || 0))} received · {currency.format(Number(summary.open_deducted || 0))} deducted · {summary.open_count || 0} open</small></article><article><Check size={21}/><span>Matched transactions</span><strong>{currency.format(Number(summary.matched_amount || 0))}</strong><small>Provisional movements already reversed</small></article><article className="personal-money"><WalletCards size={21}/><span>Retained as personal</span><strong>{currency.format(Number(summary.personal_amount || 0))}</strong><small>Owner movements kept in tracked accounts</small></article><article><RotateCcw size={21}/><span>Cancelled entries</span><strong>{currency.format(Number(summary.cancelled_amount || 0))}</strong><small>Duplicates or entry mistakes reversed</small></article></section>
    <section className="panel reconciliation-list"><div className="reconciliation-toolbar"><div><h2>Unidentified movement register</h2><p>Open receipts and deductions must be investigated before period close.</p></div><div className="reconciliation-filters"><select value={filters.status} onChange={event => setFilters(current => ({ ...current, status: event.target.value }))}><option value="">All statuses</option><option value="open">Open</option><option value="matched">Matched</option><option value="personal">Personal</option><option value="cancelled">Cancelled</option></select><select value={filters.payment_type} onChange={event => setFilters(current => ({ ...current, payment_type: event.target.value }))}><option value="">All payment types</option><option value="cash">Cash</option><option value="e_wallet">E-wallet</option><option value="bank_transfer">Bank transfer</option></select><label className="reconciliation-search"><Search size={15}/><input value={filters.search} onChange={event => setFilters(current => ({ ...current, search: event.target.value }))} placeholder="Code, sender, or reference"/></label><button className="icon-button" onClick={load} title="Refresh"><RefreshCw size={17}/></button></div></div>
      {loading && <div className="reconciliation-state"><RefreshCw className="spin"/>Loading reconciliation records…</div>}
      {!loading && error && <div className="reconciliation-state error"><CircleHelp/>{error}</div>}
      {!loading && !error && records.length === 0 && <div className="reconciliation-state"><Landmark/><strong>No records in this view</strong><span>When a real receipt or deduction cannot be found in the system, record it here.</span></div>}
      {!loading && !error && records.length > 0 && <div className="reconciliation-table"><div className="reconciliation-row head"><span>Movement / source</span><span>Payment type / account</span><span>Date</span><span>Amount</span><span>Status</span><span>Action</span></div>{records.map(receipt => <div className={`reconciliation-row ${receipt.status} ${Number(receipt.amount) < 0 ? 'deduction' : 'receipt'}`} key={receipt.id}><span><strong>{receipt.record_code}</strong><small>{receipt.sender_name || 'Unknown source'}{receipt.external_reference ? ` · ${receipt.external_reference}` : ''}</small></span><span><strong>{String(receipt.payment_type || '').replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase())}</strong><small>{receipt.financial_account?.institution?.name ? `${receipt.financial_account.institution.name} · ` : ''}{receipt.financial_account?.name}</small></span><span>{new Date(`${receipt.receipt_date}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</span><span className={`receipt-amount ${Number(receipt.amount) < 0 ? 'negative' : ''}`}>{currency.format(Number(receipt.amount))}</span><span><em className={`receipt-status ${receipt.status}`}>{receipt.status}</em>{receipt.resolution_reference && <small>{receipt.resolution_reference}</small>}</span><span>{receipt.status === 'open' ? <button className="secondary-button resolve-button" onClick={() => setResolving(receipt)}>Resolve<RotateCcw size={14}/></button> : <small>{receipt.status === 'personal' ? 'Retained' : 'Reversed'}</small>}</span></div>)}</div>}
    </section>
    {recording && <RecordReceiptModal accounts={accounts} onClose={() => setRecording(false)} onSaved={load}/>} {resolving && <ResolveReceiptModal receipt={resolving} onClose={() => setResolving(null)} onSaved={load}/>} 
  </main>;
}
