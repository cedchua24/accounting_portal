import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen, Check, ChevronDown, ChevronRight, CircleHelp, Eye, Landmark,
  Plus, ReceiptText, RefreshCw, Search, Tag, X,
} from 'lucide-react';
import { accountingApi } from './api.js';
import { AppLink, pagePath } from './navigation.jsx';
import { financialAccountOptionLabel } from './financial-account-labels.js';
import FundingAccountOption from './funding-account-option.jsx';

const setupViews = [
  ['chart-accounts', 'Chart of Accounts', Landmark],
  ['types', 'Expense Type', BookOpen],
  ['categories', 'Expense Category', Tag],
  ['items', 'Expense', ReceiptText],
  ['new', 'Add expense transaction', Plus],
  ['ledger', 'Expense transaction list', ReceiptText],
];

const collectionKeys = [
  'data', 'records', 'rows', 'results', 'items', 'groups', 'accounts',
  'chart_account_groups', 'chart_accounts', 'expense_types', 'types',
  'expense_categories', 'categories', 'expense_items', 'expenses', 'ledger',
];

function recordsFrom(value, preferred = [], depth = 0) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object' || depth > 4) return [];
  for (const key of [...preferred, ...collectionKeys]) {
    if (!(key in value)) continue;
    if (Array.isArray(value[key])) return value[key];
    const nested = recordsFrom(value[key], preferred, depth + 1);
    if (nested.length) return nested;
  }
  return [];
}

function namedRecords(value, keys, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 4) return [];
  for (const key of keys) if (Array.isArray(value[key])) return value[key];
  for (const wrapper of ['data', 'payload', 'result']) {
    if (value[wrapper] && !Array.isArray(value[wrapper])) {
      const nested = namedRecords(value[wrapper], keys, depth + 1);
      if (nested.length) return nested;
    }
  }
  return [];
}

function paginationOf(response) {
  for (const value of [response, response?.data, response?.meta, response?.data?.meta].filter(Boolean)) {
    const current = Number(value.current_page ?? value.currentPage ?? value.page);
    const last = Number(value.last_page ?? value.lastPage ?? value.total_pages ?? value.totalPages);
    if (Number.isFinite(current) && Number.isFinite(last) && last > 1) return { current, last };
  }
  return null;
}

async function loadAll(requestPage, preferred = [], { perPage } = {}) {
  const pageSize = perPage ? Math.min(Math.max(Number(perPage) || 1, 1), 100) : null;
  const queryForPage = page => {
    const params = new URLSearchParams();
    if (pageSize) params.set('per_page', String(pageSize));
    if (pageSize || page > 1) params.set('page', String(page));
    const query = params.toString();
    return query ? `?${query}` : '';
  };
  const firstResponse = await requestPage(queryForPage(1));
  let records = recordsFrom(firstResponse, preferred);
  const pagination = paginationOf(firstResponse);
  if (!pagination) return records;
  for (let page = pagination.current + 1; page <= pagination.last; page += 1) {
    const response = await requestPage(queryForPage(page));
    records = records.concat(recordsFrom(response, preferred));
  }
  return records;
}

function field(record, ...keys) {
  for (const key of keys) {
    const value = record?.[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
}

function displayText(value, fallback = '—') {
  if (value === undefined || value === null || value === '') return fallback;
  if (Array.isArray(value)) {
    const values = value.map(item => displayText(item, '')).filter(Boolean);
    return values.length ? values.join(', ') : fallback;
  }
  if (typeof value === 'object') {
    for (const key of ['name', 'display_name', 'username', 'email', 'code', 'number', 'title', 'label']) {
      if (value[key] !== undefined && value[key] !== null && value[key] !== '') return displayText(value[key], fallback);
    }
    return fallback;
  }
  return String(value);
}

const financialAccountGroupOrder = [
  ['cash', 'Cash'],
  ['bank', 'Online Transfer / Bank'],
  ['cheque', 'Cheque / Checking'],
  ['e_wallet', 'E-Wallet'],
  ['credit_card', 'Credit Card'],
  ['other', 'Other accounts'],
];

function financialAccountGroup(record) {
  const kind = slug(field(record, 'kind', 'account_kind', 'account_type', 'type'));
  if (kind === 'cash') return 'cash';
  if (kind === 'bank-account' || kind === 'bank') return 'bank';
  if (kind === 'checking-account' || kind === 'checking' || kind === 'cheque') return 'cheque';
  if (kind === 'e-wallet' || kind === 'wallet') return 'e_wallet';
  if (kind === 'credit-card') return 'credit_card';
  return 'other';
}

function relatedText(record, directKeys, nestedKeys) {
  const direct = field(record, ...directKeys);
  if (direct && typeof direct !== 'object') return direct;
  return field(direct, ...nestedKeys);
}

function truthy(value) {
  return value === true || value === 1 || value === '1' || String(value).toLowerCase() === 'true';
}

function hiddenRecord(record) {
  return truthy(field(record, 'is_hidden', 'hidden', 'is_confidential', 'confidential'));
}

function systemRecord(record) {
  if (truthy(field(record, 'is_system_generated', 'system_generated', 'is_system', 'automatic', 'is_automatic'))) return true;
  return /system|automatic|generated|\bauto\b|loan|credit.?card|bank.?fee|bank.?charge/i.test(
    String(field(record, 'source_type', 'source', 'origin', 'entry_source')),
  );
}

function recordStatus(record) {
  if (hiddenRecord(record)) return 'Hidden';
  const active = field(record, 'is_active', 'active', 'enabled');
  if (active !== '') return truthy(active) ? 'Active' : 'Inactive';
  const status = field(record, 'status', 'record_status');
  if (typeof status === 'string' && status.trim() && !/^\d+$/.test(status.trim())) return humanizeExpense(status);
  if (status !== '') return Number(status) === 1 ? 'Inactive' : 'Active';
  return 'Active';
}

function humanizeExpense(value = '') {
  return String(value).replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}

function expenseId(record) {
  return field(record, 'id', 'expense_id', 'expense_item_id', 'chart_account_id', 'chart_account_group_id');
}

function moneyExpense(value, currency = 'PHP') {
  const parsed = Number(String(value ?? 0).replaceAll(',', ''));
  const amount = Number.isFinite(parsed) ? parsed : 0;
  const code = /^[A-Z]{3}$/.test(String(currency).toUpperCase()) ? String(currency).toUpperCase() : 'PHP';
  try {
    return new Intl.NumberFormat('en-PH', { style: 'currency', currency: code, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `₱${amount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

function dateExpense(value) {
  if (!value) return '—';
  const raw = String(value);
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00`) : new Date(raw);
  return Number.isNaN(parsed.getTime()) ? raw : parsed.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: '2-digit' });
}

function isoExpenseDay(value) {
  if (!value) return '';
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.slice(0, 10);
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
}

function slug(value) {
  return String(value || 'unknown').toLowerCase().replaceAll(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function setupHierarchy(payload) {
  const types = recordsFrom(payload, ['expense_types', 'types']);
  const directCategories = namedRecords(payload, ['expense_categories', 'categories']);
  const categories = directCategories.length
    ? directCategories
    : types.flatMap(type => recordsFrom(type, ['expense_categories', 'categories']));
  const directItems = namedRecords(payload, ['expense_items', 'items', 'expenses']);
  const items = directItems.length
    ? directItems
    : categories.flatMap(category => recordsFrom(category, ['expense_items', 'items', 'expenses']));
  return { types, categories, items };
}

function ExpenseSectionNav({ active, onNavigate }) {
  return <div className="expense-section-nav" aria-label="Expense sections">
    {setupViews.map(([id, label, Icon]) => <AppLink href={pagePath('expenses', null, { view: id })} key={id} className={active === id || (active === 'approvals' && id === 'ledger') ? 'active' : ''}><Icon size={15}/><span>{label}</span></AppLink>)}
  </div>;
}

function ExpenseState({ loading, error, empty, icon: Icon = CircleHelp, emptyTitle, emptyCopy, retry }) {
  if (loading) return <div className="expense-state"><RefreshCw className="spin" size={21}/><strong>Loading expense records…</strong></div>;
  if (error) return <div className="expense-state error-state"><CircleHelp size={21}/><strong>Unable to load expense records</strong><span>{error}</span><button type="button" className="secondary-button" onClick={retry}><RefreshCw size={14}/>Retry</button></div>;
  if (empty) return <div className="expense-state"><Icon size={24}/><strong>{emptyTitle}</strong><span>{emptyCopy}</span></div>;
  return null;
}

function ExpenseChip({ children, tone = 'neutral' }) {
  return <span className={`expense-chip ${tone}`}>{children}</span>;
}

function groupId(record) { return field(record, 'id', 'chart_account_group_id', 'group_id'); }
function groupName(record) { return field(record, 'source_name', 'chart_account_group_name', 'group_name', 'name', 'title') || 'Ungrouped accounts'; }
function groupCode(record) { return field(record, 'source_code', 'chart_account_group_code', 'group_code', 'code'); }
function accountGroupId(record) { return field(record, 'chart_account_group_id', 'group_id', 'account_group_id'); }
function nestedAccounts(record) { return recordsFrom(record, ['chart_accounts', 'accounts', 'children']); }

function normalizeAccountGroups(treePayload, groupRecords, accountRecords) {
  const treeGroups = recordsFrom(treePayload, ['chart_account_groups', 'groups']);
  const sourceGroups = groupRecords.length ? groupRecords : treeGroups;
  const flatAccounts = accountRecords.length ? accountRecords : treeGroups.flatMap(nestedAccounts);
  const groups = sourceGroups.map((group, index) => {
    const id = groupId(group) || `group-${index}`;
    const accounts = nestedAccounts(group);
    return {
      id,
      code: groupCode(group),
      name: groupName(group),
      internalCode: field(group, 'internal_code', 'code'),
      status: recordStatus(group),
      accounts: accounts.length ? accounts : flatAccounts.filter(account => String(accountGroupId(account)) === String(id)),
    };
  });
  const assigned = new Set(groups.flatMap(group => group.accounts.map(account => String(expenseId(account)))));
  const ungrouped = flatAccounts.filter(account => !assigned.has(String(expenseId(account))));
  if (ungrouped.length) groups.push({ id: 'ungrouped', code: '', name: 'Ungrouped accounts', status: 'Active', accounts: ungrouped });
  return groups;
}

function expenseRequestError(error, fallback) {
  const first = error?.details && Object.values(error.details).flat()[0];
  return first || error?.message || fallback;
}

function ChartAccountCreateDialog({ groups, onClose, onCreated }) {
  const accounts = groups.flatMap(group => group.accounts.map(account => ({ ...account, expenseGroupId: group.id })));
  const [form, setForm] = useState({ code: '', name: '', type: 'expense', group_id: '', parent_id: '', description: '', is_postable: true, is_active: true });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const parents = accounts.filter(account => String(field(account, 'type')) === form.type && (!form.group_id || String(accountGroupId(account)) === String(form.group_id)));
  const update = event => { const { name, value, type, checked } = event.target; setForm(current => ({ ...current, [name]: type === 'checkbox' ? checked : value, ...(name === 'type' || name === 'group_id' ? { parent_id: '' } : {}) })); setError(''); };
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const created = await accountingApi.createChartAccount({ ...form, group_id: form.group_id ? Number(form.group_id) : null, parent_id: form.parent_id ? Number(form.parent_id) : null });
      onCreated(created?.data || created);
    } catch (requestError) { setError(expenseRequestError(requestError, 'The chart account could not be created.')); }
    finally { setSaving(false); }
  };
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !saving && onClose()}><form className="modal expense-create-modal" onSubmit={submit}><div className="modal-head"><div><p className="eyebrow">CHART OF ACCOUNTS</p><h2>Add chart account</h2><p>Create a postable ledger account for expense classification.</p></div><button type="button" className="icon-button" onClick={onClose} disabled={saving}><X size={18}/></button></div>{error && <div className="expense-inline-error"><CircleHelp size={15}/>{error}</div>}<div className="expense-create-grid"><label>Account code <b>*</b><input name="code" value={form.code} onChange={update} maxLength="30" placeholder="e.g. 6100" required/></label><label>Account name <b>*</b><input name="name" value={form.name} onChange={update} placeholder="e.g. Operating expenses" required/></label><label>Account type <b>*</b><select name="type" value={form.type} onChange={update} required>{['asset','liability','equity','revenue','expense'].map(type => <option key={type} value={type}>{humanizeExpense(type)}</option>)}</select></label><label>Account group<select name="group_id" value={form.group_id} onChange={update}><option value="">No group</option>{groups.filter(group => group.id !== 'ungrouped').map(group => <option key={group.id} value={group.id}>{group.code ? `${group.code} · ` : ''}{group.name}</option>)}</select></label><label>Parent account<select name="parent_id" value={form.parent_id} onChange={update}><option value="">No parent account</option>{parents.map(account => <option key={expenseId(account)} value={expenseId(account)}>{field(account, 'code')} · {field(account, 'name')}</option>)}</select></label><label className="span-2">Description<textarea name="description" value={form.description} onChange={update} rows="3" placeholder="Purpose of this ledger account"/></label><label className="expense-check"><input name="is_postable" type="checkbox" checked={form.is_postable} onChange={update}/> Allow journal posting</label><label className="expense-check"><input name="is_active" type="checkbox" checked={form.is_active} onChange={update}/> Active</label></div><div className="modal-actions"><button type="button" className="text-button" onClick={onClose} disabled={saving}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? <><RefreshCw className="spin" size={14}/>Creating…</> : <><Plus size={14}/>Create account</>}</button></div></form></div>;
}

function ChartAccountGroupCreateDialog({ onClose, onCreated }) {
  const [form, setForm] = useState({ code: '', name: '', normal_balance: 'debit', is_active: true });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = event => { const { name, value, type, checked } = event.target; setForm(current => ({ ...current, [name]: type === 'checkbox' ? checked : value })); setError(''); };
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError('');
    try { const created = await accountingApi.createChartAccountGroup(form); onCreated(created?.data || created); }
    catch (requestError) { setError(expenseRequestError(requestError, 'The chart-account group could not be created.')); }
    finally { setSaving(false); }
  };
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !saving && onClose()}><form className="modal expense-create-modal compact" onSubmit={submit}><div className="modal-head"><div><p className="eyebrow">CHART OF ACCOUNTS</p><h2>Add account group</h2><p>Create a top-level accounting classification.</p></div><button type="button" className="icon-button" onClick={onClose} disabled={saving}><X size={18}/></button></div>{error && <div className="expense-inline-error"><CircleHelp size={15}/>{error}</div>}<div className="expense-create-grid"><label>Group code <b>*</b><input name="code" value={form.code} onChange={update} maxLength="30" required/></label><label>Group name <b>*</b><input name="name" value={form.name} onChange={update} required/></label><label>Normal balance <b>*</b><select name="normal_balance" value={form.normal_balance} onChange={update}><option value="debit">Debit</option><option value="credit">Credit</option></select></label><label className="expense-check"><input name="is_active" type="checkbox" checked={form.is_active} onChange={update}/> Active</label></div><div className="modal-actions"><button type="button" className="text-button" onClick={onClose} disabled={saving}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? <><RefreshCw className="spin" size={14}/>Creating…</> : <><Plus size={14}/>Create group</>}</button></div></form></div>;
}

function ExpenseMasterCreateDialog({ view, records, onClose, onCreated }) {
  const config = masterConfig[view];
  const [form, setForm] = useState({ code: '', name: '', expense_type_id: '', expense_category_id: '', chart_account_id: '', description: '', details: '', is_active: true, is_hidden: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const categories = records.categories.filter(category => !form.expense_type_id || String(field(category, 'expense_type_id')) === String(form.expense_type_id));
  const expenseAccounts = records.accounts.filter(account => field(account, 'type') === 'expense' && field(account, 'is_active', 'active') !== false && field(account, 'is_postable', 'postable') !== false);
  const update = event => { const { name, value, type, checked } = event.target; setForm(current => ({ ...current, [name]: type === 'checkbox' ? checked : value, ...(name === 'expense_type_id' ? { expense_category_id: '' } : {}) })); setError(''); };
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      let created;
      if (view === 'types') created = await accountingApi.createExpenseType({ code: form.code, name: form.name, chart_account_id: form.chart_account_id ? Number(form.chart_account_id) : null, is_active: form.is_active });
      else if (view === 'categories') created = await accountingApi.createExpenseCategory({ expense_type_id: Number(form.expense_type_id), chart_account_id: form.chart_account_id ? Number(form.chart_account_id) : null, code: form.code, name: form.name, description: form.description || null, is_active: form.is_active });
      else created = await accountingApi.createExpenseItem({ expense_category_id: Number(form.expense_category_id), chart_account_id: Number(form.chart_account_id), code: form.code, name: form.name, details: form.details || null, is_hidden: form.is_hidden, is_active: form.is_active });
      onCreated(created?.data || created);
    } catch (requestError) { setError(expenseRequestError(requestError, `The expense ${config.noun} could not be created.`)); }
    finally { setSaving(false); }
  };
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !saving && onClose()}><form className="modal expense-create-modal" onSubmit={submit}><div className="modal-head"><div><p className="eyebrow">EXPENSE SETUP</p><h2>Add expense {config.noun}</h2><p>Configure the hierarchy and ledger classification used during expense entry.</p></div><button type="button" className="icon-button" onClick={onClose} disabled={saving}><X size={18}/></button></div>{error && <div className="expense-inline-error"><CircleHelp size={15}/>{error}</div>}<div className="expense-create-grid">{view !== 'types' && <label>Expense type <b>*</b><select name="expense_type_id" value={form.expense_type_id} onChange={update} required><option value="">Select expense type</option>{records.types.map(type => <option key={typeId(type)} value={typeId(type)}>{typeCode(type, true)} · {typeName(type, true)}</option>)}</select></label>}{view === 'items' && <label>Expense category <b>*</b><select name="expense_category_id" value={form.expense_category_id} onChange={update} disabled={!form.expense_type_id} required><option value="">Select expense category</option>{categories.map(category => <option key={categoryId(category)} value={categoryId(category)}>{categoryCode(category, true)} · {categoryName(category, true)}</option>)}</select></label>}<label>Code <b>*</b><input name="code" value={form.code} onChange={update} maxLength="30" placeholder="Unique code" required/></label><label>Name <b>*</b><input name="name" value={form.name} onChange={update} placeholder={`Expense ${config.noun} name`} required/></label><label className={view === 'types' ? 'span-2' : ''}>Chart account {view === 'items' && <b>*</b>}<select name="chart_account_id" value={form.chart_account_id} onChange={update} required={view === 'items'}><option value="">{view === 'items' ? 'Select postable expense account' : 'Use child classification'}</option>{expenseAccounts.map(account => <option key={accountId(account)} value={accountId(account)}>{accountCode(account, true)} · {accountName(account, true)}</option>)}</select></label>{view === 'categories' && <label className="span-2">Description<textarea name="description" value={form.description} onChange={update} rows="3"/></label>}{view === 'items' && <label className="span-2">Details<textarea name="details" value={form.details} onChange={update} rows="3"/></label>}<label className="expense-check"><input name="is_active" type="checkbox" checked={form.is_active} onChange={update}/> Active</label>{view === 'items' && <label className="expense-check"><input name="is_hidden" type="checkbox" checked={form.is_hidden} onChange={update}/> Hide from manual entry</label>}</div><div className="modal-actions"><button type="button" className="text-button" onClick={onClose} disabled={saving}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? <><RefreshCw className="spin" size={14}/>Creating…</> : <><Plus size={14}/>Create {config.noun}</>}</button></div></form></div>;
}

function ChartAccountsPage({ onNavigate }) {
  const [groups, setGroups] = useState([]);
  const [expanded, setExpanded] = useState(new Set());
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  useEffect(() => {
    let current = true;
    setLoading(true); setError('');
    Promise.allSettled([
      accountingApi.chartAccountTree(),
      loadAll(accountingApi.chartAccountGroups, ['chart_account_groups', 'groups']),
      loadAll(accountingApi.chartAccountList, ['chart_accounts', 'accounts']),
    ]).then(([treeResult, groupResult, accountResult]) => {
      if (!current) return;
      if ([treeResult, groupResult, accountResult].every(result => result.status === 'rejected')) throw treeResult.reason;
      const next = normalizeAccountGroups(
        treeResult.status === 'fulfilled' ? treeResult.value : {},
        groupResult.status === 'fulfilled' ? groupResult.value : [],
        accountResult.status === 'fulfilled' ? accountResult.value : [],
      );
      setGroups(next);
      setExpanded(new Set());
    }).catch(requestError => current && setError(requestError.message || 'Chart accounts could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [version]);
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return groups.map(group => ({
      ...group,
      accounts: group.accounts.filter(account => {
        const text = [field(account, 'chart_account_code', 'account_code', 'code'), field(account, 'chart_account_name', 'account_name', 'name'), field(account, 'account_type', 'type'), field(account, 'account_nature', 'normal_balance')].join(' ').toLowerCase();
        const matchesQuery = !term || `${group.code} ${group.internalCode || ''} ${group.name}`.toLowerCase().includes(term) || text.includes(term);
        return matchesQuery && (status === 'all' || recordStatus(account).toLowerCase() === status);
      }),
    })).filter(group => group.accounts.length || (!term && status === 'all'));
  }, [groups, query, status]);
  const totalAccounts = groups.reduce((sum, group) => sum + group.accounts.length, 0);
  const expenseAccounts = groups.reduce((sum, group) => sum + group.accounts.filter(account => /expense/i.test(String(field(account, 'account_type', 'type', 'chart_account_name', 'name')))).length, 0);
  const toggle = id => setExpanded(current => { const next = new Set(current); const key = String(id); if (next.has(key)) next.delete(key); else next.add(key); return next; });
  return <main className="content inner-page expense-page"><ExpenseSectionNav active="chart-accounts" onNavigate={onNavigate}/><div className="title-row"><div><p className="eyebrow">EXPENSE SETUP</p><h1>Chart of Accounts</h1><p>Review the account groups that classify manual and system-generated expenses.</p></div><div className="expense-title-actions"><button type="button" className="secondary-button" onClick={() => setVersion(value => value + 1)}><RefreshCw className={loading ? 'spin' : ''} size={16}/>Refresh</button><button type="button" className="secondary-button" onClick={() => setCreateGroupOpen(true)}><Plus size={16}/>Add group</button><button type="button" className="primary-button" onClick={() => setCreateOpen(true)}><Plus size={16}/>Add account</button></div></div><section className="summary-strip expense-summary"><div><span>Account groups</span><strong>{groups.length}</strong></div><div><span>Chart accounts</span><strong>{totalAccounts}</strong></div><div><span>Expense accounts</span><strong>{expenseAccounts}</strong></div></section><section className="panel expense-panel"><div className="expense-panel-head"><div><h2>Account hierarchy</h2><p>Expand a group to inspect its linked chart accounts.</p></div><div className="expense-toolbar"><label className="small-search"><Search size={15}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search account or code"/></label><select value={status} onChange={event => setStatus(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="hidden">Hidden</option></select></div></div><ExpenseState loading={loading} error={error} retry={() => setVersion(value => value + 1)} empty={!visible.length} icon={Landmark} emptyTitle="No chart accounts found" emptyCopy="Change the search or status filter and try again."/>{!loading && !error && visible.length > 0 && <div className="expense-table-wrap"><table className="expense-table account-tree-table"><thead><tr><th>Code</th><th>Account / group</th><th>Type</th><th>Normal balance</th><th>Linked items</th><th>Status</th></tr></thead><tbody>{visible.map(group => { const open = expanded.has(String(group.id)) || Boolean(query.trim()); return <React.Fragment key={group.id}><tr className="expense-group-row"><td>{group.code || '—'}</td><td colSpan="4"><button type="button" onClick={() => toggle(group.id)} aria-expanded={open}>{open ? <ChevronDown size={16}/> : <ChevronRight size={16}/>}<strong>{group.name}</strong><small>{group.accounts.length} account{group.accounts.length === 1 ? '' : 's'}</small></button></td><td><ExpenseChip tone={slug(group.status)}>{group.status}</ExpenseChip></td></tr>{open && group.accounts.map((account, index) => { const accountStatus = recordStatus(account); return <tr key={expenseId(account) || `${group.id}-${index}`}><td><code>{field(account, 'chart_account_code', 'account_code', 'code') || '—'}</code></td><td><strong>{field(account, 'chart_account_name', 'account_name', 'name') || 'Unnamed account'}</strong></td><td>{field(account, 'account_type', 'type', 'classification') || '—'}</td><td>{field(account, 'account_nature', 'normal_balance', 'nature') || '—'}</td><td>{field(account, 'expense_items_count', 'items_count', 'linked_items_count') || 0}</td><td><ExpenseChip tone={slug(accountStatus)}>{accountStatus}</ExpenseChip></td></tr>; })}</React.Fragment>; })}</tbody></table></div>}</section>{createOpen && <ChartAccountCreateDialog groups={groups} onClose={() => setCreateOpen(false)} onCreated={() => { setCreateOpen(false); setVersion(value => value + 1); }}/>} {createGroupOpen && <ChartAccountGroupCreateDialog onClose={() => setCreateGroupOpen(false)} onCreated={() => { setCreateGroupOpen(false); setVersion(value => value + 1); }}/>}</main>;
}

function typeId(record) { return field(record, 'expense_type_id', 'type_id', 'id'); }
function typeName(record, own = false) { return relatedText(record, ['expense_type_name', 'type_name', 'expense_type'], ['name', 'expense_type_name']) || (own ? field(record, 'name') : ''); }
function typeCode(record, own = false) { return field(record, 'expense_type_code', 'type_code') || (own ? field(record, 'code') : ''); }
function categoryId(record) { return field(record, 'expense_category_id', 'category_id', 'id'); }
function categoryName(record, own = false) { return relatedText(record, ['expense_category_name', 'category_name', 'expense_category'], ['name', 'expense_category_name']) || (own ? field(record, 'name') : ''); }
function categoryCode(record, own = false) { return field(record, 'expense_category_code', 'category_code') || (own ? field(record, 'code') : ''); }
function itemId(record) { return field(record, 'expense_item_id', 'item_id', 'id'); }
function itemName(record) { return relatedText(record, ['expense_item_name', 'expense_name', 'item_name', 'expense_item'], ['name', 'expense_name']) || field(record, 'name'); }
function itemCode(record) { return field(record, 'expense_item_code', 'expense_code', 'item_code', 'code'); }
function accountId(record) { return field(record, 'chart_account_id', 'chart_of_account_id', 'account_id', 'id'); }
function accountName(record, own = false) { return relatedText(record, ['chart_account_name', 'chart_of_account_name', 'account_name', 'chart_account'], ['name', 'chart_account_name']) || (own ? field(record, 'name') : ''); }
function accountCode(record, own = false) { return field(record, 'chart_account_code', 'chart_of_account_code', 'account_code') || field(record?.chart_account, 'code') || (own ? field(record, 'code') : ''); }

const masterConfig = {
  types: { title: 'Expense Types', copy: 'Top-level classifications used by the familiar expense workflow.', noun: 'type', Icon: BookOpen },
  categories: { title: 'Expense Categories', copy: 'Categories grouped below each configured expense type.', noun: 'category', Icon: Tag },
  items: { title: 'Expenses', copy: 'Manual and system expense items, including bank, credit-card, and loan charges.', noun: 'expense', Icon: ReceiptText },
};

function ExpenseMasterPage({ view, onNavigate }) {
  const config = masterConfig[view];
  const [records, setRecords] = useState({ types: [], categories: [], items: [], accounts: [] });
  const [query, setQuery] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedSource, setSelectedSource] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  useEffect(() => {
    let current = true;
    setLoading(true); setError('');
    Promise.all([
      loadAll(accountingApi.expenseTypes, ['expense_types', 'types']),
      loadAll(accountingApi.expenseCategories, ['expense_categories', 'categories']),
      loadAll(accountingApi.expenseItems, ['expense_items', 'items', 'expenses']),
      loadAll(accountingApi.chartAccountList, ['chart_accounts', 'accounts']),
    ]).then(([types, categories, items, accounts]) => current && setRecords({ types, categories, items, accounts }))
      .catch(requestError => current && setError(requestError.message || `Expense ${config.noun}s could not be loaded.`))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [config.noun, version]);
  const typeMap = useMemo(() => new Map(records.types.map(record => [String(typeId(record)), record])), [records.types]);
  const categoryMap = useMemo(() => new Map(records.categories.map(record => [String(categoryId(record)), record])), [records.categories]);
  const accountMap = useMemo(() => new Map(records.accounts.map(record => [String(accountId(record)), record])), [records.accounts]);
  const categoryTypeId = record => field(record, 'expense_type_id', 'type_id') || field(record?.expense_type, 'id');
  const itemCategoryId = record => field(record, 'expense_category_id', 'category_id') || field(record?.expense_category, 'id');
  const itemTypeId = record => field(record, 'expense_type_id', 'type_id') || categoryTypeId(categoryMap.get(String(itemCategoryId(record))));
  const rows = useMemo(() => {
    if (view === 'types') return records.types.map(record => {
      const id = typeId(record);
      return { raw: record, id, code: typeCode(record, true), name: typeName(record, true) || 'Unnamed expense type', accountName: accountName(record), accountCode: accountCode(record), description: field(record, 'description', 'details', 'notes'), count: field(record, 'categories_count', 'expense_categories_count') || records.categories.filter(category => String(categoryTypeId(category)) === String(id)).length, status: recordStatus(record) };
    });
    if (view === 'categories') return records.categories.map(record => {
      const id = categoryId(record); const parentId = categoryTypeId(record); const parent = typeMap.get(String(parentId));
      return { raw: record, id, typeId: parentId, typeName: typeName(record) || typeName(parent, true) || '—', typeCode: typeCode(record) || typeCode(parent, true), code: categoryCode(record, true), name: categoryName(record, true) || 'Unnamed category', description: field(record, 'description', 'details', 'notes'), count: field(record, 'items_count', 'expense_items_count', 'expenses_count') || records.items.filter(item => String(itemCategoryId(item)) === String(id)).length, status: recordStatus(record) };
    });
    return records.items.map(record => {
      const parentCategoryId = itemCategoryId(record); const category = categoryMap.get(String(parentCategoryId)); const parentTypeId = itemTypeId(record); const parentType = typeMap.get(String(parentTypeId)); const linkedAccountId = field(record, 'chart_account_id', 'chart_of_account_id', 'account_id') || field(record?.chart_account, 'id'); const linkedAccount = accountMap.get(String(linkedAccountId));
      return { raw: record, id: itemId(record), typeId: parentTypeId, typeName: typeName(record) || typeName(category) || typeName(parentType, true) || '—', typeCode: typeCode(record) || typeCode(category) || typeCode(parentType, true), categoryId: parentCategoryId, categoryName: categoryName(record) || categoryName(category, true) || '—', categoryCode: categoryCode(record) || categoryCode(category, true), code: itemCode(record), name: itemName(record) || 'Unnamed expense', accountName: accountName(record) || accountName(linkedAccount, true) || '—', accountCode: accountCode(record) || accountCode(linkedAccount, true), description: field(record, 'description', 'details', 'notes'), system: systemRecord(record), status: recordStatus(record) };
    });
  }, [view, records, typeMap, categoryMap, accountMap]);
  const availableCategories = records.categories.filter(record => !selectedType || String(categoryTypeId(record)) === String(selectedType));
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return rows.filter(row => {
      const text = [row.id, row.code, row.name, row.typeName, row.typeCode, row.categoryName, row.categoryCode, row.accountName, row.accountCode, row.description].join(' ').toLowerCase();
      return (!term || text.includes(term)) && (!selectedType || String(row.typeId || row.id) === String(selectedType)) && (!selectedCategory || String(row.categoryId) === String(selectedCategory)) && (selectedStatus === 'all' || row.status.toLowerCase() === selectedStatus) && (selectedSource === 'all' || (selectedSource === 'system' ? row.system : !row.system));
    });
  }, [rows, query, selectedType, selectedCategory, selectedStatus, selectedSource]);
  const hidden = visible.filter(row => hiddenRecord(row.raw)).length;
  const system = visible.filter(row => row.system).length;
  const codeParts = row => <code className="expense-code">{[row.accountCode, row.typeCode, row.categoryCode, row.code].filter(Boolean).join('.') || '—'}</code>;
  return <main className="content inner-page expense-page"><ExpenseSectionNav active={view} onNavigate={onNavigate}/><div className="title-row"><div><p className="eyebrow">EXPENSE SETUP</p><h1>{config.title}</h1><p>{config.copy}</p></div><div className="expense-title-actions"><button type="button" className="secondary-button" onClick={() => setVersion(value => value + 1)}><RefreshCw className={loading ? 'spin' : ''} size={16}/>Refresh</button><button type="button" className="primary-button" onClick={() => setCreateOpen(true)}><Plus size={16}/>Add {config.noun}</button></div></div><section className="summary-strip expense-summary"><div><span>Visible results</span><strong>{visible.length}</strong></div><div><span>Hidden</span><strong>{hidden}</strong></div><div><span>{view === 'items' ? 'System items' : `Configured ${config.noun}s`}</span><strong>{view === 'items' ? system : rows.length}</strong></div></section><section className="panel expense-panel"><div className="expense-panel-head"><div><h2>{config.title} directory</h2><p>Create and manage the hierarchy supplied by the accounting API.</p></div><div className="expense-toolbar master-toolbar">{view !== 'types' && <select value={selectedType} onChange={event => { setSelectedType(event.target.value); setSelectedCategory(''); }}><option value="">All expense types</option>{records.types.map(record => <option key={typeId(record)} value={typeId(record)}>{typeName(record, true)}</option>)}</select>}{view === 'items' && <select value={selectedCategory} onChange={event => setSelectedCategory(event.target.value)}><option value="">All categories</option>{availableCategories.map(record => <option key={categoryId(record)} value={categoryId(record)}>{categoryName(record, true)}</option>)}</select>}{view === 'items' && <select value={selectedSource} onChange={event => setSelectedSource(event.target.value)}><option value="all">All sources</option><option value="manual">Manual</option><option value="system">System</option></select>}<select value={selectedStatus} onChange={event => setSelectedStatus(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="hidden">Hidden</option></select><label className="small-search"><Search size={15}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder={`Search ${config.noun}s`}/></label></div></div><ExpenseState loading={loading} error={error} retry={() => setVersion(value => value + 1)} empty={!visible.length} icon={config.Icon} emptyTitle={`No ${config.noun}s found`} emptyCopy="Change the filters or search term and try again."/>{!loading && !error && visible.length > 0 && <div className="expense-table-wrap"><table className={`expense-table expense-master-table ${view}`}>
    {view === 'types' && <><thead><tr><th>Code</th><th>Expense type</th><th>Chart account</th><th>Description</th><th>Categories</th><th>Status</th></tr></thead><tbody>{visible.map(row => <tr key={row.id}><td>{codeParts(row)}</td><td><strong>{row.name}</strong></td><td>{row.accountCode ? <code>{row.accountCode}</code> : null} {row.accountName || '—'}</td><td className="expense-description">{row.description || '—'}</td><td>{row.count}</td><td><ExpenseChip tone={slug(row.status)}>{row.status}</ExpenseChip></td></tr>)}</tbody></>}
    {view === 'categories' && <><thead><tr><th>Code</th><th>Expense type</th><th>Category</th><th>Description</th><th>Items</th><th>Status</th></tr></thead><tbody>{visible.map(row => <tr key={row.id}><td>{codeParts(row)}</td><td>{row.typeName}</td><td><strong>{row.name}</strong></td><td className="expense-description">{row.description || '—'}</td><td>{row.count}</td><td><ExpenseChip tone={slug(row.status)}>{row.status}</ExpenseChip></td></tr>)}</tbody></>}
    {view === 'items' && <><thead><tr><th>Full code</th><th>Expense item</th><th>Expense type</th><th>Category</th><th>Chart account</th><th>Source</th><th>Status</th></tr></thead><tbody>{visible.map(row => <tr key={row.id}><td>{codeParts(row)}</td><td><strong>{row.name}</strong>{row.description && <small>{row.description}</small>}</td><td>{row.typeName}</td><td>{row.categoryName}</td><td>{row.accountCode && <code>{row.accountCode}</code>} {row.accountName}</td><td><ExpenseChip tone={row.system ? 'system' : 'manual'}>{row.system ? 'System' : 'Manual'}</ExpenseChip></td><td><ExpenseChip tone={slug(row.status)}>{row.status}</ExpenseChip></td></tr>)}</tbody></>}
  </table></div>}</section>{createOpen && <ExpenseMasterCreateDialog view={view} records={records} onClose={() => setCreateOpen(false)} onCreated={() => { setCreateOpen(false); setVersion(value => value + 1); }}/>}</main>;
}

function approvalLabel(record, system) {
  if (system) return 'System';
  const value = humanizeExpense(field(record, 'approval_status', 'status', 'approval') || 'Pending');
  if (/pending/i.test(value)) return 'Pending';
  if (/approv/i.test(value)) return 'Approved';
  if (/reject/i.test(value)) return 'Rejected';
  return value;
}

function receivedLabel(record) {
  const value = field(record, 'received_status', 'is_received', 'received', 'receipt_status');
  if (value === true || value === 1 || value === '1') return 'Received';
  if (value === false || value === 0 || value === '0') return 'Not received';
  return value ? humanizeExpense(value) : 'Not specified';
}

function userCanApproveExpenses(user) {
  const explicit = field(user, 'can_approve_expenses', 'can_approve', 'is_expense_approver');
  if (explicit !== '') return truthy(explicit);
  const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
  if (permissions.some(permission => /expense.*approv|approv.*expense/i.test(String(field(permission, 'name', 'code') || permission)))) return true;
  const roles = [user?.role, ...(Array.isArray(user?.roles) ? user.roles : [])]
    .map(role => String(field(role, 'name', 'code') || role));
  return roles.some(role => /^(super[ _-]?admin|admin|owner|finance[ _-]?manager|accounting[ _-]?manager|expense[ _-]?approver)$/i.test(role));
}

function newExpenseNumber() {
  const now = new Date();
  return `EXP-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
}

function ExpenseTransactionForm({ setup, user, onCancel, onCreated }) {
  const today = isoExpenseDay(new Date());
  const [expenseNumber] = useState(newExpenseNumber);
  const [form, setForm] = useState({ chart_account_id: '', expense_type_id: '', expense_category_id: '', expense_item_id: '', expense_date: today, currency: 'PHP', amount: '', reference: '', description: '', received_date: '', payment_method_id: '', financial_account_id: '', payment_date: today });
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    loadAll(
      query => accountingApi.paymentMethods(query ? query + '&active=1' : '?active=1'),
      ['payment_methods'],
    )
      .then(methodRecords => {
        if (!current) return;
        setPaymentMethods(methodRecords.filter(method =>
          ['cash', 'bank_transfer', 'e_wallet', 'credit_card'].includes(method.type)
        ));
      })
      .catch(requestError => current && setError(expenseRequestError(requestError, 'Payment methods could not be loaded.')))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, []);
  const activeItems = setup.items.filter(item => field(item, 'is_active', 'active') !== false && !hiddenRecord(item));
  const chartAccountIds = new Set(activeItems.map(item => String(field(item, 'chart_account_id'))));
  const chartAccounts = setup.accounts.filter(account => chartAccountIds.has(String(accountId(account))));
  const accountItems = form.chart_account_id
    ? activeItems.filter(item => String(field(item, 'chart_account_id')) === form.chart_account_id)
    : activeItems;
  const categoryIds = new Set(accountItems.map(item => String(field(item, 'expense_category_id'))));
  const accountCategories = setup.categories.filter(category => categoryIds.has(String(categoryId(category))));
  const typeIds = new Set(accountCategories.map(category => String(field(category, 'expense_type_id'))));
  const types = setup.types.filter(type => typeIds.has(String(typeId(type))));
  const categories = accountCategories.filter(category => String(field(category, 'expense_type_id')) === form.expense_type_id);
  const items = accountItems.filter(item => String(field(item, 'expense_category_id')) === form.expense_category_id);
  const selectedItem = items.find(item => String(itemId(item)) === form.expense_item_id);
  const chartValue = form.chart_account_id || String(field(selectedItem, 'chart_account_id'));
  const profileName = [user?.profile?.first_name, user?.profile?.last_name]
    .map(part => String(part ?? '').trim())
    .filter(Boolean)
    .join(' ');
  const signedInName = profileName || displayText(field(user, 'display_name', 'full_name', 'name', 'username'), 'Signed-in user');
  const selectedMethod = paymentMethods.find(method => String(method.id) === form.payment_method_id);
  const fundingKinds = selectedMethod?.type === 'credit_card'
    ? ['credit_card']
    : selectedMethod?.compatible_funding_account_kinds || [];
  const fundingAccounts = setup.financialAccounts.filter(account => {
    const applications = account.applications || [];
    const assigned = applications.some(entry => (entry.type?.code || entry.application) === 'expense_payment');
    const enabled = account.kind === 'credit_card'
      ? assigned
      : account.usable_for_payments && (applications.length === 0 || assigned);
    return account.is_active && enabled && fundingKinds.includes(account.kind)
      && account.currency === form.currency.toUpperCase();
  });
  const update = event => {
    const { name, value } = event.target;
    setForm(current => ({
      ...current,
      [name]: value,
      ...(['payment_method_id', 'currency'].includes(name) ? { financial_account_id: '' } : {}),
      ...(name === 'chart_account_id' ? { expense_type_id: '', expense_category_id: '', expense_item_id: '' } : {}),
      ...(name === 'expense_type_id' ? { expense_category_id: '', expense_item_id: '' } : {}),
      ...(name === 'expense_category_id' ? { expense_item_id: '' } : {}),
    }));
    setError('');
  };
  const submit = async event => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const created = await accountingApi.createExpense({
        number: expenseNumber,
        expense_item_id: Number(form.expense_item_id),
        expense_date: form.expense_date,
        currency: form.currency.toUpperCase(),
        amount: Number(form.amount),
        reference: form.reference.trim() || null,
        description: form.description.trim(),
        approval_status: 'approved',
        is_received: true,
        received_date: form.received_date,
        payment: {
          payment_method_id: Number(form.payment_method_id),
          financial_account_id: Number(form.financial_account_id),
          payment_date: form.payment_date,
        },
      });
      onCreated(created?.data || created);
    } catch (requestError) { setError(expenseRequestError(requestError, 'The expense transaction could not be created.')); }
    finally { setSaving(false); }
  };

  return <form className="panel expense-transaction-form" onSubmit={submit}>
      {error && <div className="expense-inline-error" role="alert"><CircleHelp size={15}/>{error}</div>}
      <div className="expense-create-grid expense-transaction-panels">
        <section className="expense-transaction-panel" aria-labelledby="expense-transaction-details">
          <h3 id="expense-transaction-details">Expense details</h3>
          <label>Chart account
            <select name="chart_account_id" value={chartValue} onChange={update}>
              <option value="">Assign from selected expense</option>
              {chartAccounts.map(account => (
                <option key={accountId(account)} value={accountId(account)}>
                  {accountCode(account, true)} · {accountName(account, true)}
                </option>
              ))}
            </select>
          </label>
          <label><span>Expense type <b>*</b></span>
            <select name="expense_type_id" value={form.expense_type_id} onChange={update} required>
              <option value="">Select type</option>
              {types.map(type => (
                <option key={typeId(type)} value={typeId(type)}>{typeCode(type, true)} · {typeName(type, true)}</option>
              ))}
            </select>
          </label>
          <label><span>Expense category <b>*</b></span>
            <select name="expense_category_id" value={form.expense_category_id} onChange={update} disabled={!form.expense_type_id} required>
              <option value="">Select category</option>
              {categories.map(category => (
                <option key={categoryId(category)} value={categoryId(category)}>
                  {categoryCode(category, true)} · {categoryName(category, true)}
                </option>
              ))}
            </select>
          </label>
          <label><span>Expense <b>*</b></span>
            <select name="expense_item_id" value={form.expense_item_id} onChange={update} disabled={!form.expense_category_id} required>
              <option value="">Select expense</option>
              {items.map(item => <option key={itemId(item)} value={itemId(item)}>{itemCode(item)} · {itemName(item)}</option>)}
            </select>
          </label>
          <div className="expense-amount-fields">
            <label><span>Amount <b>*</b></span>
              <input name="amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={update} placeholder="0.00" required/>
            </label>
            <label><span>Currency <b>*</b></span>
              <input name="currency" value={form.currency} onChange={update} maxLength={3} required/>
            </label>
          </div>
          <label>Created by<input value={signedInName} readOnly/></label>
          <label>Expense number
            <input value={expenseNumber} readOnly/>
          </label>
        </section>
        <section className="expense-transaction-panel" aria-labelledby="expense-transaction-payment">
          <h3 id="expense-transaction-payment">Transaction &amp; payment</h3>
          <label><span>Expense date <b>*</b></span>
            <input name="expense_date" type="date" value={form.expense_date} onChange={update} required/>
          </label>
          <label><span>Details <b>*</b></span>
            <textarea name="description" value={form.description} onChange={update} rows={3} placeholder="Business purpose" required/>
          </label>
          <label>Reference
            <input name="reference" value={form.reference} onChange={update} maxLength={100} placeholder="Receipt or invoice reference"/>
          </label>
          <label><span>Payment method <b>*</b></span>
            <select name="payment_method_id" value={form.payment_method_id} onChange={update}
              disabled={loading} required>
              <option value="">{loading ? 'Loading payment methods…' : 'Select payment method'}</option>
              {paymentMethods.map(method => <option key={method.id} value={method.id}>{method.name}</option>)}
            </select>
          </label>
          {selectedMethod && <>
            <label><span>Financial account <b>*</b></span>
              <select name="financial_account_id" value={form.financial_account_id} onChange={update} required>
                <option value="">{fundingAccounts.length ? 'Select account' : 'No eligible accounts'}</option>
                {fundingAccounts.map(account => (
                  <FundingAccountOption key={account.id} account={account}/>
                ))}
              </select>
            </label>
            <label><span>Payment date <b>*</b></span>
              <input name="payment_date" type="date" value={form.payment_date} onChange={update} required/>
            </label>
          </>}
          <label><span>Received date <b>*</b></span>
            <input name="received_date" type="date" value={form.received_date} onChange={update} required/>
          </label>
        </section>
      </div>
      <div className="modal-actions">
        <button type="button" className="text-button" onClick={onCancel} disabled={saving}>Cancel</button>
        <button className="primary-button" disabled={saving || loading}>
          {saving ? <><RefreshCw className="spin" size={14}/>Submitting…</> : 'Submit and record payment'}
        </button>
      </div>
  </form>;
}

async function loadExpenseSetup({ requireFundingAccounts = false } = {}) {
  const [setup, types, categories, items, accounts, financialAccounts] = await Promise.allSettled([
    accountingApi.expenseSetup(),
    loadAll(accountingApi.expenseTypes, ['expense_types', 'types']),
    loadAll(accountingApi.expenseCategories, ['expense_categories', 'categories']),
    loadAll(accountingApi.expenseItems, ['expense_items', 'items', 'expenses']),
    loadAll(accountingApi.chartAccountList, ['chart_accounts', 'accounts']),
    loadAll(query => accountingApi.financialAccounts(query), ['financial_accounts', 'accounts'], { perPage: 100 }),
  ]);
  if (requireFundingAccounts && financialAccounts.status === 'rejected') throw financialAccounts.reason;
  const hierarchy = setup.status === 'fulfilled' ? setupHierarchy(setup.value) : { types: [], categories: [], items: [] };
  return {
    types: types.status === 'fulfilled' && types.value.length ? types.value : hierarchy.types,
    categories: categories.status === 'fulfilled' && categories.value.length ? categories.value : hierarchy.categories,
    items: items.status === 'fulfilled' && items.value.length ? items.value : hierarchy.items,
    accounts: accounts.status === 'fulfilled' ? accounts.value : [],
    financialAccounts: financialAccounts.status === 'fulfilled' ? financialAccounts.value : [],
  };
}

function ExpenseTransactionCreatePage({ user, onNavigate, onCreated }) {
  const [setup, setSetup] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let current = true;
    setError('');
    loadExpenseSetup({ requireFundingAccounts: true })
      .then(result => current && setSetup(result))
      .catch(requestError => current && setError(expenseRequestError(requestError, 'Expense options could not be loaded.')));
    return () => { current = false; };
  }, [version]);

  return <main className="content inner-page expense-page">
    <ExpenseSectionNav active="new"/>
    <div className="title-row"><h1>Add expense transaction</h1></div>
    {setup
      ? <ExpenseTransactionForm setup={setup} user={user} onCancel={() => onNavigate('ledger')} onCreated={onCreated}/>
      : <section className="panel"><ExpenseState loading={!error} error={error} retry={() => setVersion(value => value + 1)}/></section>}
  </main>;
}

function LedgerPage({ approvalOnly, onNavigate, user, initialNotice }) {
  const requestedExpenseId = new URLSearchParams(window.location.search).get('expense_id');
  const requestedSearch = new URLSearchParams(window.location.search).get('search') || '';
  const [records, setRecords] = useState([]);
  const [setup, setSetup] = useState({ types: [], categories: [], items: [], accounts: [], financialAccounts: [] });
  const [filters, setFilters] = useState({ query: requestedSearch, from: '', to: '', type: '', category: '', item: '', account: '', financialAccount: '', source: approvalOnly ? 'manual' : 'all', approval: approvalOnly ? 'pending' : 'all', received: 'all' });
  const [appliedFilters, setAppliedFilters] = useState({ query: requestedSearch, from: '', to: '', type: '', category: '', item: '', account: '', financialAccount: '', source: approvalOnly ? 'manual' : 'all', approval: approvalOnly ? 'pending' : 'all', received: 'all' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(initialNotice);
  const [version, setVersion] = useState(0);
  const [details, setDetails] = useState(null);
  const [decision, setDecision] = useState(null);
  const [reason, setReason] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [saving, setSaving] = useState(false);
  const sessionCanApprove = useMemo(() => userCanApproveExpenses(user), [user]);
  useEffect(() => {
    setFilters(current => ({ ...current, source: approvalOnly ? 'manual' : 'all', approval: approvalOnly ? 'pending' : 'all' }));
    setAppliedFilters(current => ({ ...current, source: approvalOnly ? 'manual' : 'all', approval: approvalOnly ? 'pending' : 'all' }));
  }, [approvalOnly]);
  useEffect(() => {
    let current = true;
    setLoading(true); setError('');
    Promise.all([
      loadAll(
        approvalOnly ? accountingApi.expenses : accountingApi.expenseLedger,
        approvalOnly ? ['expenses', 'records'] : ['ledger', 'expenses', 'records'],
        { perPage: 100 },
      ),
      loadExpenseSetup(),
    ]).then(([ledgerRecords, expenseSetup]) => {
      if (!current) return;
      setRecords(ledgerRecords);
      setSetup(expenseSetup);
    }).catch(requestError => current && setError(requestError.message || 'The expense ledger could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [approvalOnly, version]);
  const typeMap = useMemo(() => new Map(setup.types.map(record => [String(typeId(record)), record])), [setup.types]);
  const categoryMap = useMemo(() => new Map(setup.categories.map(record => [String(categoryId(record)), record])), [setup.categories]);
  const itemMap = useMemo(() => new Map(setup.items.map(record => [String(itemId(record)), record])), [setup.items]);
  const accountMap = useMemo(() => new Map(setup.accounts.map(record => [String(accountId(record)), record])), [setup.accounts]);
  const groupedFinancialAccounts = useMemo(() => financialAccountGroupOrder.map(([key, label]) => ({
    key,
    label,
    accounts: setup.financialAccounts.filter(record => financialAccountGroup(record) === key),
  })).filter(group => group.accounts.length), [setup.financialAccounts]);
  const rows = useMemo(() => records.map((record, index) => {
    const system = systemRecord(record);
    const linkedItemId = field(record, 'expense_item_id', 'item_id', 'expense_v2_id'); const linkedItem = itemMap.get(String(linkedItemId));
    const linkedCategoryId = field(record, 'expense_category_id', 'category_id') || field(linkedItem, 'expense_category_id', 'category_id'); const linkedCategory = categoryMap.get(String(linkedCategoryId));
    const linkedTypeId = field(record, 'expense_type_id', 'type_id') || field(linkedItem, 'expense_type_id', 'type_id') || field(linkedCategory, 'expense_type_id', 'type_id'); const linkedType = typeMap.get(String(linkedTypeId));
    const linkedAccountId = field(record, 'chart_account_id', 'chart_of_account_id', 'account_id') || field(linkedItem, 'chart_account_id', 'chart_of_account_id', 'account_id'); const linkedAccount = accountMap.get(String(linkedAccountId));
    const permission = field(record, 'can_approve', 'can_decide', 'is_approver');
    return {
      raw: record, key: `${system ? 'system' : 'manual'}-${expenseId(record) || field(record, 'source_id', 'reference') || index}-${index}`, id: expenseId(record),
      date: field(record, 'expense_date', 'transaction_date', 'posted_at', 'date', 'created_at'), reference: displayText(field(record, 'reference', 'reference_no', 'reference_number', 'transaction_reference', 'source_reference')),
      itemId: linkedItemId, itemName: relatedText(record, ['expense_item_name', 'expense_name', 'item_name', 'expense_item'], ['name', 'expense_name']) || itemName(linkedItem) || 'Unclassified expense',
      typeId: linkedTypeId, typeName: typeName(record) || typeName(linkedType, true) || '—', categoryId: linkedCategoryId, categoryName: categoryName(record) || categoryName(linkedCategory, true) || '—',
      accountId: linkedAccountId, accountName: accountName(record) || accountName(linkedAccount, true) || '—', accountCode: accountCode(record) || accountCode(linkedAccount, true),
      system, source: system ? 'System' : 'Manual', amount: Number(String(field(record, 'amount', 'expense_amount', 'total_amount', 'interest_amount') || 0).replaceAll(',', '')) || 0, currency: field(record, 'currency', 'currency_code') || 'PHP',
      approval: approvalLabel(record, system), received: receivedLabel(record), createdBy: displayText(field(record, 'creator_name', 'created_by_name', 'requestor_name', 'user_name', 'created_by', 'creator')), decidedBy: displayText(field(record, 'approver_name', 'approved_by_name', 'rejected_by_name', 'decided_by_name', 'approved_by', 'approver')),
      payee: displayText(field(record, 'payee_name', 'payee', 'vendor', 'source_entity_name')), notes: displayText(field(record, 'notes', 'details', 'description', 'remarks')), rejectionReason: displayText(field(record, 'rejection_reason', 'reject_reason', 'reason')), canDecide: permission === '' ? sessionCanApprove : truthy(permission),
      creditCardId: record.financial_account_id || record.credit_card?.id,
      creditCardName: record.credit_card?.name || '',
      statementId: record.payment_obligation_id || record.statement?.id,
      statementNumber: record.statement?.number || '',
      adjustmentId: record.financial_account_adjustment_id || record.adjustment?.id,
      adjustmentNumber: record.adjustment?.number || '',
      chequeId: record.cheque_id || record.cheque?.id,
      chequeNumber: record.cheque?.cheque_number || '',
      chequeSettlementId: record.cheque_settlement_id || record.cheque_settlement?.id,
      paymentMethods: record.payment_method_names?.join(', '),
      paymentAccounts: record.payment_account_names?.join(', '),
      financialAccountId: record.financial_account_id || record.financial_account?.id || record.credit_card?.id || '',
      financialAccountName: displayText(record.financial_account || record.credit_card, '—'),
      financialInstitutionName: displayText(record.financial_account?.institution || record.credit_card?.institution, ''),
    };
  }), [records, itemMap, categoryMap, typeMap, accountMap, sessionCanApprove]);
  const availableCategories = filters.type
    ? setup.categories.filter(record => String(field(record, 'expense_type_id', 'type_id')) === String(filters.type))
    : [];
  const availableItems = filters.type
    ? setup.items.filter(record => {
      const category = categoryMap.get(String(field(record, 'expense_category_id', 'category_id')));
      const linkedTypeId = field(record, 'expense_type_id', 'type_id') || field(category, 'expense_type_id', 'type_id');
      return String(linkedTypeId) === String(filters.type)
        && (!filters.category || String(field(record, 'expense_category_id', 'category_id')) === String(filters.category));
    })
    : [];
  const visible = useMemo(() => {
    const term = appliedFilters.query.trim().toLowerCase();
    return rows.filter(row => {
      const text = [row.reference, row.itemName, row.typeName, row.categoryName, row.accountName, row.accountCode, row.financialAccountName, row.financialInstitutionName, row.createdBy, row.decidedBy, row.payee, row.notes].join(' ').toLowerCase(); const day = isoExpenseDay(row.date);
      return (!term || text.includes(term)) && (!appliedFilters.from || day >= appliedFilters.from) && (!appliedFilters.to || day <= appliedFilters.to) && (!appliedFilters.type || String(row.typeId) === String(appliedFilters.type)) && (!appliedFilters.category || String(row.categoryId) === String(appliedFilters.category)) && (!appliedFilters.item || String(row.itemId) === String(appliedFilters.item)) && (!appliedFilters.account || String(row.accountId) === String(appliedFilters.account)) && (!appliedFilters.financialAccount || String(row.financialAccountId) === String(appliedFilters.financialAccount)) && (appliedFilters.source === 'all' || row.source.toLowerCase() === appliedFilters.source) && (appliedFilters.approval === 'all' || row.approval.toLowerCase() === appliedFilters.approval) && (appliedFilters.received === 'all' || slug(row.received) === appliedFilters.received);
    });
  }, [rows, appliedFilters]);
  useEffect(() => {
    if (!requestedExpenseId || details || rows.length === 0) return;
    const requested = rows.find(row => String(row.id) === String(requestedExpenseId));
    if (requested) setDetails(requested);
  }, [requestedExpenseId, rows, details]);
  const pending = rows.filter(row => !row.system && row.approval === 'Pending').length;
  const systemCount = visible.filter(row => row.system).length;
  const totals = visible.reduce((byCurrency, row) => {
    const currency = /^[A-Z]{3}$/.test(String(row.currency).toUpperCase()) ? String(row.currency).toUpperCase() : 'PHP';
    byCurrency.set(currency, (byCurrency.get(currency) || 0) + row.amount);
    return byCurrency;
  }, new Map());
  const totalLabel = [...totals.entries()].map(([currency, amount]) => moneyExpense(amount, currency)).join(' + ') || moneyExpense(0);
  const updateFilter = event => { const { name, value } = event.target; setFilters(current => ({ ...current, [name]: value, ...(name === 'type' ? { category: '', item: '' } : {}), ...(name === 'category' ? { item: '' } : {}) })); };
  const submitFilters = event => { event.preventDefault(); setAppliedFilters({ ...filters }); };
  const clearFilters = () => {
    const cleared = { query: '', from: '', to: '', type: '', category: '', item: '', account: '', financialAccount: '', source: approvalOnly ? 'manual' : 'all', approval: approvalOnly ? 'pending' : 'all', received: 'all' };
    setFilters(cleared);
    setAppliedFilters(cleared);
  };
  const isPending = row => !row.system && row.approval === 'Pending' && row.canDecide;
  const decide = (row, action) => { setDetails(null); setDecision({ row, action }); setReason(''); setDecisionError(''); };
  const submitDecision = async () => {
    if (!decision?.row?.id) return;
    if (decision.action === 'reject' && !reason.trim()) { setDecisionError('Enter a rejection reason so the requestor knows what to correct.'); return; }
    setSaving(true); setDecisionError('');
    try {
      if (decision.action === 'approve') await accountingApi.approveExpense(decision.row.id);
      else await accountingApi.rejectExpense(decision.row.id, reason.trim());
      setNotice(`Expense ${decision.action === 'approve' ? 'approved' : 'rejected'} successfully.`); setDecision(null); setDetails(null); setVersion(value => value + 1);
    } catch (requestError) { setDecisionError(requestError.message || `The expense could not be ${decision.action}d.`); }
    finally { setSaving(false); }
  };
  useEffect(() => {
    if (!details && !decision) return undefined;
    const closeOnEscape = event => {
      if (event.key !== 'Escape' || saving) return;
      if (decision) setDecision(null);
      else setDetails(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [details, decision, saving]);
  return <main className="content inner-page expense-page">
<ExpenseSectionNav active={approvalOnly ? 'approvals' : 'ledger'} onNavigate={onNavigate}/>
<div className="title-row">
<div>
<p className="eyebrow">EXPENSE TRANSACTION</p>
<h1>{approvalOnly ? 'Pending Expense Approvals' : 'Expense Ledger'}</h1>
<p>{approvalOnly ? 'Review manual expense requests without changing system-generated entries.' : 'Manual expenses and automatic bank, credit-card, and borrowed-loan interest in one ledger.'}</p>
</div>
<div className="expense-title-actions">
<AppLink href={pagePath('expenses', null, { view: 'ledger' })} className={!approvalOnly ? 'expense-view-button active' : 'expense-view-button'}>Ledger</AppLink>
<button type="button" className="icon-button" onClick={() => setVersion(value => value + 1)} aria-label="Refresh expenses">
<RefreshCw className={loading ? 'spin' : ''} size={17}/>
</button>
</div>
</div>{notice && <div className="expense-notice">
<Check size={16}/>
<span>{notice}</span>
<button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">
<X size={14}/>
</button>
</div>}<section className="summary-strip expense-summary">
<div>
<span>Visible total</span>
<strong>{totalLabel}</strong>
</div>
<div>
<span>Pending approval</span>
<strong>{pending}</strong>
</div>
<div>
<span>System entries</span>
<strong>{systemCount}</strong>
</div>
</section>
<section className="panel expense-filter-panel">
<div className="expense-panel-head">
<div>
<h2>Filter expenses</h2>
<p>Search references, payees, accounts, creators, and the legacy hierarchy.</p>
</div>
<button type="button" className="link-button" onClick={clearFilters}>Clear filters</button>
</div>
<form className="expense-filter-grid" onSubmit={submitFilters}>
<label>Search<span>
<Search size={14}/>
<input name="query" value={filters.query} onChange={updateFilter} placeholder="Reference, payee, account…"/>
</span>
</label>
<label>Date from<input name="from" type="date" value={filters.from} onChange={updateFilter}/>
</label>
<label>Date to<input name="to" type="date" min={filters.from} value={filters.to} onChange={updateFilter}/>
</label>
<label>Expense type<select name="type" value={filters.type} onChange={updateFilter}>
<option value="">All types</option>{setup.types.map(record => <option key={typeId(record)} value={typeId(record)}>{typeName(record, true)}</option>)}</select>
</label>
<label>Category<select name="category" value={filters.category} onChange={updateFilter}>
<option value="">All categories</option>{availableCategories.map(record => <option key={categoryId(record)} value={categoryId(record)}>{categoryName(record, true)}</option>)}</select>
</label>
<label>Expense<select name="item" value={filters.item} onChange={updateFilter}>
<option value="">All expenses</option>{availableItems.map(record => <option key={itemId(record)} value={itemId(record)}>{itemName(record)}</option>)}</select>
</label>
<label>Chart account<select name="account" value={filters.account} onChange={updateFilter}>
<option value="">All accounts</option>{setup.accounts.map(record => <option key={accountId(record)} value={accountId(record)}>{accountCode(record, true)} · {accountName(record, true)}</option>)}</select>
</label>
<label>Financial account<select name="financialAccount" value={filters.financialAccount} onChange={updateFilter}>
<option value="">All financial accounts</option>{groupedFinancialAccounts.map(group => <optgroup key={group.key} label={group.label}>{group.accounts.map(record => <option key={record.id} value={record.id}>{financialAccountOptionLabel(record)}</option>)}</optgroup>)}</select>
</label>
<label>Source<select name="source" value={filters.source} onChange={updateFilter}>
<option value="all">All sources</option>
<option value="manual">Manual</option>
<option value="system">System</option>
</select>
</label>
<label>Approval<select name="approval" value={filters.approval} onChange={updateFilter}>
<option value="all">All statuses</option>
<option value="pending">Pending</option>
<option value="approved">Approved</option>
<option value="rejected">Rejected</option>
<option value="system">System</option>
</select>
</label>
<label>Received<select name="received" value={filters.received} onChange={updateFilter}>
<option value="all">All statuses</option>
<option value="received">Received</option>
<option value="not-received">Not received</option>
<option value="not-specified">Not specified</option>
</select>
</label>
<div className="expense-filter-actions"><button type="submit" className="primary-button"><Search size={14}/>Submit</button></div>
</form>
</section>
<section className="panel expense-panel expense-ledger-panel">
<div className="expense-panel-head">
<div>
<h2>{approvalOnly ? 'Manual expense requests' : 'All expense entries'}</h2>
<p>{visible.length} result{visible.length === 1 ? '' : 's'} · System entries are read-only.</p>
</div>
</div>
<ExpenseState loading={loading} error={error} retry={() => setVersion(value => value + 1)} empty={!visible.length} icon={ReceiptText} emptyTitle="No expense entries found" emptyCopy="Change the filters or refresh the ledger."/>{!loading && !error && visible.length > 0 && <div className="expense-table-wrap">
<table className="expense-table expense-ledger-table">
<thead>
<tr>
<th>Date</th>
<th>Reference</th>
<th>Expense</th>
<th>Type / category</th>
<th>Chart account</th>
<th>Source</th>
<th>Amount</th>
<th>Received</th>
<th>Approval</th>
<th>Created by</th>
<th>Decided by</th>
<th>Actions</th>
</tr>
</thead>
<tbody>{visible.map(row => <tr key={row.key} className={row.system ? 'system-row' : ''}>
<td>{dateExpense(row.date)}</td>
<td>
<code>{row.reference}</code>
</td>
<td>
<strong>{row.itemName}</strong>{row.payee !== '—' && <small>{row.payee}</small>}</td>
<td>{row.typeName}<small>{row.categoryName}</small>
</td>
<td>{row.accountCode && <code>{row.accountCode}</code>} {row.accountName}</td>
<td>
<ExpenseChip tone={row.system ? 'system' : 'manual'}>{row.source}</ExpenseChip>
</td>
<td className="expense-amount">{moneyExpense(row.amount, row.currency)}</td>
<td>
<ExpenseChip tone={slug(row.received)}>{row.received}</ExpenseChip>
</td>
<td>
<ExpenseChip tone={slug(row.approval)}>{row.approval}</ExpenseChip>
</td>
<td>{row.createdBy}</td>
<td>{row.decidedBy}</td>
<td className="expense-actions">
<button type="button" onClick={() => setDetails(row)}>
<Eye size={13}/>Details</button>{isPending(row) && <>
<button type="button" className="approve" onClick={() => decide(row, 'approve')}>Approve</button>
<button type="button" className="reject" onClick={() => decide(row, 'reject')}>Reject</button>
</>}</td>
</tr>)}</tbody>
</table>
</div>}</section>{details && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && setDetails(null)}>
<div className="modal expense-modal" role="dialog" aria-modal="true" aria-labelledby="expense-details-title">
<div className="modal-head">
<div>
<p className="eyebrow">EXPENSE TRANSACTION</p>
<h2 id="expense-details-title">{details.itemName}</h2>
<small>{details.reference}</small>
</div>
<button type="button" className="icon-button" onClick={() => setDetails(null)} aria-label="Close expense details">
<X size={18}/>
</button>
</div>
<div className="expense-detail-grid">
<div>
<span>Date</span>
<strong>{dateExpense(details.date)}</strong>
</div>
<div>
<span>Amount</span>
<strong>{moneyExpense(details.amount, details.currency)}</strong>
</div>
<div>
<span>Source</span>
<strong>{details.source}</strong>
</div>
<div>
<span>Approval</span>
<strong>{details.approval}</strong>
</div>
<div>
<span>Expense type</span>
<strong>{details.typeName}</strong>
</div>
<div>
<span>Category</span>
<strong>{details.categoryName}</strong>
</div>
<div>
<span>Chart account</span>
<strong>{details.accountCode ? `${details.accountCode} · ` : ''}{details.accountName}</strong>
</div>
<div>
<span>Financial account</span>
<strong>{details.paymentAccounts || [details.financialAccountName, details.financialInstitutionName].filter(Boolean).join(' · ')}</strong>
</div>
{details.paymentMethods && <div>
<span>Payment method</span>
<strong>{details.paymentMethods}</strong>
</div>}
<div>
<span>Received</span>
<strong>{details.received}</strong>
</div>
<div>
<span>Payee / source</span>
<strong>{details.payee}</strong>
</div>
<div>
<span>Created by</span>
<strong>{details.createdBy}</strong>
</div>
<div>
<span>Decided by</span>
<strong>{details.decidedBy}</strong>
</div>
<div>
<span>Rejection reason</span>
<strong>{details.rejectionReason}</strong>
</div>
{details.creditCardId && <div>
<span>Credit card</span>
<strong>{details.creditCardName || `Card #${details.creditCardId}`}</strong>
</div>}
{details.statementId && <div>
<span>Card statement</span>
<strong>{details.statementNumber || `Statement #${details.statementId}`}</strong>
</div>}
{details.adjustmentId && <div>
<span>Linked adjustment</span>
<strong>{details.adjustmentNumber || `Adjustment #${details.adjustmentId}`}</strong>
</div>}
{details.chequeId && <div>
<span>Linked cheque</span>
<strong>{details.chequeNumber || `Cheque #${details.chequeId}`}</strong>
</div>}
{details.chequeSettlementId && <div>
<span>Cheque settlement</span>
<strong>Settlement #{details.chequeSettlementId}</strong>
</div>}
<div className="wide">
<span>Notes</span>
<strong>{details.notes}</strong>
</div>
</div>
<div className="modal-actions">
<button type="button" className="text-button" onClick={() => setDetails(null)}>Close</button>{isPending(details) && <>
<button type="button" className="secondary-button danger" onClick={() => decide(details, 'reject')}>Reject</button>
<button type="button" className="primary-button" onClick={() => decide(details, 'approve')}>Approve expense</button>
</>}</div>
</div>
</div>}{decision && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !saving && setDecision(null)}>
<div className="modal expense-modal decision-modal" role="dialog" aria-modal="true" aria-labelledby="expense-decision-title">
<div className="modal-head">
<div>
<p className="eyebrow">EXPENSE APPROVAL</p>
<h2 id="expense-decision-title">{decision.action === 'approve' ? 'Approve expense' : 'Reject expense'}</h2>
<small>{decision.row.itemName} · {decision.row.reference}</small>
</div>
<button type="button" className="icon-button" onClick={() => setDecision(null)} disabled={saving} aria-label="Close expense approval">
<X size={18}/>
</button>
</div>{decisionError && <div className="expense-inline-error">
<CircleHelp size={15}/>{decisionError}</div>}<p>{decision.action === 'approve' ? 'Confirm that this manual expense is accurate and ready to post.' : 'The requestor will see this reason and can correct the expense before resubmitting.'}</p>{decision.action === 'reject' && <label>Rejection reason<textarea autoFocus value={reason} onChange={event => setReason(event.target.value)} maxLength={500} rows={4} placeholder="Explain what must be corrected…"/>
</label>}<div className="modal-actions">
<button type="button" className="text-button" onClick={() => setDecision(null)} disabled={saving}>Cancel</button>
<button type="button" className={decision.action === 'approve' ? 'primary-button' : 'primary-button danger'} onClick={submitDecision} disabled={saving} autoFocus={decision.action === 'approve'}>{saving ? <>
<RefreshCw className="spin" size={14}/>Saving…</> : decision.action === 'approve' ? 'Approve expense' : 'Reject expense'}</button>
</div>
</div>
</div>}</main>;
}

export default function ExpensesWorkspace({ view = 'ledger', onNavigate, user }) {
  const [lastCreated, setLastCreated] = useState(false);
  if (view === 'chart-accounts') return <ChartAccountsPage onNavigate={onNavigate}/>;
  if (view === 'types' || view === 'categories' || view === 'items') return <ExpenseMasterPage view={view} onNavigate={onNavigate}/>;
  if (view === 'new') return <ExpenseTransactionCreatePage user={user} onNavigate={nextView => {
    setLastCreated(false);
    onNavigate(nextView);
  }} onCreated={() => {
    setLastCreated(true);
    onNavigate('ledger');
  }}/>;
  return <LedgerPage approvalOnly={view === 'approvals'} onNavigate={onNavigate} user={user}
    initialNotice={lastCreated && view === 'ledger' ? 'Expense transaction created successfully.' : ''}/>;
}
