import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2, CircleHelp, CreditCard, RefreshCw, Search, Truck, X,
} from 'lucide-react';
import { accountingApi } from './api.js';
import { financialAccountOptionLabel } from './financial-account-labels.js';
import './delivery-payment-destination.css';

const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 2,
});

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const records = payload => Array.isArray(payload) ? payload : payload?.data || [];

async function loadAll(loadPage) {
  const first = await loadPage(1);
  if (Array.isArray(first)) return first;
  const result = [...records(first)];
  const lastPage = Number(first?.last_page || 1);
  for (let page = 2; page <= lastPage; page += 1) result.push(...records(await loadPage(page)));
  return result;
}

const remainingAmount = allocation => Math.max(
  0,
  Number(allocation.amount || 0) - Number(allocation.settled_amount || 0),
);

const displayDate = value => {
  if (!value) return '—';
  const date = new Date(String(value).includes('T') ? value : `${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric',
  }).format(date);
};

const humanize = value => String(value || '').replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());

const providerPayoutMethodTypes = ['cash', 'e_wallet', 'bank_transfer'];
const providerPayoutMethodLabel = type => ({
  cash: 'Cash',
  e_wallet: 'E-wallet',
  bank_transfer: 'Bank transfer',
}[type] || humanize(type));

function ProviderPaymentModal({ allocation, close, paid }) {
  const remaining = remainingAmount(allocation);
  const [options, setOptions] = useState({ payment_methods: [], financial_accounts: [] });
  const [institutions, setInstitutions] = useState([]);
  const [form, setForm] = useState({
    payment_method_id: '', financial_account_id: '', amount: String(remaining),
    include_transaction_fee: false, transaction_fee: '',
    payment_date: today(), reference: '', notes: '',
    recipient_name: allocation.provider_name || '', destination_institution: '',
    destination_account_name: '', destination_account_identifier: '',
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setLoading(true);
    Promise.all([
      accountingApi.customerPaymentExcessSettlementOptions(allocation.id),
      accountingApi.financialInstitutions('?active=1'),
    ])
      .then(([response, institutionResponse]) => {
        if (!current) return;
        setOptions({
          payment_methods: (response?.payment_methods || []).filter(method => providerPayoutMethodTypes.includes(method.type)),
          financial_accounts: response?.financial_accounts || [],
        });
        setInstitutions(records(institutionResponse));
      })
      .catch(requestError => current && setError(requestError.message || 'Payment options could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [allocation.id]);

  const selectedMethod = options.payment_methods.find(method => String(method.id) === String(form.payment_method_id));
  const compatibleKinds = selectedMethod?.compatible_funding_account_kinds || [];
  const requiresExternalAccount = Boolean(selectedMethod && selectedMethod.type !== 'cash');
  const destinationInstitutions = institutions.filter(institution => institution.type !== 'cash');
  const compatibleAccounts = options.financial_accounts.filter(account => (
    compatibleKinds.length === 0 || compatibleKinds.includes(account.kind)
  ));

  const chooseMethod = value => setForm(current => ({
    ...current,
    payment_method_id: value,
    financial_account_id: '',
    destination_institution: '',
  }));

  const submit = async event => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await accountingApi.settleCustomerPaymentExcessAllocation(allocation.id, {
        financial_account_id: Number(form.financial_account_id),
        payment_method_id: Number(form.payment_method_id),
        amount: Number(form.amount),
        transaction_fee: form.include_transaction_fee ? Number(form.transaction_fee || 0) : 0,
        payment_date: form.payment_date,
        reference: form.reference || null,
        notes: form.notes || null,
        recipient_name: form.recipient_name,
        destination_institution: requiresExternalAccount ? form.destination_institution : null,
        destination_account_name: requiresExternalAccount ? form.destination_account_name : null,
        destination_account_identifier: requiresExternalAccount ? form.destination_account_identifier : null,
      });
      paid();
    } catch (requestError) {
      setError(requestError.message || 'Provider payment could not be recorded.');
    } finally {
      setSubmitting(false);
    }
  };

  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && close()}>
    <section className="modal delivery-payment-modal" role="dialog" aria-modal="true" aria-labelledby="delivery-payment-title">
      <div className="modal-head">
        <div><p className="eyebrow">DELIVERY PROVIDER PAYOUT</p><h2 id="delivery-payment-title">Pay {allocation.provider_name || 'delivery provider'}</h2><div className="delivery-payment-heading-summary"><span>{allocation.sales_invoice?.number || `Order ${allocation.sales_invoice_id}`}</span><strong>{peso.format(remaining)} outstanding</strong></div></div>
        <button type="button" className="icon-button" onClick={close} aria-label="Close"><X size={18}/></button>
      </div>
      <form onSubmit={submit}>
        <div className="delivery-payment-section delivery-payment-from">
          <div className="delivery-payment-section-title"><span>FROM</span><strong>Our financial account</strong><small>Select how company money will be released.</small></div>
          <div className="delivery-payment-grid">
            <label>Payment method<select value={form.payment_method_id} onChange={event => chooseMethod(event.target.value)} disabled={loading} required><option value="">{loading ? 'Loading methods…' : 'Select Cash, E-wallet, or Bank transfer'}</option>{options.payment_methods.map(method => <option key={method.id} value={method.id}>{providerPayoutMethodLabel(method.type)}</option>)}</select></label>
            <label>Pay from account<select value={form.financial_account_id} onChange={event => setForm(current => ({ ...current, financial_account_id: event.target.value }))} disabled={!form.payment_method_id || loading} required><option value="">{!form.payment_method_id ? 'Choose payment method first' : compatibleAccounts.length ? 'Select financial account' : 'No compatible accounts'}</option>{compatibleAccounts.map(account => <option key={account.id} value={account.id}>{financialAccountOptionLabel(account, { includeBalance: true, balance: 'current' })}</option>)}</select></label>
          </div>
        </div>
        <div className="delivery-payment-section delivery-payment-to">
          <div className="delivery-payment-section-title"><span>TO</span><strong>External provider details</strong><small>Record exactly who receives the Lalamove payout.</small></div>
          <div className="delivery-payment-grid">
            <label>Recipient / provider <small>Fixed from payable</small><input className="delivery-fixed-provider" value={form.recipient_name} disabled aria-disabled="true"/></label>
            {requiresExternalAccount && <label>Financial institution<select value={form.destination_institution} onChange={event => setForm(current => ({ ...current, destination_institution: event.target.value }))} required><option value="">Select financial institution</option>{destinationInstitutions.map(institution => <option key={institution.id} value={institution.name}>{institution.name}</option>)}</select></label>}
            {requiresExternalAccount && <label>Account name<input value={form.destination_account_name} onChange={event => setForm(current => ({ ...current, destination_account_name: event.target.value }))} placeholder="Registered account name" required/></label>}
            {requiresExternalAccount && <label>Account number<input value={form.destination_account_identifier} onChange={event => setForm(current => ({ ...current, destination_account_identifier: event.target.value }))} placeholder="Enter account number" required/></label>}
            {selectedMethod?.type === 'cash' && <div className="delivery-cash-destination"><Truck size={16}/><span>Cash will be released directly to the provider or rider named above.</span></div>}
          </div>
        </div>
        <div className="delivery-payment-section delivery-payment-details">
          <div className="delivery-payment-section-title"><span>PAYMENT</span><strong>Transaction details</strong><small>Complete the amount, date, and external proof.</small></div>
          <div className="delivery-payment-grid">
            <label>Amount<input type="number" min="0.0001" max={remaining} step="0.0001" value={form.amount} onChange={event => setForm(current => ({ ...current, amount: event.target.value }))} required/></label>
            <label className="delivery-fee-toggle"><input type="checkbox" checked={form.include_transaction_fee} onChange={event => setForm(current => ({ ...current, include_transaction_fee: event.target.checked, transaction_fee: event.target.checked ? current.transaction_fee : '' }))}/><span><strong>Add transaction fee</strong><small>Optional · record it as a separate expense</small></span></label>
            {form.include_transaction_fee && <label className="delivery-fee-amount">Transaction fee<input type="number" min="0.0001" step="0.0001" value={form.transaction_fee} onChange={event => setForm(current => ({ ...current, transaction_fee: event.target.value }))} placeholder="0.00" required/></label>}
            <label>Payment date<input type="date" value={form.payment_date} onChange={event => setForm(current => ({ ...current, payment_date: event.target.value }))} required/></label>
            <label>External reference<input value={form.reference} onChange={event => setForm(current => ({ ...current, reference: event.target.value }))} placeholder="Bank, wallet, or rider reference" required={requiresExternalAccount}/></label>
            <label>Notes<input value={form.notes} onChange={event => setForm(current => ({ ...current, notes: event.target.value }))} placeholder="Optional payout note"/></label>
          </div>
        </div>
        <div className="delivery-payment-preview"><Truck size={17}/><span><strong>{peso.format(Number(form.amount || 0))}</strong> will reduce Delivery Fees Payable.{form.include_transaction_fee && Number(form.transaction_fee || 0) > 0 && <> The <strong>{peso.format(Number(form.transaction_fee))}</strong> fee will be recorded as an expense.</>} <strong>{peso.format(Number(form.amount || 0) + (form.include_transaction_fee ? Number(form.transaction_fee || 0) : 0))}</strong> total will leave the selected financial account.</span></div>
        {error && <div className="delivery-message error"><CircleHelp size={16}/><span>{error}</span></div>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={close}>Cancel</button><button className="primary-button" disabled={loading || submitting || !form.payment_method_id || !form.financial_account_id || !form.recipient_name.trim() || (form.include_transaction_fee && Number(form.transaction_fee || 0) <= 0) || (requiresExternalAccount && (!form.destination_institution.trim() || !form.destination_account_name.trim() || !form.destination_account_identifier.trim() || !form.reference.trim()))}>{submitting ? <><RefreshCw className="spin" size={15}/>Recording…</> : <><CreditCard size={15}/>Record provider payment</>}</button></div>
      </form>
    </section>
  </div>;
}

export default function DeliveryPayablesPage({ initialStatus = 'open' }) {
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [status, setStatus] = useState(initialStatus);
  const [provider, setProvider] = useState('all');
  const [search, setSearch] = useState('');
  const [paying, setPaying] = useState(null);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    loadAll(page => accountingApi.customerPaymentExcessAllocations(`?purpose=delivery_fee&page=${page}`))
      .then(result => current && setAllocations(result))
      .catch(requestError => current && setError(requestError.message || 'Delivery payables could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [refreshVersion]);

  const providers = useMemo(() => [...new Set(allocations.map(item => item.provider_name).filter(Boolean))].sort(), [allocations]);
  const collected = allocations.reduce((total, item) => total + Number(item.amount || 0), 0);
  const paidTotal = allocations.reduce((total, item) => total + Number(item.settled_amount || 0), 0);
  const outstanding = allocations.reduce((total, item) => total + remainingAmount(item), 0);
  const openCount = allocations.filter(item => remainingAmount(item) > 0).length;
  const normalizedSearch = search.trim().toLowerCase();
  const visible = allocations.filter(item => {
    const isOpen = remainingAmount(item) > 0;
    if (status === 'open' && !isOpen) return false;
    if (status === 'settled' && isOpen) return false;
    if (provider !== 'all' && item.provider_name !== provider) return false;
    if (!normalizedSearch) return true;
    const line = item.payment?.lines?.[0];
    return [item.provider_name, item.sales_invoice?.number, item.sales_invoice?.legacy_id, item.payment?.branch?.name, line?.financial_account?.name, item.notes]
      .some(value => String(value || '').toLowerCase().includes(normalizedSearch));
  });

  const refresh = () => setRefreshVersion(value => value + 1);

  return <main className="content inner-page delivery-payables-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>Delivery payables</h1><p>Track delivery fees collected from customers and record payments to Lalamove or another provider.</p></div><button type="button" className="secondary-button" onClick={refresh} disabled={loading}><RefreshCw className={loading ? 'spin' : ''} size={16}/>Refresh</button></div>
    <section className="delivery-summary"><article className="featured"><span>Outstanding to providers</span><strong>{peso.format(outstanding)}</strong><small>{openCount} unpaid allocation{openCount === 1 ? '' : 's'}</small></article><article><span>Collected from customers</span><strong>{peso.format(collected)}</strong><small>Held as a liability, not sales revenue</small></article><article><span>Paid to providers</span><strong>{peso.format(paidTotal)}</strong><small>Posted provider payouts</small></article><article><span>Providers</span><strong>{providers.length}</strong><small>{providers.join(', ') || 'No providers recorded'}</small></article></section>
    <section className="panel delivery-panel">
      <div className="delivery-toolbar"><div><h2>Provider allocations</h2><p>Each row links the customer collection, accounting liability, and provider payout.</p></div><div className="delivery-filters"><label><span>Status</span><select value={status} onChange={event => setStatus(event.target.value)}><option value="open">Outstanding</option><option value="settled">Paid</option><option value="all">All</option></select></label><label><span>Provider</span><select value={provider} onChange={event => setProvider(event.target.value)}><option value="all">All providers</option>{providers.map(name => <option value={name} key={name}>{name}</option>)}</select></label><label className="delivery-search"><Search size={15}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search order, branch, account"/></label></div></div>
      {loading && <div className="delivery-state"><RefreshCw className="spin" size={22}/><strong>Loading delivery payables…</strong></div>}
      {!loading && error && <div className="delivery-state error"><CircleHelp size={22}/><strong>Delivery payables could not be loaded</strong><span>{error}</span></div>}
      {!loading && !error && visible.length === 0 && <div className="delivery-state"><CheckCircle2 size={23}/><strong>No delivery payables found</strong><span>No records match the selected filters.</span></div>}
      {!loading && !error && visible.length > 0 && <div className="delivery-table-wrap"><div className="delivery-row delivery-head"><span>Provider / order</span><span>Branch</span><span>Collected through</span><span>Collected</span><span>Paid</span><span>Outstanding</span><span>Status</span><span/></div>{visible.map(item => {
        const line = item.payment?.lines?.[0];
        const remaining = remainingAmount(item);
        return <div className="delivery-row" key={item.id}><span><strong>{item.provider_name || 'Delivery provider'}</strong><small>{item.sales_invoice?.number || `Order ${item.sales_invoice_id}`}{item.sales_invoice?.legacy_id ? ` · #${item.sales_invoice.legacy_id}` : ''}</small><em>{displayDate(item.payment?.payment_date || item.created_at)}</em></span><span><strong>{item.payment?.branch?.display_name || item.payment?.branch?.name || 'Company-wide'}</strong><small>{item.notes || 'Delivery fee collected from customer'}</small></span><span><strong>{line?.payment_method?.name || 'Customer payment'}</strong><small>{line?.financial_account?.institution?.name || line?.financial_account?.name || 'Receiving account'}</small></span><span className="amount"><strong>{peso.format(Number(item.amount || 0))}</strong></span><span className="amount paid"><strong>{peso.format(Number(item.settled_amount || 0))}</strong><small>{item.settlements?.length || 0} payment{item.settlements?.length === 1 ? '' : 's'}</small></span><span className="amount due"><strong>{peso.format(remaining)}</strong></span><span><b className={`delivery-status ${item.status}`}>{humanize(item.status)}</b></span><span>{remaining > 0 ? <button type="button" className="delivery-pay-button" onClick={() => setPaying(item)}>Pay provider</button> : <CheckCircle2 className="delivery-paid-icon" size={19}/>}</span></div>;
      })}</div>}
    </section>
    {paying && <ProviderPaymentModal allocation={paying} close={() => setPaying(null)} paid={() => { setPaying(null); refresh(); }}/>} 
  </main>;
}
