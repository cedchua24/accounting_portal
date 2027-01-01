import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { accountingApi } from './api.js';
import { AppLink, pagePath } from './navigation.jsx';
import { financialAccountOptionLabel } from './financial-account-labels.js';
import './customer-credit.css';

const events = { added: 'Credit added', applied: 'Credit applied', voided: 'Receipt voided' };
const money = (amount, currency) => new Intl.NumberFormat('en-PH', {
  style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 4,
}).format(Number(amount));
const dateFormat = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });

function creditMovementsPath(branch) {
  const path = pagePath('customer-credit-movements');
  return branch ? `${path}?${new URLSearchParams({ branch_id: branch })}` : path;
}

export function CustomerCreditPaymentMethodsPage() {
  const [paymentMethod, setPaymentMethod] = useState(() => new URLSearchParams(window.location.search).get('payment_method') ?? '');
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    accountingApi.customerCreditPaymentMethods()
      .then(response => { if (current) setResult(response); })
      .catch(requestError => { if (current) setError(requestError.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [refresh]);

  const rows = result?.data ?? [];
  const paymentMethods = [...new Set([...rows.map(row => row.payment_method), paymentMethod].filter(Boolean))].sort();
  const visibleRows = paymentMethod ? rows.filter(row => row.payment_method === paymentMethod) : rows;
  const filteredTotals = new Map();
  if (paymentMethod) {
    for (const { currency, available } of visibleRows) {
      filteredTotals.set(currency, (filteredTotals.get(currency) ?? 0) + Math.round(Number(available) * 10000));
    }
  }
  const totals = paymentMethod
    ? Array.from(filteredTotals, ([currency, amount]) => ({ currency, available: amount / 10000 }))
    : (result?.totals ?? []);

  return <main className="content inner-page customer-credit-page">
    <div className="title-row">
      <div>
        <h1>Credit by payment method</h1>
        <p>Unused customer credit by the account that received the original payment.</p>
      </div>
      <div className="credit-title-actions">
        <AppLink href={pagePath('customer-credit-movements')} className="secondary-button">All credit movements <ChevronRight size={14}/></AppLink>
        <button type="button" className="secondary-button" disabled={loading} onClick={() => setRefresh(value => value + 1)}>
          <RefreshCw size={16}/> Refresh
        </button>
      </div>
    </div>
    <section className="panel">
      <div className="credit-toolbar">
        <label>Payment method<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}>
          <option value="">All payment methods</option>
          {paymentMethods.map(method => <option key={method} value={method}>{method}</option>)}
        </select></label>
        {!loading && !error && result && <div className="credit-total">
          <span>Total available credit</span>
          <strong>{totals.length
            ? totals.map(total => money(total.available, total.currency)).join(' · ')
            : money(0, 'PHP')}</strong>
        </div>}
      </div>
      {error ? <p className="credit-state" role="alert">{error}</p>
        : loading ? <p className="credit-state" role="status">Loading credit by payment method…</p>
        : !visibleRows.length ? <p className="credit-state">No customer credit has been funded for this selection.</p>
        : <div className="customer-credit-scroll"><table className="customer-credit-table">
          <thead><tr><th>Receiving account</th><th>Payment method</th><th>Available credit</th><th>History</th></tr></thead>
          <tbody>{visibleRows.map(row => {
            const account = row.financial_account?.id ?? (row.mixed_accounts ? 'mixed' : 'unknown');
            const params = new URLSearchParams({ account, currency: row.currency, payment_method: row.payment_method });
            if (paymentMethod) params.set('filter_method', paymentMethod);
            return <tr key={`${row.currency}-${row.payment_method}-${account}`}>
            <th scope="row">{row.financial_account ? financialAccountOptionLabel(row.financial_account)
              : row.mixed_accounts ? 'Multiple accounts' : 'Unknown account'}</th>
            <td>{row.payment_method}</td>
            <td><strong>{money(row.available, row.currency)}</strong></td>
            <td><AppLink href={`${pagePath('customer-credit-payment-method-history')}?${params}`} className="secondary-button">
              View history <ChevronRight size={14}/>
            </AppLink></td>
          </tr>;
          })}</tbody>
        </table></div>}
    </section>
  </main>;
}

export function CustomerCreditPaymentMethodHistoryPage() {
  const query = new URLSearchParams(window.location.search);
  const account = query.get('account') || '';
  const currency = query.get('currency') || '';
  const paymentMethod = query.get('payment_method') || '';
  const branch = query.get('branch_id') || '';
  const validSelection = /^(?:[1-9][0-9]*|mixed|unknown)$/.test(account) && /^[A-Z]{3}$/.test(currency) && Boolean(paymentMethod);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!validSelection) return;
    let current = true;
    const params = new URLSearchParams({ account, currency, payment_method: paymentMethod, page: String(page) });
    if (branch) params.set('branch_id', branch);
    setLoading(true);
    setError('');
    accountingApi.customerCreditPaymentMethodHistory(params)
      .then(response => { if (current) setResult(response); })
      .catch(requestError => { if (current) setError(requestError.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [account, currency, paymentMethod, branch, page, validSelection]);

  const backParams = new URLSearchParams();
  if (query.get('filter_method')) backParams.set('payment_method', query.get('filter_method'));
  const backPath = pagePath('customer-credit-payment-methods') + (backParams.size ? `?${backParams}` : '');
  const accountName = result?.financial_account ? financialAccountOptionLabel(result.financial_account)
    : account === 'mixed' ? 'Multiple accounts' : account === 'unknown' ? 'Unknown account' : '';

  return <main className="content inner-page customer-credit-page">
    <div className="title-row"><div>
      <AppLink href={backPath} className="back-button"><ArrowLeft size={16}/> Credit by payment method</AppLink>
      <h1>Receiving account history</h1>
      {validSelection && <p>{[accountName, paymentMethod].filter(Boolean).join(' · ')}</p>}
    </div><AppLink href={creditMovementsPath(branch)} className="secondary-button">All credit movements <ChevronRight size={14}/></AppLink></div>
    <section className="panel credit-history">
      {!loading && !error && result && <div className="credit-toolbar">
        <div className="credit-total"><span>Available credit</span><strong>{money(result.balance, currency)}</strong></div>
      </div>}
      {!validSelection ? <p className="credit-state">Select an account from the credit report to view its history.</p>
        : error ? <p className="credit-state" role="alert">{error}</p>
        : loading ? <p className="credit-state" role="status">Loading receiving account history…</p>
        : !result.data.length ? <p className="credit-state">No credit movements match this selection.</p>
        : <div className="customer-credit-scroll"><table className="customer-credit-table">
          <thead><tr><th>Date</th><th>Customer</th><th>Branch</th><th>Order</th><th>Activity</th><th>Credit change</th></tr></thead>
          <tbody>{result.data.map(entry => <tr key={entry.id}>
            <td>{dateFormat.format(new Date(`${entry.date}T00:00:00`))}</td>
            <th scope="row">{entry.customer || '—'}</th>
            <td>{entry.branch || '—'}</td>
            <td>{entry.order || '—'}</td>
            <td>{events[entry.event]}</td>
            <td className={entry.event === 'added' ? 'credit-increase' : 'credit-decrease'}>
              {entry.event === 'added' && '+'}{money(entry.amount, currency)}
            </td>
          </tr>)}</tbody>
        </table></div>}
      {!loading && !error && result && <CreditPagination page={page} lastPage={result.last_page} changePage={setPage}/>}
    </section>
    {!loading && !error && result?.data.length > 0 && <p className="credit-history-note">
      Credit use is attributed to the oldest posted funding within each customer, branch, and currency.
    </p>}
  </main>;
}

export function CustomerCreditMovementsPage() {
  const [branches, setBranches] = useState([]);
  const [branch, setBranch] = useState(() => new URLSearchParams(window.location.search).get('branch_id') ?? '');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    accountingApi.branchList().then(response => {
      if (current) setBranches(Array.isArray(response) ? response : response.data || []);
    }).catch(() => {});
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    const params = new URLSearchParams({ page: String(page) });
    if (branch) params.set('branch_id', branch);
    setLoading(true);
    setError('');
    accountingApi.customerCreditMovements(params)
      .then(response => { if (current) setResult(response); })
      .catch(requestError => { if (current) setError(requestError.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [branch, page]);

  return <main className="content inner-page customer-credit-page">
    <div className="title-row"><div>
      <AppLink href={pagePath('customer-credit-payment-methods')} className="back-button"><ArrowLeft size={16}/> Credit by payment method</AppLink>
      <h1>All credit movements</h1>
    </div></div>
    <section className="panel credit-history">
      <div className="credit-toolbar">
        <label>Branch<select value={branch} onChange={event => { setBranch(event.target.value); setPage(1); }}>
          <option value="">All branches</option>
          {branches.map(item => <option key={item.id} value={item.id}>{item.display_name || item.name}</option>)}
        </select></label>
      </div>
      {error ? <p className="credit-state" role="alert">{error}</p>
        : loading ? <p className="credit-state" role="status">Loading credit movements…</p>
        : !result?.data.length ? <p className="credit-state">No credit movements match this branch selection.</p>
        : <div className="customer-credit-scroll"><table className="customer-credit-table">
          <thead><tr><th>Date</th><th>Activity</th><th>Customer</th><th>Branch</th><th>Order</th><th>Payment method</th><th>Credit change</th></tr></thead>
          <tbody>{result.data.map(entry => <tr key={entry.id}>
            <td>{dateFormat.format(new Date(`${entry.date}T00:00:00`))}</td>
            <td>{events[entry.event]}</td>
            <th scope="row">{entry.customer || '—'}</th>
            <td>{entry.branch || '—'}</td>
            <td>{entry.order || '—'}</td>
            <td>{entry.payment_method}</td>
            <td className={entry.event === 'added' ? 'credit-increase' : 'credit-decrease'}>
              {entry.event === 'added' && '+'}{money(entry.amount, entry.currency)}
            </td>
          </tr>)}</tbody>
        </table></div>}
      {!loading && !error && result && <CreditPagination page={page} lastPage={result.last_page} changePage={setPage}/>}
    </section>
  </main>;
}

function CreditPagination({ page, lastPage, changePage }) {
  if (lastPage <= 1) return null;

  return <div className="credit-pagination">
    <button type="button" className="secondary-button" disabled={page === 1} onClick={() => changePage(page - 1)}>Previous</button>
    <span>Page {page} of {lastPage}</span>
    <button type="button" className="secondary-button" disabled={page >= lastPage} onClick={() => changePage(page + 1)}>Next</button>
  </div>;
}

export function CustomerCreditHistoryPage() {
  const wallet = new URLSearchParams(window.location.search);
  const customerId = wallet.get('customer_id') || '';
  const branchId = wallet.get('branch_id') || '';
  const currency = wallet.get('currency') || '';
  const validWallet = /^[1-9]\d*$/.test(customerId) && /^[1-9]\d*$/.test(branchId) && /^[A-Z]{3}$/.test(currency);
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!validWallet) return;
    let current = true;
    setLoading(true);
    setError('');
    const params = new URLSearchParams({
      customer_id: customerId, branch_id: branchId, currency, page: String(page), per_page: '25',
    });
    accountingApi.customerCreditHistory(params)
      .then(response => { if (current) setResult(response); })
      .catch(requestError => { if (current) setError(requestError.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [customerId, branchId, currency, validWallet, page, refresh]);

  return <main className="content inner-page customer-credit-page">
    <div className="title-row">
      <div>
        <AppLink href={pagePath('customer-credit')} className="back-button"><ArrowLeft size={16}/> Customer credit</AppLink>
        <h1>Credit history</h1>
        {result?.customer && <p>{result.customer} · {result.branch}</p>}
      </div>
      <button type="button" className="secondary-button" disabled={loading || !validWallet} onClick={() => setRefresh(value => value + 1)}>
        <RefreshCw size={16}/> Refresh
      </button>
    </div>
    <section className="panel credit-history">
    {result && !error && <div className="credit-toolbar">
      <div className="credit-total"><span>Current available balance</span><strong>{money(result.balance, currency)}</strong></div>
    </div>}
    {!validWallet ? <p className="credit-state">Select a customer from the credit list to view their history.</p>
      : error ? <p className="credit-state" role="alert">{error}</p>
      : loading ? <p className="credit-state" role="status">Loading credit history…</p>
      : result.data.length === 0 ? <p className="credit-state">No credit activity on this page.</p>
      : <div className="customer-credit-scroll">
        <table className="customer-credit-table">
          <thead><tr><th>Date</th><th>Activity</th><th>Order</th><th>Payment method</th><th>Change</th><th>Balance after</th></tr></thead>
          <tbody>{result.data.map(entry => <tr key={entry.id}>
            <td>{dateFormat.format(new Date(`${entry.date}T00:00:00`))}</td>
            <td>{events[entry.event]}</td>
            <td>{entry.order || '—'}</td>
            <td>{entry.payment_methods.join(', ') || '—'}</td>
            <td className={entry.event === 'added' ? 'credit-increase' : 'credit-decrease'}>
              {entry.event === 'added' && '+'}{money(entry.amount, currency)}
            </td>
            <td><strong>{money(entry.balance, currency)}</strong></td>
          </tr>)}</tbody>
        </table>
      </div>}
    {!loading && !error && result && <CreditPagination page={page} lastPage={result.last_page} changePage={setPage}/>}
    </section>
  </main>;
}

export default function CustomerCreditPage() {
  const [branches, setBranches] = useState([]);
  const [branch, setBranch] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    accountingApi.branchList().then(response => {
      if (current) setBranches(Array.isArray(response) ? response : response.data || []);
    }).catch(() => {});
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page) });
    if (branch) params.set('branch_id', branch);
    if (search.trim()) params.set('search', search.trim());
    const timer = window.setTimeout(() => {
      accountingApi.customerCredits(params)
        .then(response => { if (current) setResult(response); })
        .catch(requestError => { if (current) setError(requestError.message); })
        .finally(() => { if (current) setLoading(false); });
    }, search.trim() ? 250 : 0);
    return () => { current = false; window.clearTimeout(timer); };
  }, [branch, search, page, refresh]);

  function changeFilter(setFilter, value) {
    setFilter(value);
    setPage(1);
  }

  return <main className="content inner-page customer-credit-page">
    <div className="title-row">
      <div><h1>Customer credit</h1><p>Available credit and payment history by customer and branch.</p></div>
      <button type="button" className="secondary-button" disabled={loading} onClick={() => setRefresh(value => value + 1)}>
        <RefreshCw size={16}/> Refresh
      </button>
    </div>
    <section className="panel">
      <div className="credit-toolbar">
        <label>Customer<input type="search" placeholder="Search customer name" maxLength={120} value={search}
          onChange={event => changeFilter(setSearch, event.target.value)}/></label>
        <label>Branch<select value={branch} onChange={event => changeFilter(setBranch, event.target.value)}>
          <option value="">All branches</option>
          {branches.map(item => <option key={item.id} value={item.id}>{item.display_name || item.name}</option>)}
        </select></label>
        {!loading && !error && result?.totals.length > 0 && <div className="credit-total">
          <span>Total available credit</span>
          <strong>{result.totals.map(total => money(total.balance, total.currency)).join(' · ')}</strong>
        </div>}
      </div>
      {error ? <p className="credit-state" role="alert">{error}</p>
        : loading ? <p className="credit-state" role="status">Loading customer credit…</p>
        : !result?.data.length ? <p className="credit-state">No customer credit activity matches these filters.</p>
        : <div className="customer-credit-scroll"><table className="customer-credit-table">
          <thead><tr><th>Customer</th><th>Branch</th><th>Available balance</th><th>History</th></tr></thead>
          <tbody>{result.data.map(account => {
            const key = `${account.customer_id}-${account.branch_id}-${account.currency}`;
            const query = new URLSearchParams({ customer_id: account.customer_id, branch_id: account.branch_id, currency: account.currency });
            return <tr key={key}>
                <th scope="row">{account.customer}</th><td>{account.branch}</td>
                <td><strong>{money(account.balance, account.currency)}</strong></td>
                <td>
                  <AppLink href={`${pagePath('customer-credit-history')}?${query}`} className="secondary-button">
                    View history <ChevronRight size={14}/>
                  </AppLink>
                </td>
              </tr>;
          })}</tbody>
        </table></div>}
      {!loading && !error && result && <CreditPagination page={page} lastPage={result.last_page} changePage={setPage}/>}
    </section>
  </main>;
}
