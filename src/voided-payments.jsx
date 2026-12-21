import React, { useEffect, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronUp, CircleHelp, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { accountingApi } from './api.js';
import './voided-payments.css';

const localDate = date => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const money = (value, currency = 'PHP') => new Intl.NumberFormat('en-PH', {
  style: 'currency', currency, maximumFractionDigits: 2,
}).format(Number(value || 0));

const displayDate = value => {
  if (!value) return '—';
  const date = new Date(String(value).includes('T') ? value : `${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric',
  }).format(date);
};

const records = payload => Array.isArray(payload) ? payload : payload?.data || [];

const paymentTitle = payment => {
  if (payment.type === 'customer') return 'Customer payment reversal';
  if (payment.type === 'purchase_order') return 'Supplier payment reversal';
  if (payment.type === 'expense') return 'Expense payment reversal';
  return 'Direct payment reversal';
};

const paymentReference = payment => payment.record_code
  || payment.purchase_order?.number
  || payment.sales_invoice?.number
  || payment.expense?.number
  || payment.number
  || `PAY-${payment.id}`;

export default function VoidedPaymentsPage() {
  const now = new Date();
  const [filters, setFilters] = useState({
    date_from: localDate(new Date(now.getFullYear(), now.getMonth(), 1)),
    date_to: localDate(now), branch_id: '', direction: '', search: '',
  });
  const [branches, setBranches] = useState([]);
  const [payload, setPayload] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    let current = true;
    accountingApi.branchList('?active=1')
      .then(response => current && setBranches(records(response)))
      .catch(() => current && setBranches([]));
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        date_from: filters.date_from, date_to: filters.date_to,
        page: String(page), per_page: '20',
      });
      if (filters.branch_id) params.set('branch_id', filters.branch_id);
      if (filters.direction) params.set('direction', filters.direction);
      if (filters.search.trim()) params.set('search', filters.search.trim());
      setLoading(true);
      setError('');
      accountingApi.voidedPayments(`?${params.toString()}`)
        .then(response => current && setPayload(response))
        .catch(requestError => current && setError(requestError.message || 'Voided payments could not be loaded.'))
        .finally(() => current && setLoading(false));
    }, filters.search.trim() ? 250 : 0);
    return () => { current = false; window.clearTimeout(timer); };
  }, [filters, page, refreshKey]);

  const update = event => {
    const { name, value } = event.target;
    setFilters(current => ({ ...current, [name]: value }));
    setPage(1);
  };
  const summary = payload?.summary || {};
  const payments = records(payload);
  const currentPage = Number(payload?.current_page || page);
  const lastPage = Number(payload?.last_page || 1);

  return <main className="content inner-page voided-payments-page">
    <div className="title-row"><div><p className="eyebrow">CASH FLOW</p><h1>Voided payments</h1><p>Track every reversed collection and payment, including its financial-account effect and reversal journal.</p></div><button type="button" className="secondary-button" onClick={() => setRefreshKey(value => value + 1)} disabled={loading}><RefreshCw className={loading ? 'spin' : ''} size={16}/>Refresh</button></div>

    <section className="voided-summary">
      <article className="featured"><span>Total reversed</span><strong>{money(summary.total_reversed)}</strong><small>{summary.transaction_count || 0} voided payment{Number(summary.transaction_count) === 1 ? '' : 's'}</small></article>
      <article className="removed"><span>Money removed</span><strong>−{money(summary.money_removed)}</strong><small>Previously received collections reversed</small></article>
      <article className="restored"><span>Money restored</span><strong>+{money(summary.money_restored)}</strong><small>Previously released payments reversed</small></article>
    </section>

    <section className="panel voided-panel">
      <div className="voided-toolbar">
        <label>Branch<select name="branch_id" value={filters.branch_id} onChange={update}><option value="">All branches</option>{branches.map(branch => <option key={branch.id} value={branch.id}>{branch.display_name || branch.name}</option>)}</select></label>
        <label>Reversal type<select name="direction" value={filters.direction} onChange={update}><option value="">All reversals</option><option value="inflow">Collections reversed</option><option value="outflow">Payments reversed</option></select></label>
        <label>Voided from<input name="date_from" type="date" value={filters.date_from} max={filters.date_to} onChange={update}/></label>
        <label>Voided to<input name="date_to" type="date" value={filters.date_to} min={filters.date_from} onChange={update}/></label>
        <label className="voided-search"><Search size={15}/><input name="search" value={filters.search} onChange={update} placeholder="Payment, account, party, reason…"/></label>
      </div>

      {loading && !payload && <div className="voided-state"><RefreshCw className="spin" size={22}/><strong>Loading reversals…</strong></div>}
      {!loading && error && <div className="voided-state error"><CircleHelp size={23}/><strong>Voided payments could not be loaded</strong><span>{error}</span></div>}
      {!error && payload && <>
        <div className="voided-table">
          <div className="voided-row head"><span>Voided / original date</span><span>Payment / party</span><span>Branch</span><span>Account / method</span><span>Reason / user</span><span>Reversal effect</span><span/></div>
          {payments.map(payment => {
            const line = payment.lines?.[0];
            const isRemoved = payment.direction === 'inflow';
            const party = payment.counterparty?.name || payment.sales_invoice?.customer?.name || payment.purchase_order?.supplier?.name || '—';
            const reversal = payment.journal_entries?.[0];
            const isExpanded = expanded === payment.id;
            return <React.Fragment key={payment.id}>
              <div className={`voided-row ${isRemoved ? 'money-removed' : 'money-restored'}`}>
                <span><strong>{displayDate(payment.voided_at)}</strong><small>Original: {displayDate(payment.payment_date)}</small></span>
                <span><strong>{paymentTitle(payment)}</strong><small>{paymentReference(payment)}</small><small>{party}</small></span>
                <span><strong>{payment.branch?.display_name || payment.branch?.name || 'Company-wide'}</strong><small>{payment.branch?.code || ''}</small></span>
                <span><strong>{line?.financial_account?.name || '—'}</strong><small>{[line?.payment_method?.name, line?.financial_account?.masked_account_number].filter(Boolean).join(' · ') || '—'}</small></span>
                <span><strong>{payment.void_reason || 'No reason provided'}</strong><small>{payment.voided_by?.name ? `Voided by ${payment.voided_by.name}` : 'Voiding user unavailable'}</small></span>
                <span className="effect"><strong>{isRemoved ? '−' : '+'}{money(payment.amount, payment.currency || 'PHP')}</strong><small>{isRemoved ? 'Removed from account' : 'Restored to account'}</small></span>
                <span><button type="button" className="view-reversal" onClick={() => setExpanded(isExpanded ? null : payment.id)}>{isExpanded ? <ChevronUp size={15}/> : <ChevronDown size={15}/>}Journal</button></span>
              </div>
              {isExpanded && <div className="reversal-audit"><div><span>Reversal journal</span><strong>{reversal?.number || '—'}</strong></div><div><span>Original payment</span><strong>{payment.number || paymentReference(payment)}</strong></div><div className="reversal-lines"><span>Journal lines</span>{(reversal?.lines || []).map((journalLine, index) => <p key={journalLine.id || index}><b>{journalLine.chart_account?.code || ''} {journalLine.chart_account?.name || `Line ${index + 1}`}</b><em>Debit {money(journalLine.debit, payment.currency)} · Credit {money(journalLine.credit, payment.currency)}</em></p>)}</div></div>}
            </React.Fragment>;
          })}
        </div>
        {payments.length === 0 && <div className="voided-state"><RotateCcw size={24}/><strong>No voided payments found</strong><span>Try another reversal date range, branch, or search term.</span></div>}
        {lastPage > 1 && <div className="transfer-pagination"><button className="secondary-button" disabled={currentPage <= 1 || loading} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button><span>Page {currentPage} of {lastPage}</span><button className="secondary-button" disabled={currentPage >= lastPage || loading} onClick={() => setPage(value => Math.min(lastPage, value + 1))}>Next</button></div>}
      </>}
    </section>
  </main>;
}
