import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, BadgeDollarSign,
  Banknote, Bell, BookOpen, Building2, CalendarDays, Check, ChevronDown,
  ChevronRight, CircleHelp, CreditCard, Download, Eye, EyeOff, FileBarChart, Landmark,
  LayoutDashboard, Menu, MoreHorizontal, Plus, ReceiptText, RefreshCw,
  LockKeyhole, LogOut, Mail, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Store, Users,
  WalletCards, X, Zap
} from 'lucide-react';
import './styles.css';
import { accountingApi, authApi } from './api.js';

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 });

const pagePaths = {
  dashboard: '/',
  accounts: '/financial-accounts',
  payments: '/payments',
  reconciliation: '/reconciliation',
  transfers: '/transfers',
  'credit-cards': '/credit-cards',
  ledger: '/general-ledger',
  reports: '/reports',
  interbranch: '/interbranch',
};

function pageFromPath(pathname) {
  if (pathname === '/financial-accounts' || pathname.startsWith('/financial-accounts/')) return 'accounts';
  return Object.entries(pagePaths).find(([, path]) => path === pathname)?.[0] || 'dashboard';
}

const navGroups = [
  { label: 'Overview', items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  { label: 'Money', items: [
    { id: 'accounts', label: 'Financial accounts', icon: Landmark, count: 8 },
    { id: 'payments', label: 'Payments', icon: BadgeDollarSign },
    { id: 'reconciliation', label: 'Reconciliation', icon: RefreshCw, count: 6 },
    { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
    { id: 'credit-cards', label: 'Credit cards', icon: CreditCard },
  ] },
  { label: 'Accounting', items: [
    { id: 'ledger', label: 'General ledger', icon: BookOpen },
    { id: 'reports', label: 'Reports', icon: FileBarChart },
    { id: 'interbranch', label: 'Interbranch', icon: Building2 },
  ] },
];

const accountData = [
  { id: 1, name: 'BDO Savings', mask: '•••• 4821', type: 'Bank', balance: 1834250.40, trend: 8.2, color: '#234a3b', initials: 'BD' },
  { id: 2, name: 'GCash — Ced', mask: '•••• 0917', type: 'E-wallet', balance: 248650.75, trend: 12.4, color: '#2671ea', initials: 'G' },
  { id: 3, name: 'Commonwealth Cash', mask: 'Cash drawer', type: 'Cash', balance: 128450.00, trend: -2.1, color: '#d58a3a', initials: 'CW' },
  { id: 4, name: 'RCBC Credit Card', mask: '•••• 7734', type: 'Credit card', balance: -186420.50, trend: -5.3, color: '#872f42', initials: 'RC' },
];

const activity = [
  { type: 'in', title: 'Customer payment', meta: 'Commonwealth · OR-28491', account: 'BDO Savings', amount: 24500, time: '10:42 AM', status: 'Posted' },
  { type: 'out', title: 'Supplier payment', meta: 'Makati · PO-10882', account: 'BDO Savings', amount: -18650, time: '9:18 AM', status: 'Posted' },
  { type: 'in', title: 'Customer payment', meta: 'Fairview · INV-8912', account: 'GCash — Ced', amount: 8450, time: 'Yesterday', status: 'Review' },
  { type: 'transfer', title: 'Account transfer', meta: 'TRF-00481', account: 'GCash → BDO', amount: 35000, time: 'Yesterday', status: 'Posted' },
  { type: 'out', title: 'Expense payment', meta: 'Main office · EXP-2451', account: 'BDO Savings', amount: -7280, time: 'Oct 9', status: 'Posted' },
];

const obligations = [
  { vendor: 'RCBC Credit Card', ref: 'Statement • Oct 2026', due: 'Oct 14', amount: 186420.50, urgency: 'Due in 3 days' },
  { vendor: 'Flour & Co.', ref: 'PO-10879', due: 'Oct 18', amount: 64800, urgency: 'Due in 7 days' },
  { vendor: 'Manila Electric', ref: 'EXP-2449', due: 'Oct 22', amount: 21940.20, urgency: 'Due in 11 days' },
];

const trendValues = [47, 52, 49, 62, 58, 71, 67, 78, 82, 76, 91, 86, 98, 94];

function Logo() {
  return <div className="logo"><span className="logo-mark"><span /><span /><span /></span><span>Ledgerly</span></div>;
}

function Sidebar({ active, setActive, open, close, user, onLogout }) {
  return <>
    {open && <button className="scrim" onClick={close} aria-label="Close navigation" />}
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-top"><Logo /><button className="mobile-close" onClick={close}><X size={20}/></button></div>
      <div className="company-switcher">
        <div className="company-avatar">BS</div>
        <div><strong>Baking Store Co.</strong><span>8 branches</span></div>
        <ChevronDown size={16} />
      </div>
      <nav>
        {navGroups.map(group => <div className="nav-group" key={group.label}>
          <p>{group.label}</p>
          {group.items.map(item => <button key={item.id} className={active === item.id ? 'active' : ''} onClick={() => { setActive(item.id); close(); }}>
            <item.icon size={18}/><span>{item.label}</span>{item.count && <em>{item.count}</em>}
          </button>)}
        </div>)}
      </nav>
      <div className="sidebar-footer">
        <button><CircleHelp size={18}/><span>Help center</span></button>
        <button><Settings size={18}/><span>Settings</span></button>
        <button onClick={onLogout}><LogOut size={18}/><span>Sign out</span></button>
        <div className="user-card"><div className="avatar">{(user?.name || user?.username || 'User').split(/\s+/).map(part => part[0]).join('').slice(0,2).toUpperCase()}</div><div><strong>{user?.name || user?.username || 'Accounting user'}</strong><span>{String(user?.role || 'viewer').replaceAll('_', ' ')}</span></div><MoreHorizontal size={18}/></div>
      </div>
    </aside>
  </>;
}

function Header({ active, onMenu, onNew }) {
  const title = navGroups.flatMap(g => g.items).find(i => i.id === active)?.label || 'Dashboard';
  return <header>
    <button className="menu-button" onClick={onMenu}><Menu size={21}/></button>
    <div className="page-heading"><span>Accounting</span><ChevronRight size={14}/><strong>{title}</strong></div>
    <div className="header-actions">
      <label className="search-box"><Search size={17}/><input placeholder="Search anything…"/><kbd>⌘ K</kbd></label>
      <button className="icon-button" aria-label="Notifications"><Bell size={19}/><span className="notification-dot"/></button>
      <button className="primary-button" onClick={onNew}><Plus size={18}/>New transaction</button>
    </div>
  </header>;
}

function MiniChart() {
  const points = trendValues.map((value, index) => `${(index / (trendValues.length - 1)) * 560},${130 - value}`).join(' ');
  return <div className="chart-wrap">
    <svg viewBox="0 0 560 140" preserveAspectRatio="none" aria-label="Cash flow trend chart">
      <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#37765c" stopOpacity=".24"/><stop offset="1" stopColor="#37765c" stopOpacity="0"/></linearGradient></defs>
      {[24,54,84,114].map(y => <line key={y} x1="0" x2="560" y1={y} y2={y} stroke="#e9eee9" strokeWidth="1" strokeDasharray="4 5"/>)}
      <polygon points={`0,140 ${points} 560,140`} fill="url(#area)"/>
      <polyline points={points} fill="none" stroke="#2f6d53" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="560" cy={130 - trendValues.at(-1)} r="5" fill="#fff" stroke="#2f6d53" strokeWidth="3"/>
    </svg>
    <div className="chart-labels"><span>Sep 12</span><span>Sep 19</span><span>Sep 26</span><span>Oct 3</span><span>Oct 10</span></div>
  </div>;
}

function Dashboard({ onNavigate }) {
  return <main className="content">
    <section className="welcome-row">
      <div><p className="eyebrow">SUNDAY, 11 OCTOBER</p><h1>Good morning, Ced.</h1><p>Here’s the financial pulse across your business today.</p></div>
      <button className="date-button"><CalendarDays size={17}/>Sep 12 – Oct 11<ChevronDown size={15}/></button>
    </section>

    <section className="metric-grid">
      <article className="metric-card featured"><div className="metric-top"><span>Total cash balance</span><div className="metric-icon"><WalletCards size={19}/></div></div><strong>{peso.format(2211351.15)}</strong><div className="metric-foot"><span className="positive"><ArrowUpRight size={14}/>8.4%</span><span>vs. last period</span></div><div className="sparkline"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></article>
      <article className="metric-card"><div className="metric-top"><span>Collections</span><div className="metric-icon pale-green"><ArrowDownLeft size={19}/></div></div><strong>{peso.format(684290)}</strong><div className="metric-foot"><span className="positive"><ArrowUpRight size={14}/>12.8%</span><span>this month</span></div></article>
      <article className="metric-card"><div className="metric-top"><span>Payments</span><div className="metric-icon pale-amber"><ArrowUpRight size={19}/></div></div><strong>{peso.format(429840.55)}</strong><div className="metric-foot"><span className="negative"><ArrowUpRight size={14}/>4.1%</span><span>this month</span></div></article>
      <article className="metric-card"><div className="metric-top"><span>Upcoming dues</span><div className="metric-icon pale-red"><CalendarDays size={19}/></div></div><strong>{peso.format(273160.70)}</strong><div className="metric-foot"><span className="warning">5 obligations</span><span>next 14 days</span></div></article>
    </section>

    <section className="dashboard-grid">
      <article className="panel cashflow-panel">
        <div className="panel-head"><div><h2>Cash flow</h2><p>Money in and out across all accounts</p></div><button className="ghost-button">Last 30 days<ChevronDown size={15}/></button></div>
        <div className="cashflow-summary"><div><span>Money in</span><strong>{peso.format(684290)}</strong></div><div><span>Money out</span><strong>{peso.format(429840.55)}</strong></div><div><span>Net cash flow</span><strong className="green">+{peso.format(254449.45)}</strong></div></div>
        <MiniChart />
      </article>
      <article className="panel obligations-panel">
        <div className="panel-head"><div><h2>Upcoming dues</h2><p>Obligations requiring attention</p></div><button className="link-button" onClick={() => onNavigate('credit-cards')}>View all</button></div>
        <div className="due-list">{obligations.map((item, i) => <div className="due-row" key={item.ref}>
          <div className={`due-date ${i === 0 ? 'urgent' : ''}`}><strong>{item.due.split(' ')[1]}</strong><span>OCT</span></div>
          <div className="due-info"><strong>{item.vendor}</strong><span>{item.ref}</span></div>
          <div className="due-amount"><strong>{peso.format(item.amount)}</strong><span className={i === 0 ? 'red' : ''}>{item.urgency}</span></div>
        </div>)}</div>
      </article>
    </section>

    <section className="dashboard-grid lower-grid">
      <article className="panel accounts-panel">
        <div className="panel-head"><div><h2>Financial accounts</h2><p>Live balances from posted journal lines</p></div><button className="link-button" onClick={() => onNavigate('accounts')}>Manage accounts</button></div>
        <div className="account-list">{accountData.map(account => <button className="account-row" key={account.id} onClick={() => onNavigate('accounts')}>
          <span className="account-logo" style={{background: account.color}}>{account.initials}</span><span className="account-info"><strong>{account.name}</strong><span>{account.type} · {account.mask}</span></span><span className="account-balance"><strong className={account.balance < 0 ? 'red' : ''}>{peso.format(account.balance)}</strong><span className={account.trend >= 0 ? 'green' : 'red'}>{account.trend >= 0 ? '+' : ''}{account.trend}%</span></span><ChevronRight size={17}/>
        </button>)}</div>
      </article>
      <article className="panel activity-panel">
        <div className="panel-head"><div><h2>Recent activity</h2><p>Latest activity from every branch</p></div><button className="link-button" onClick={() => onNavigate('payments')}>View all</button></div>
        <div className="activity-list">{activity.slice(0,4).map((item, i) => <div className="activity-row" key={i}>
          <div className={`activity-icon ${item.type}`}>{item.type === 'in' ? <ArrowDownLeft size={17}/> : item.type === 'out' ? <ArrowUpRight size={17}/> : <ArrowLeftRight size={17}/>}</div>
          <div className="activity-info"><strong>{item.title}</strong><span>{item.meta}</span></div>
          <div className="activity-amount"><strong className={item.amount > 0 && item.type === 'in' ? 'green' : ''}>{item.amount > 0 && item.type === 'in' ? '+' : ''}{peso.format(item.amount)}</strong><span>{item.time}</span></div>
        </div>)}</div>
      </article>
    </section>
  </main>;
}

function StatusPill({ status }) { return <span className={`status ${status.toLowerCase()}`}>{status === 'Posted' && <Check size={12}/>} {status}</span>; }

function PaymentsPage({ title = 'Payments' }) {
  const [filter, setFilter] = useState('All');
  const filtered = filter === 'All' ? activity : activity.filter(x => x.status === filter);
  return <main className="content inner-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>{title}</h1><p>Monitor money movement across every branch and financial account.</p></div><button className="secondary-button"><Download size={17}/>Export</button></div>
    <section className="summary-strip"><div><span>Total volume</span><strong>{peso.format(938739.45)}</strong></div><div><span>Transactions</span><strong>184</strong></div><div><span>Needs review</span><strong className="amber">6</strong></div><div><span>Voided</span><strong>3</strong></div></section>
    <section className="panel table-panel">
      <div className="table-toolbar"><div className="segmented">{['All','Posted','Review'].map(x => <button key={x} className={filter === x ? 'active' : ''} onClick={() => setFilter(x)}>{x}</button>)}</div><div className="toolbar-right"><label className="small-search"><Search size={16}/><input placeholder="Search transactions"/></label><button className="icon-text"><SlidersHorizontal size={16}/>Filter</button></div></div>
      <div className="data-table"><div className="table-row table-head"><span>Transaction</span><span>Branch</span><span>Account</span><span>Date</span><span>Status</span><span>Amount</span></div>
        {filtered.map((item,i) => <div className="table-row" key={i}><span><strong>{item.title}</strong><small>{item.meta.split(' · ').at(-1)}</small></span><span>{item.meta.split(' · ')[0]}</span><span>{item.account}</span><span>{item.time}</span><span><StatusPill status={item.status}/></span><span className={item.amount > 0 && item.type === 'in' ? 'green' : ''}><strong>{peso.format(item.amount)}</strong></span></div>)}
      </div>
    </section>
  </main>;
}

<<<<<<< Updated upstream
=======
function CashBalancePage({ onOpenAccount }) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    loadEveryPage(page => accountingApi.financialAccounts(`?active=1&page=${page}`))
      .then(records => current && setAccounts(records
        .map(normalizeAccount)
        .filter(account => ['cash', 'e_wallet', 'bank_account', 'checking_account'].includes(String(account.kind || '').toLowerCase()))))
      .catch(requestError => current && setError(requestError.message || 'Balances could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [refreshVersion]);

  const definitions = [
    { key: 'cash', label: 'Cash', kinds: ['cash'], Icon: Banknote },
    { key: 'e_wallet', label: 'E-wallet', kinds: ['e_wallet'], Icon: WalletCards },
    { key: 'online', label: 'Online / bank', kinds: ['bank_account'], Icon: Globe2 },
    { key: 'cheque', label: 'Cheque accounts', kinds: ['checking_account'], Icon: ReceiptText },
  ];
  const accountCategory = account => definitions.find(definition => definition.kinds.includes(String(account.kind || '').toLowerCase())) || definitions[0];
  const summaries = definitions.map(definition => {
    const matching = accounts.filter(account => definition.kinds.includes(String(account.kind || '').toLowerCase()));
    return { ...definition, count: matching.length, total: matching.reduce((sum, account) => sum + account.availableMoneyBalance, 0) };
  });
  const total = summaries.reduce((sum, summary) => sum + summary.total, 0);
  const normalizedSearch = search.trim().toLowerCase();
  const visibleAccounts = accounts.filter(account => {
    const category = accountCategory(account);
    const matchesType = typeFilter === 'all' || category.key === typeFilter;
    const matchesSearch = !normalizedSearch || [account.name, account.holderName, account.accountNumber, financialAccountInstitutionName(account), category.label]
      .some(value => String(value || '').toLowerCase().includes(normalizedSearch));
    return matchesType && matchesSearch;
  }).sort((left, right) => accountCategory(left).label.localeCompare(accountCategory(right).label) || left.name.localeCompare(right.name));

  return <main className="content inner-page balances-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>Balances</h1><p>Monitor all available cash, e-wallet, online-transfer, and cheque-account funds in one place.</p></div><div className="balances-title-actions"><button type="button" className="secondary-button" onClick={() => setRefreshVersion(value => value + 1)} disabled={loading}><RefreshCw className={loading ? 'spin' : ''} size={16}/>Refresh</button><AppLink href={pagePath('accounts')} className="secondary-button"><Landmark size={16}/>Manage accounts</AppLink></div></div>
    <section className="balances-total"><div><span>Total available money</span><strong>{peso.format(total)}</strong><small>Across {accounts.length} active liquid account{accounts.length === 1 ? '' : 's'}</small></div><div className="balances-total-note"><ShieldCheck size={18}/><span>Credit cards and loan limits are excluded. This view contains only money your business currently holds.</span></div></section>
    <section className="balance-type-grid">{summaries.map(summary => { const SummaryIcon = summary.Icon; return <button type="button" className={`balance-type-card ${typeFilter === summary.key ? 'active' : ''}`} key={summary.key} onClick={() => setTypeFilter(current => current === summary.key ? 'all' : summary.key)}><span><SummaryIcon size={18}/></span><div><small>{summary.label}</small><strong>{peso.format(summary.total)}</strong><em>{summary.count} account{summary.count === 1 ? '' : 's'}</em></div></button>; })}</section>
    <section className="panel balances-panel">
      <div className="balances-toolbar"><div><h2>All money accounts</h2><p>Select an account to review its deposits, debits, and running balance.</p></div><div className="balances-filters"><div className="segmented">{[{ key: 'all', label: 'All' }, ...definitions].map(option => <button type="button" key={option.key} className={typeFilter === option.key ? 'active' : ''} onClick={() => setTypeFilter(option.key)}>{option.label}</button>)}</div><label className="small-search balances-search"><Search size={16}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search account, bank, or number"/></label></div></div>
      {loading && <div className="account-state"><RefreshCw className="spin" size={22}/><h2>Loading balances…</h2></div>}
      {!loading && error && <div className="account-state error-state"><CircleHelp size={22}/><h2>Balances could not be loaded</h2><p>{error}</p></div>}
      {!loading && !error && visibleAccounts.length === 0 && <div className="account-state"><WalletCards size={22}/><h2>No accounts found</h2><p>Try another account type or search term.</p></div>}
      {!loading && !error && visibleAccounts.length > 0 && <div className="balances-table"><div className="balances-row head"><span>Account</span><span>Payment type</span><span>Institution / owner</span><span>Account number</span><span>Available balance</span><span/></div>{visibleAccounts.map(account => { const category = accountCategory(account); const TypeIcon = category.Icon; const institution = financialAccountInstitutionName(account); return <AppLink href={pagePath('accounts', account.id)} className="balances-row" key={account.id}><span className="balances-account"><i className="account-logo" style={{background: account.color}}>{account.initials}</i><span><strong>{account.name}</strong><small>{account.is_company_wide ? 'Company-wide' : account.owner_branch?.name || 'Selected branches'}</small></span></span><span className="balances-kind"><i><TypeIcon size={15}/></i><strong>{category.label}</strong></span><span><strong>{institution || account.holderName || 'Internal account'}</strong><small>{institution && account.holderName !== 'Not provided' ? account.holderName : 'Business funds'}</small></span><span><strong>{account.accountNumber}</strong><small>{account.currency || 'PHP'}</small></span><span className="balances-amount"><strong>{money(account.availableBalance, account.currency || 'PHP')}</strong><small>{balanceUpdatedLabel(account.balanceUpdatedAt)}</small></span><span><ChevronRight size={17}/></span></AppLink>; })}</div>}
    </section>
  </main>;
}

function payableMonthBounds(monthValue) {
  const [year, month] = monthValue.split('-').map(Number);
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0);
  return { start: localIsoDate(start), end: localIsoDate(end) };
}

function payableWeekBounds(anchorValue) {
  const anchor = new Date(`${anchorValue}T00:00:00`);
  const start = new Date(anchor);
  start.setDate(anchor.getDate() + (anchor.getDay() === 0 ? -6 : 1 - anchor.getDay()));
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start: localIsoDate(start), end: localIsoDate(end) };
}

function payableWeekValue(anchorValue) {
  const date = new Date(`${anchorValue}T00:00:00`);
  date.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7));
  const weekYear = date.getFullYear();
  const weekOne = new Date(weekYear, 0, 4);
  const weekNumber = 1 + Math.round(((date - weekOne) / 86400000 - 3 + ((weekOne.getDay() + 6) % 7)) / 7);
  return `${weekYear}-W${String(weekNumber).padStart(2, '0')}`;
}

function payableWeekAnchor(weekValue, fallback) {
  const match = String(weekValue || '').match(/^(\d{4})-W(\d{2})$/);
  if (!match) return fallback;
  const year = Number(match[1]);
  const week = Number(match[2]);
  const januaryFourth = new Date(year, 0, 4);
  const firstMonday = new Date(januaryFourth);
  firstMonday.setDate(januaryFourth.getDate() + (januaryFourth.getDay() === 0 ? -6 : 1 - januaryFourth.getDay()));
  firstMonday.setDate(firstMonday.getDate() + (week - 1) * 7);
  return localIsoDate(firstMonday);
}

function normalizePayableDate(value) {
  if (!value) return '';
  const raw = String(value).trim();
  const isoMatch = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) {
    const parsed = new Date(`${isoMatch[1]}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? '' : isoMatch[1];
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? '' : localIsoDate(parsed);
}

function payableCalendarDays(monthValue) {
  const [year, month] = monthValue.split('-').map(Number);
  const first = new Date(year, month - 1, 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return { date, iso: localIsoDate(date), inMonth: date.getMonth() === month - 1 };
  });
}

function payableWeekDays(anchorValue) {
  const bounds = payableWeekBounds(anchorValue);
  const start = new Date(`${bounds.start}T00:00:00`);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return { date, iso: localIsoDate(date), inMonth: true };
  });
}

function shiftPayableMonth(monthValue, amount) {
  const [year, month] = monthValue.split('-').map(Number);
  const shifted = new Date(year, month - 1 + amount, 1);
  return localIsoDate(shifted).slice(0, 7);
}

function PayablesPage() {
  const todayDate = localIsoDate(new Date());
  const currentMonth = localIsoDate(new Date()).slice(0, 7);
  const [periodMode, setPeriodMode] = useState('week');
  const [weekAnchor, setWeekAnchor] = useState(todayDate);
  const [month, setMonth] = useState(currentMonth);
  const [typeFilter, setTypeFilter] = useState('all');
  const [viewMode, setViewMode] = useState('list');
  const [search, setSearch] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [source, setSource] = useState({ cards: [], loans: [], loanDues: [], cheques: [] });
  const bounds = periodMode === 'all' ? { start: '2000-01-01', end: '2100-12-31' } : periodMode === 'week' ? payableWeekBounds(weekAnchor) : payableMonthBounds(month);

  useEffect(() => {
    let current = true;
    const asOf = localIsoDate(new Date());
    setLoading(true);
    setError('');
    Promise.all([
      loadEveryPage(page => accountingApi.obligations(`?type=credit_card_statement&page=${page}`)),
      loadEveryPage(page => accountingApi.loanList(`?direction=borrowed&status=active&as_of_date=${asOf}&per_page=100&page=${page}`)),
      accountingApi.loanInstallmentUpcomingDues(`?day_from=${bounds.start}&day_to=${bounds.end}&as_of_date=${asOf}&direction=borrowed&include_overdue=0&limit=100`),
      loadEveryPage(page => accountingApi.cheques(`?status=outstanding&per_page=100&page=${page}`)),
    ]).then(([cards, loans, loanDues, cheques]) => {
      if (!current) return;
      setSource({
        cards: cards.filter(item => ['open', 'partially_paid', 'overdue'].includes(item.status) && Number(item.balance_due || 0) > 0),
        loans: loans.filter(item => Number(item.balance_amount ?? item.balance_due ?? 0) > 0),
        loanDues: apiRecords(loanDues),
        cheques: cheques.filter(item => ['pending', 'deposited'].includes(item.status) && Number(item.amount || 0) > 0),
      });
    }).catch(requestError => current && setError(requestError.message || 'Payables could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [periodMode, weekAnchor, month, refreshVersion]);

  const withinPeriod = value => {
    const date = normalizePayableDate(value);
    return date && (periodMode === 'all' || (date >= bounds.start && date <= bounds.end));
  };
  const definitions = [
    { key: 'credit-card', keyword: 'CC', searchKeywords: ['cc', 'credit card', 'card'], label: 'Credit cards', Icon: CreditCard, href: pagePath('credit-cards', null, { view: 'upcoming' }) },
    { key: 'loan', keyword: 'LOAN', searchKeywords: ['loan', 'installment'], label: 'Loans', Icon: HandCoins, href: pagePath('loans', null, { view: 'upcoming' }) },
    { key: 'cheque', keyword: 'CHEQUE', searchKeywords: ['cheque', 'check'], label: 'Cheques', Icon: Banknote, href: pagePath('cheques', null, { view: 'due' }) },
  ];
  const cardRows = source.cards.filter(item => withinPeriod(item.due_date)).map(item => ({
    key: `card-${item.id}`,
    type: 'credit-card',
    title: item.financial_account?.name || 'Credit card statement',
    detail: item.financial_account?.institution?.name || item.number || 'Credit card',
    accountHolder: item.financial_account?.user_account?.name || '',
    reference: item.number || item.source_reference || `Statement ${item.id}`,
    dueDate: normalizePayableDate(item.due_date),
    amount: Number(item.balance_due || 0),
    currency: item.currency || 'PHP',
    status: item.status,
    href: item.financial_account_id ? pagePath('credit-cards', item.financial_account_id) : pagePath('credit-cards', null, { view: 'upcoming' }),
  }));
  const loanRows = source.loanDues.map(item => ({
    key: `loan-${item.id}`,
    type: 'loan',
    title: recordDisplayId('LOAN', item.loan_id || item.loan?.id, item.loan?.start_date || item.start_date || item.created_at),
    detail: item.party || item.display_person || item.financial_account || 'Borrowed loan',
    reference: `Installment ${item.installment_number || '—'} of ${item.term_months || '—'}`,
    dueDate: normalizePayableDate(item.due_date),
    amount: Number(item.amount_due || 0),
    currency: item.currency || 'PHP',
    status: item.status || (item.is_overdue ? 'overdue' : 'unpaid'),
    href: pagePath('loans', item.loan_id),
  })).filter(item => item.dueDate && withinPeriod(item.dueDate));
  const chequeRows = source.cheques.filter(item => withinPeriod(item.due_date)).map(item => ({
    key: `cheque-${item.id}`,
    type: 'cheque',
    title: item.cheque_number || `Cheque ${item.id}`,
    detail: item.financial_account?.name || item.counterparty?.name || 'Cheque account',
    reference: item.counterparty?.name || item.payment?.number || 'Outgoing cheque',
    dueDate: normalizePayableDate(item.due_date),
    amount: Number(item.amount || 0),
    currency: item.currency || 'PHP',
    status: item.monitoring_status || item.status,
    href: pagePath('cheques', null, { view: 'due' }),
  }));
  const monthlyRows = [...cardRows, ...loanRows, ...chequeRows].sort((left, right) => String(left.dueDate).localeCompare(String(right.dueDate)) || left.title.localeCompare(right.title));
  const overallByType = {
    'credit-card': source.cards.reduce((total, item) => total + Number(item.balance_due || 0), 0),
    loan: source.loans.reduce((total, item) => total + Number(item.balance_amount ?? item.balance_due ?? 0), 0),
    cheque: source.cheques.reduce((total, item) => total + Number(item.amount || 0), 0),
  };
  const monthByType = monthlyRows.reduce((totals, item) => ({ ...totals, [item.type]: (totals[item.type] || 0) + item.amount }), {});
  const overallTotal = Object.values(overallByType).reduce((total, value) => total + value, 0);
  const monthlyTotal = monthlyRows.reduce((total, item) => total + item.amount, 0);
  const normalizedSearch = search.trim().toLowerCase();
  const visibleRows = monthlyRows.filter(item => {
    const definition = definitions.find(option => option.key === item.type);
    const searchable = [item.title, item.detail, item.accountHolder, item.reference, item.status, definition?.keyword, definition?.label, ...(definition?.searchKeywords || [])];
    return (typeFilter === 'all' || item.type === typeFilter)
      && (!normalizedSearch || searchable.some(value => String(value || '').toLowerCase().includes(normalizedSearch)));
  });
  const selectedPeriodLabel = periodMode === 'all' ? 'All unpaid due dates' : periodMode === 'week'
    ? `${new Date(`${bounds.start}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })} – ${new Date(`${bounds.end}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}`
    : new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' }).format(new Date(`${bounds.start}T00:00:00`));
  const periodNoun = periodMode === 'all' ? 'date range' : periodMode === 'week' ? 'week' : 'month';
  const calendarDays = periodMode === 'week' ? payableWeekDays(weekAnchor) : payableCalendarDays(month);
  const calendarWeekdays = periodMode === 'week'
    ? calendarDays.map(day => day.date.toLocaleDateString('en-PH', { weekday: 'long' }))
    : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const movePeriod = amount => {
    if (periodMode === 'all') return;
    if (periodMode === 'week') {
      const date = new Date(`${weekAnchor}T00:00:00`);
      date.setDate(date.getDate() + amount * 7);
      setWeekAnchor(localIsoDate(date));
    } else setMonth(value => shiftPayableMonth(value, amount));
  };
  const goToCurrentPeriod = () => { setWeekAnchor(todayDate); setMonth(currentMonth); };
  const calendarRows = visibleRows.reduce((days, item) => {
    if (!days[item.dueDate]) days[item.dueDate] = [];
    days[item.dueDate].push(item);
    return days;
  }, {});

  return <main className="content inner-page payables-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>Payables</h1><p>Monitor unpaid credit-card statements, borrowed-loan installments, and outstanding cheques.</p></div><div className="payables-title-actions"><div className="segmented"><button type="button" className={periodMode === 'week' ? 'active' : ''} onClick={() => setPeriodMode('week')}>Week</button><button type="button" className={periodMode === 'month' ? 'active' : ''} onClick={() => setPeriodMode('month')}>Month</button><button type="button" className={periodMode === 'all' ? 'active' : ''} onClick={() => { setPeriodMode('all'); setViewMode('list'); }}>All</button></div>{periodMode !== 'all' && <label>Payable {periodNoun}{periodMode === 'week' ? <input type="week" value={payableWeekValue(weekAnchor)} onChange={event => setWeekAnchor(payableWeekAnchor(event.target.value, todayDate))}/> : <input type="month" value={month} onChange={event => setMonth(event.target.value || currentMonth)}/>}</label>}<button type="button" className="secondary-button" onClick={() => setRefreshVersion(value => value + 1)} disabled={loading}><RefreshCw className={loading ? 'spin' : ''} size={16}/>Refresh</button></div></div>
    <section className="payables-overview"><article className="overall"><span>Overall unpaid payables</span><strong>{peso.format(overallTotal)}</strong><small>All unpaid balances, regardless of due date</small></article><article className="monthly"><span>{periodMode === 'all' ? 'All unpaid items' : `Payable within ${selectedPeriodLabel}`}</span><strong>{peso.format(monthlyTotal)}</strong><small>{monthlyRows.length} due item{monthlyRows.length === 1 ? '' : 's'}{periodMode === 'all' ? ' across all due dates' : ` within this ${periodNoun} only`}</small></article></section>
    <section className="payable-type-grid">{definitions.map(definition => { const TypeIcon = definition.Icon; const count = monthlyRows.filter(item => item.type === definition.key).length; return <button type="button" className={`payable-type-card ${typeFilter === definition.key ? 'active' : ''}`} key={definition.key} onClick={() => setTypeFilter(current => current === definition.key ? 'all' : definition.key)}><span><TypeIcon size={18}/></span><div><small>{definition.label}</small><strong>{peso.format(monthByType[definition.key] || 0)}</strong><em>{count} due this {periodNoun} · {peso.format(overallByType[definition.key] || 0)} overall</em></div></button>; })}</section>
    <section className="panel payables-panel">
      <div className="payables-toolbar payables-calendar-toolbar"><div className="payables-calendar-heading">{periodMode !== 'all' && <div className="payables-month-navigation"><button type="button" aria-label={`Previous ${periodNoun}`} onClick={() => movePeriod(-1)}><ChevronLeft size={17}/></button><button type="button" className="today-button" onClick={goToCurrentPeriod}>Today</button><button type="button" aria-label={`Next ${periodNoun}`} onClick={() => movePeriod(1)}><ChevronRight size={17}/></button></div>}<div><h2>{selectedPeriodLabel}</h2><p>{visibleRows.length} visible due item{visibleRows.length === 1 ? '' : 's'} · {money(visibleRows.reduce((total, item) => total + item.amount, 0), 'PHP')}</p></div></div><div className="payables-view-actions"><div className="payables-view-switch segmented">{periodMode !== 'all' && <button type="button" className={viewMode === 'calendar' ? 'active' : ''} onClick={() => setViewMode('calendar')}><CalendarDays size={14}/>Calendar</button>}<button type="button" className={viewMode === 'list' ? 'active' : ''} onClick={() => setViewMode('list')}><ReceiptText size={14}/>List</button></div><label className="small-search payables-search"><Search size={16}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search account or reference"/></label></div></div>
      <div className="payables-filter-bar"><div className="segmented">{[{ key: 'all', label: 'All' }, ...definitions].map(option => <button type="button" key={option.key} className={typeFilter === option.key ? 'active' : ''} onClick={() => setTypeFilter(option.key)}>{option.label}</button>)}</div><div className="payable-calendar-legend">{definitions.map(definition => <span className={definition.key} key={definition.key}><i/>{definition.label}</span>)}</div></div>
      {loading && <div className="account-state"><RefreshCw className="spin" size={22}/><h2>Loading payables…</h2><p>Combining credit-card, loan, and cheque dues.</p></div>}
      {!loading && error && <div className="account-state error-state"><CircleHelp size={22}/><h2>Payables could not be loaded</h2><p>{error}</p></div>}
      {!loading && !error && visibleRows.length === 0 && <div className="account-state"><CheckCircle2 size={23}/><h2>No payables found</h2><p>No unpaid items match {selectedPeriodLabel} and the selected filters.</p></div>}
      {!loading && !error && visibleRows.length > 0 && viewMode === 'calendar' && <div className={`payable-calendar ${periodMode === 'week' ? 'weekly' : ''}`}><div className="payable-calendar-weekdays">{calendarWeekdays.map(day => <span key={day}>{day}</span>)}</div><div className="payable-calendar-grid">{calendarDays.map(day => { const dayRows = calendarRows[day.iso] || []; const dayTotal = dayRows.reduce((total, item) => total + item.amount, 0); return <div className={`payable-calendar-day ${day.inMonth ? '' : 'outside'} ${day.iso === todayDate ? 'today' : ''}`} key={day.iso}><div className="payable-calendar-date"><span>{day.date.getDate()}</span>{dayRows.length > 0 && <small>{money(dayTotal, 'PHP')}</small>}</div><div className="payable-calendar-events">{dayRows.slice(0, 3).map(item => { const definition = definitions.find(option => option.key === item.type); const calendarTitle = `${definition?.keyword || 'DUE'} · ${item.title}${item.accountHolder ? ` · ${item.accountHolder}` : ''}`; return <AppLink href={item.href} className={`payable-calendar-event ${item.type} ${item.dueDate < todayDate ? 'overdue' : ''}`} title={`${calendarTitle} · ${money(item.amount, item.currency)}`} key={item.key}><i/><span>{calendarTitle}</span><strong>{money(item.amount, item.currency)}</strong></AppLink>; })}{dayRows.length > 3 && <button type="button" className="payable-calendar-more" onClick={() => setViewMode('list')}>+{dayRows.length - 3} more</button>}</div></div>; })}</div></div>}
      {!loading && !error && visibleRows.length > 0 && viewMode === 'list' && <div className="payables-table"><div className="payables-row head"><span>Payable</span><span>Type</span><span>Due date</span><span>Status</span><span>Amount due</span><span/></div>{visibleRows.map(item => { const definition = definitions.find(option => option.key === item.type); const TypeIcon = definition.Icon; const dueDate = new Date(`${item.dueDate}T00:00:00`); const overdue = item.dueDate < todayDate; return <AppLink href={item.href} className={`payables-row ${overdue ? 'overdue' : ''}`} key={item.key}><span><strong>{item.title}</strong><small>{item.detail}</small>{item.accountHolder && <small>Account holder: {item.accountHolder}</small>}<em>{item.reference}</em></span><span className="payables-kind"><i><TypeIcon size={15}/></i><strong>{definition.label}</strong></span><span className="payables-date"><strong>{dueDate.toLocaleDateString('en-PH', { day: '2-digit', month: 'short', year: 'numeric' })}</strong><small>{overdue ? 'Past due' : 'Scheduled'}</small></span><span><b className={`payable-status ${overdue ? 'overdue' : item.status}`}>{overdue ? 'Overdue' : humanize(item.status)}</b></span><span className="payables-amount"><strong>{money(item.amount, item.currency)}</strong><small>Unpaid</small></span><span><ChevronRight size={17}/></span></AppLink>; })}</div>}
    </section>
  </main>;
}

function LiveRecordsPage({ eyebrow, title, description, Icon, columns, loadRecords, rowValues, emptyMessage }) {
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    loadRecords().then(response => {
      if (!current) return;
      const data = Array.isArray(response) ? response : response?.data || [];
      setRecords(data);
      setTotal(Number(response?.total ?? data.length));
    }).catch(requestError => current && setError(requestError.message || `${title} could not be loaded.`))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [loadRecords, refreshVersion, title]);

  return <main className="content inner-page module-page">
    <div className="title-row"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div><button className="secondary-button" onClick={() => setRefreshVersion(value => value + 1)} disabled={loading}><RefreshCw className={loading ? 'spin' : ''} size={16}/>Refresh</button></div>
    <section className="summary-strip module-summary"><div><span>Total records</span><strong>{total}</strong></div><div><span>Visible now</span><strong>{records.length}</strong></div><div><span>Data source</span><strong>Live API</strong></div></section>
    <section className="panel module-records">
      <div className="module-row module-head" style={{gridTemplateColumns: `repeat(${columns.length}, minmax(140px, 1fr))`}}>{columns.map(column => <span key={column}>{column}</span>)}</div>
      {loading && <div className="transaction-state"><RefreshCw className="spin" size={20}/><strong>Loading {title.toLowerCase()}…</strong></div>}
      {!loading && error && <div className="transaction-state error-state"><CircleHelp size={20}/><strong>Unable to load records</strong><span>{error}</span></div>}
      {!loading && !error && records.length === 0 && <div className="transaction-state"><Icon size={21}/><strong>No records yet</strong><span>{emptyMessage}</span></div>}
      {!loading && !error && records.map((record, index) => <div className="module-row" style={{gridTemplateColumns: `repeat(${columns.length}, minmax(140px, 1fr))`}} key={record.id || index}>{rowValues(record).map((value, cellIndex) => <span key={cellIndex}>{value ?? '—'}</span>)}</div>)}
    </section>
  </main>;
}

const loadJournals = () => accountingApi.journals();
const loadInterbranchOrders = () => accountingApi.interbranchOrders();
const loadUpcomingDues = () => accountingApi.obligations();

const transferMethods = [
  { value: 'cash', label: 'Cash', description: 'From a cash account', Icon: Banknote },
  { value: 'online', label: 'Online', description: 'Bank or checking transfer', Icon: Globe2 },
  { value: 'e_wallet', label: 'E-wallet', description: 'From a digital wallet', Icon: WalletCards },
  { value: 'cheque', label: 'Cheque', description: 'From a checking account', Icon: ReceiptText },
];

function emptyTransferForm() {
  return {
    source_financial_account_id: '', destination_type: 'internal', destination_financial_account_id: '',
    transfer_method: 'online', external_institution_name: '', external_account_name: '',
    external_account_number: '', cheque_number: '',
    transfer_date: localIsoDate(new Date()), currency: 'PHP', amount: '', reference: '', memo: '', post: true,
  };
}

function TransfersPage({ onViewHistory }) {
  const [form, setForm] = useState(emptyTransferForm);
  const [accounts, setAccounts] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [chartAccounts, setChartAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [externalOptionsLoading, setExternalOptionsLoading] = useState(false);
  const [externalOptionsLoaded, setExternalOptionsLoaded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const transferSubmitLock = useRef(false);

  const loadAccounts = () => loadEveryPage(page => accountingApi.financialAccounts(`?active=1&page=${page}`))
    .then(records => records.map(normalizeAccount));
  useEffect(() => {
    let current = true;
    loadAccounts()
      .then(accountRecords => {
        if (!current) return;
        setAccounts(accountRecords);
      })
      .catch(loadError => current && setError(loadError.message || 'Transfer workspace could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (form.destination_type !== 'external' || externalOptionsLoaded) return;
    let current = true;
    setExternalOptionsLoading(true);
    Promise.all([loadActiveChartAccounts(), loadFinancialInstitutions()])
      .then(([ledgerRecords, institutionRecords]) => {
        if (!current) return;
        setChartAccounts(ledgerRecords);
        setInstitutions(institutionRecords.filter(institution => institution.is_active !== false
          && String(institution.code || '').toUpperCase() !== 'CASH'
          && String(institution.name || '').toLowerCase() !== 'cash'));
        setExternalOptionsLoaded(true);
      })
      .catch(loadError => current && setError(loadError.message || 'External transfer options could not be loaded.'))
      .finally(() => current && setExternalOptionsLoading(false));
    return () => { current = false; };
  }, [form.destination_type, externalOptionsLoaded]);

  const transferEnabled = account => !account.applications?.length || account.applications.some(application => application.application === 'account_transfer' || application.type?.code === 'account_transfer');
  const compatibleKinds = form.transfer_method === 'cash' ? ['cash'] : form.transfer_method === 'e_wallet' ? ['e_wallet'] : form.transfer_method === 'cheque' ? ['checking_account'] : ['bank_account', 'checking_account'];
  const sourceAccounts = accounts.filter(account => !account.isCredit && compatibleKinds.includes(account.kind) && account.usable_for_payments !== false && transferEnabled(account));
  const availableSourceAccounts = sourceAccounts.filter(account => Number(account.availableBalance ?? 0) > 0);
  const unavailableSourceAccounts = sourceAccounts.filter(account => Number(account.availableBalance ?? 0) <= 0);
  const selectedSource = accounts.find(account => String(account.id) === String(form.source_financial_account_id));
  const destinationAccounts = accounts.filter(account => !account.isCredit && String(account.id) !== String(form.source_financial_account_id) && account.currency === form.currency && account.usable_for_receipts !== false && transferEnabled(account));
  const sortAccountsByInstitution = (left, right) => {
    const institutionComparison = (financialAccountInstitutionName(left) || 'Other').localeCompare(
      financialAccountInstitutionName(right) || 'Other',
      'en',
      { sensitivity: 'base' },
    );
    return institutionComparison || String(left.name || '').localeCompare(String(right.name || ''), 'en', { sensitivity: 'base' });
  };
  const destinationAccountGroups = [
    { key: 'cash', label: 'Cash', kinds: ['cash'] },
    { key: 'online', label: 'Online / Bank', kinds: ['bank_account'] },
    { key: 'wallet', label: 'E-wallet', kinds: ['e_wallet'] },
    { key: 'cheque', label: 'Cheque / Checking', kinds: ['checking_account'] },
  ].map(group => ({
    ...group,
    accounts: destinationAccounts.filter(account => group.kinds.includes(account.kind)).sort(sortAccountsByInstitution),
  }));
  const groupedDestinationIds = new Set(destinationAccountGroups.flatMap(group => group.accounts.map(account => String(account.id))));
  const otherDestinationAccounts = destinationAccounts
    .filter(account => !groupedDestinationIds.has(String(account.id)))
    .sort(sortAccountsByInstitution);
  const selectedDestination = accounts.find(account => String(account.id) === String(form.destination_financial_account_id));
  const availableOffsetAccounts = chartAccounts.filter(account => String(account.id) !== String(selectedSource?.chart_account_id));
  const externalOffsetAccount = availableOffsetAccounts.find(account => account.code === '5000' || /\bgeneral expense\b/i.test(account.name || ''))
    || availableOffsetAccounts.find(account => account.type === 'expense');
  const isWalletInstitution = institution => ['e_wallet', 'wallet'].includes(String(institution.type || institution.kind || '').toLowerCase())
    || /\b(gcash|maya|paymaya)\b/i.test(`${institution.name || ''} ${institution.code || ''}`);
  const walletInstitutions = institutions.filter(isWalletInstitution);
  const bankInstitutions = institutions.filter(institution => !isWalletInstitution(institution));
  const numericAmount = Number(form.amount || 0);
  const sourceAvailable = Number(selectedSource?.availableBalance ?? 0);
  const canSubmit = Boolean(form.source_financial_account_id && form.transfer_date && form.currency && numericAmount > 0
    && sourceAvailable > 0 && numericAmount <= sourceAvailable
    && (form.destination_type === 'internal'
      ? form.destination_financial_account_id
      : form.external_institution_name.trim() && form.external_account_name.trim()
        && form.external_account_number.trim() && form.memo.trim() && externalOffsetAccount)
    && (form.transfer_method !== 'cheque' || form.cheque_number.trim()));

  const updateForm = (field, value) => {
    setForm(current => ({ ...current, [field]: value }));
    setFieldErrors(current => ({ ...current, [field]: undefined }));
    setError('');
  };
  const issue = field => {
    const value = fieldErrors[field];
    if (!value) return null;
    return <small className="account-field-error">{Array.isArray(value) ? value[0] : value}</small>;
  };
  const chooseMethod = method => setForm(current => ({
    ...current,
    transfer_method: method,
    source_financial_account_id: '',
    destination_financial_account_id: '',
    cheque_number: method === 'cheque' ? current.cheque_number : '',
  }));
  const chooseSource = value => {
    const account = accounts.find(item => String(item.id) === String(value));
    setForm(current => ({
      ...current,
      source_financial_account_id: value,
      currency: account?.currency || current.currency,
      destination_financial_account_id: account && selectedDestination?.currency !== account.currency ? '' : current.destination_financial_account_id,
    }));
    setFieldErrors(current => ({ ...current, source_financial_account_id: undefined }));
  };
  const submitTransfer = async event => {
    event.preventDefault();
    if (!canSubmit || transferSubmitLock.current) return;
    transferSubmitLock.current = true;
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const payload = {
        source_financial_account_id: Number(form.source_financial_account_id),
        destination_type: form.destination_type,
        transfer_method: form.transfer_method,
        transfer_date: form.transfer_date,
        currency: form.currency,
        amount: numericAmount,
        reference: form.reference.trim() || null,
        memo: form.memo.trim() || null,
        post: form.post,
      };
      if (form.transfer_method === 'cheque') payload.cheque_number = form.cheque_number.trim();
      if (form.destination_type === 'internal') {
        payload.destination_financial_account_id = Number(form.destination_financial_account_id);
      } else {
        payload.offset_account_id = Number(externalOffsetAccount.id);
        payload.recipient_name = form.external_account_name.trim();
        payload.external_institution_name = form.external_institution_name.trim() || null;
        payload.external_account_name = form.external_account_name.trim() || null;
        payload.external_account_number = form.external_account_number.trim() || null;
      }
      await accountingApi.createTransfer(payload);
      onViewHistory?.();
    } catch (requestError) {
      setError(requestError.message || 'Transfer could not be created.');
      setFieldErrors(requestError.details || {});
    } finally {
      transferSubmitLock.current = false;
      setSubmitting(false);
    }
  };

  if (loading) return <main className="content inner-page"><section className="panel transaction-state"><RefreshCw className="spin" size={22}/><strong>Loading transfer workspace…</strong></section></main>;

  return <main className="content inner-page transfer-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>New transfer</h1><p>Move funds between your accounts or record money sent to an external person or account.</p></div><AppLink href={pagePath('transfer-history')} className="secondary-button"><ReceiptText size={16}/>View transfer history</AppLink></div>
    {error && <div className="account-save-message error"><CircleHelp size={18}/><span><strong>Transfer needs attention</strong>{error}</span><button onClick={() => setError('')}>Dismiss</button></div>}

    <section className="transfer-layout">
      <form className="panel transfer-form" onSubmit={submitTransfer}>
        <div className="transfer-section-head"><span><ArrowLeftRight size={20}/></span><div><h2>Transfer details</h2><p>Choose how the money leaves the source account.</p></div></div>
        <div className="transfer-method-grid">{transferMethods.map(({ value, label, description, Icon }) => <button type="button" key={value} className={form.transfer_method === value ? 'selected' : ''} onClick={() => chooseMethod(value)}><Icon size={19}/><span><strong>{label}</strong><small>{description}</small></span><Check size={15}/></button>)}</div>

        <div className="transfer-fields">
          <label className="span-2">Send from<select className="transfer-source-select" value={form.source_financial_account_id} onChange={event => chooseSource(event.target.value)} required><option value="">Select a compatible source account</option>{availableSourceAccounts.length > 0 && <optgroup label={`Available accounts (${availableSourceAccounts.length})`}>{availableSourceAccounts.map(account => <option value={account.id} key={account.id}>{financialAccountOptionLabel(account, { includeBalance: true })}</option>)}</optgroup>}{unavailableSourceAccounts.length > 0 && <optgroup label={`Unavailable — no balance (${unavailableSourceAccounts.length})`}>{unavailableSourceAccounts.map(account => <option value={account.id} key={account.id} disabled>UNAVAILABLE · {financialAccountOptionLabel(account, { includeBalance: true })}</option>)}</optgroup>}</select>{sourceAccounts.length === 0 && <small className="account-field-help">No active account is enabled for this transfer method.</small>}{sourceAccounts.length > 0 && availableSourceAccounts.length === 0 && <small className="transfer-source-availability-note">All compatible accounts are unavailable because they have no transferable balance.</small>}{availableSourceAccounts.length > 0 && unavailableSourceAccounts.length > 0 && <small className="transfer-source-availability-note">Unavailable accounts are disabled because their available balance is zero.</small>}{issue('source_financial_account_id')}</label>
          <label>Amount<input type="number" min="0.01" step="0.01" value={form.amount} onChange={event => updateForm('amount', event.target.value)} placeholder="0.00" required/>{selectedSource && numericAmount > sourceAvailable && <small className="account-field-error">Amount exceeds the available balance of {money(sourceAvailable, selectedSource.currency)}.</small>}{issue('amount')}</label>
          <label>Currency<input value={form.currency} readOnly/>{issue('currency')}</label>
          <label>Transfer date<input type="date" value={form.transfer_date} onChange={event => updateForm('transfer_date', event.target.value)} required/>{issue('transfer_date')}</label>
          {form.transfer_method === 'cheque' && <label>Cheque number<input value={form.cheque_number} onChange={event => updateForm('cheque_number', event.target.value)} placeholder="Enter cheque number" required/>{issue('cheque_number')}</label>}
        </div>

        <div className="transfer-subsection"><div><h3>Destination</h3><p>Internal transfers stay between accounts in this portal. External transfers record money leaving the business account.</p></div><div className="destination-tabs"><button type="button" className={form.destination_type === 'internal' ? 'selected' : ''} onClick={() => updateForm('destination_type', 'internal')}><Building2 size={16}/>Internal account</button><button type="button" className={form.destination_type === 'external' ? 'selected' : ''} onClick={() => updateForm('destination_type', 'external')}><Globe2 size={16}/>External recipient</button></div></div>

        {form.destination_type === 'internal' ? <div className="transfer-fields"><label className="span-2">Receive in<select value={form.destination_financial_account_id} onChange={event => updateForm('destination_financial_account_id', event.target.value)} disabled={!selectedSource} required><option value="">{selectedSource ? 'Select destination account' : 'Select a source account first'}</option>{destinationAccountGroups.map(group => group.accounts.length > 0 && <optgroup key={group.key} label={group.label}>{group.accounts.map(account => <option value={account.id} key={account.id}>{financialAccountOptionLabel(account, { includeBalance: true })}</option>)}</optgroup>)}{otherDestinationAccounts.length > 0 && <optgroup label="Other">{otherDestinationAccounts.map(account => <option value={account.id} key={account.id}>{financialAccountOptionLabel(account, { includeBalance: true })}</option>)}</optgroup>}</select>{issue('destination_financial_account_id')}</label></div> : <div className="transfer-fields">
          <label>Bank or e-wallet<select value={form.external_institution_name} onChange={event => updateForm('external_institution_name', event.target.value)} disabled={externalOptionsLoading} required><option value="">{externalOptionsLoading ? 'Loading banks and e-wallets…' : 'Select bank or e-wallet'}</option><optgroup label="Banks">{bankInstitutions.map(institution => { const name = institution.name || institution.institution_name || institution.display_name; return name ? <option key={institution.id || name} value={name}>{name}</option> : null; })}</optgroup><optgroup label="E-wallets">{walletInstitutions.map(institution => { const name = institution.name || institution.institution_name || institution.display_name; return name ? <option key={institution.id || name} value={name}>{name}</option> : null; })}</optgroup></select>{issue('external_institution_name')}</label>
          <label>Account name<input value={form.external_account_name} onChange={event => updateForm('external_account_name', event.target.value)} placeholder="Name on destination account" required/>{issue('external_account_name')}{issue('recipient_name')}</label>
          <label className="span-2">Account number<input value={form.external_account_number} onChange={event => updateForm('external_account_number', event.target.value)} placeholder="Enter bank or wallet account number" required/>{issue('external_account_number')}</label>
        </div>}

        <div className="transfer-fields transfer-final-fields"><label>Reference number <small>Optional</small><input value={form.reference} onChange={event => updateForm('reference', event.target.value)} placeholder="Bank reference or tracking number"/>{issue('reference')}</label><label className="span-2">Details{form.destination_type === 'internal' && <small>Optional</small>}<textarea rows="3" value={form.memo} onChange={event => updateForm('memo', event.target.value)} placeholder="Purpose or transfer details" required={form.destination_type === 'external'}/>{issue('memo')}</label></div>
        <label className="transfer-post-toggle"><input type="checkbox" checked={form.post} onChange={event => updateForm('post', event.target.checked)}/><span><strong>Post immediately</strong><small>Turn this off to save a draft for review. Posted transfers create journal entries and affect balances.</small></span></label>
        <button className="primary-button transfer-submit" disabled={!canSubmit || submitting}>{submitting ? <><RefreshCw className="spin" size={16}/>Saving transfer…</> : <><ArrowLeftRight size={16}/>{form.post ? 'Post transfer' : 'Save draft'}</>}</button>
      </form>

      <aside className="panel transfer-preview">
        <p className="eyebrow">TRANSFER PREVIEW</p><h2>{numericAmount > 0 ? money(numericAmount, form.currency) : money(0, form.currency)}</h2>
        <div className="transfer-route"><span className="account-logo large" style={{background:selectedSource?.color || '#62a694'}}>{selectedSource?.initials || '?'}</span><div><small>From</small><strong>{selectedSource?.name || 'Choose source'}</strong><span>{humanize(form.transfer_method)}</span></div><ArrowLeftRight size={18}/><span className="account-logo large" style={{background:form.destination_type === 'internal' ? selectedDestination?.color || '#62a694' : '#3c6d91'}}>{form.destination_type === 'internal' ? selectedDestination?.initials || '?' : <Globe2 size={17}/>}</span><div><small>To</small><strong>{form.destination_type === 'internal' ? selectedDestination?.name || 'Choose account' : form.external_account_name || 'External recipient'}</strong><span>{form.destination_type === 'external' ? form.external_institution_name || 'Outside this portal' : form.currency}</span></div></div>
        <dl className="transfer-preview-list"><div><dt>Date</dt><dd>{calendarDate(form.transfer_date)}</dd></div><div><dt>Destination</dt><dd>{humanize(form.destination_type)}</dd></div><div><dt>Posting</dt><dd>{form.post ? 'Post now' : 'Save draft'}</dd></div></dl>
        {form.destination_type === 'external' && <p className="transfer-disbursement-note"><ShieldCheck size={15}/>This records the accounting transaction only. The actual bank, wallet, cash, or cheque delivery happens outside this portal unless a provider integration is added.</p>}
      </aside>
    </section>

    {submitting && <div className="modal-backdrop transfer-processing-backdrop" role="status" aria-live="polite"><div className="modal transfer-processing-modal"><div className="transfer-processing-spinner"><RefreshCw className="spin" size={30}/></div><p className="eyebrow">TRANSFER IN PROGRESS</p><h2>{form.post ? 'Posting transfer…' : 'Saving transfer draft…'}</h2><strong>{money(numericAmount, form.currency)}</strong><p>Please wait while the transfer is recorded. You will be redirected to Transfer history when it is complete.</p><div className="transfer-processing-warning"><ShieldCheck size={16}/><span>Do not submit again or close this page.</span></div></div></div>}
  </main>;
}

function emptyRefundForm() {
  return {
    branch_id: '',
    transaction_id: '',
    recipient_name: '',
    payout_method: '',
    destination_institution: '',
    destination_institution_other: '',
    destination_account_name: '',
    destination_account_identifier: '',
    has_fee: false,
    transaction_fee: '',
    payout_reference: '',
    reference: '',
  };
}

function CustomerRefundsPage({ onViewList }) {
  const [form, setForm] = useState(emptyRefundForm);
  const [branches, setBranches] = useState([]);
  const [refundableOrders, setRefundableOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [createdRefund, setCreatedRefund] = useState(null);

  useEffect(() => {
    let current = true;
    accountingApi.shopBranches()
      .then(branchRecords => current && setBranches(Array.isArray(branchRecords) ? branchRecords : branchRecords?.data || []))
      .catch(loadError => current && setError(loadError.message || 'Refund workspace could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (!form.branch_id) {
      setRefundableOrders([]);
      setOrdersError('');
      setOrdersLoading(false);
      return undefined;
    }

    let current = true;
    setOrdersLoading(true);
    setOrdersError('');
    setRefundableOrders([]);

    accountingApi.customerOrderRefundCandidates({ branch_id: Number(form.branch_id) })
      .then(orderResponse => {
        if (!current) return;
        const records = Array.isArray(orderResponse) ? orderResponse : orderResponse?.data || [];
        // The API already scopes candidates to the selected shop integration.
        // An imported invoice may use a different internal Accounting branch ID,
        // so filtering the response by that ID incorrectly hides valid orders.
        setRefundableOrders(records);
      })
      .catch(loadError => current && setOrdersError(loadError.message || 'Eligible customer orders could not be loaded for this branch.'))
      .finally(() => current && setOrdersLoading(false));

    return () => { current = false; };
  }, [form.branch_id]);

  const selectedBranch = branches.find(branch => String(branch.id) === String(form.branch_id));
  const transactionId = Number(form.transaction_id || 0);
  const selectedOrder = refundableOrders.find(order => Number(order.transaction_id) === transactionId);
  const validTransactionId = Number.isInteger(transactionId) && transactionId > 0;
  const requiresExternalAccount = Boolean(selectedOrder && form.payout_method !== 'cash');
  const selectedDestinationInstitution = form.destination_institution === 'OTHER'
    ? form.destination_institution_other.trim()
    : form.destination_institution.trim();
  const payoutOptions = form.payout_method === 'e_wallet'
    ? ['GCash', 'Maya', 'ShopeePay', 'GrabPay']
    : ['BDO', 'BPI', 'Metrobank', 'UnionBank', 'Security Bank', 'RCBC', 'LandBank', 'Chinabank'];
  const transactionFee = form.has_fee ? Number(form.transaction_fee || 0) : 0;
  const sourceAccount = selectedOrder
    ? [selectedOrder.financial_institution_name, selectedOrder.financial_account_name, selectedOrder.financial_account_number].filter(Boolean).join(' · ')
    : '';
  const canSubmit = Boolean(
    Number(form.branch_id) > 0
    && selectedOrder
    && form.recipient_name.trim()
    && form.payout_method
    && (!requiresExternalAccount || (selectedDestinationInstitution && form.destination_account_name.trim() && form.destination_account_identifier.trim()))
    && (!requiresExternalAccount || form.payout_reference.trim())
    && (!form.has_fee || transactionFee > 0)
  );

  useEffect(() => {
    if (!selectedOrder) return;
    setForm(current => ({
      ...current,
      recipient_name: selectedOrder.customer_name || '',
      payout_method: ['cash', 'e_wallet', 'bank_transfer'].includes(selectedOrder.payment_method_type) ? selectedOrder.payment_method_type : 'cash',
      destination_institution: '',
      destination_institution_other: '',
      destination_account_name: selectedOrder.customer_name || '',
      destination_account_identifier: '',
      has_fee: false,
      transaction_fee: '',
      payout_reference: '',
      reference: `ORDER-${selectedOrder.transaction_id}`,
    }));
    setFieldErrors({});
  }, [selectedOrder?.transaction_id]);

  const updateForm = (field, value) => {
    setForm(current => ({ ...current, [field]: value }));
    setFieldErrors(current => ({ ...current, [field]: undefined }));
    setError('');
  };
  const selectBranch = value => {
    setForm({ ...emptyRefundForm(), branch_id: value });
    setRefundableOrders([]);
    setOrdersError('');
    setFieldErrors({});
    setError('');
    setCreatedRefund(null);
  };
  const issue = field => {
    const value = fieldErrors[field];
    return value ? <small className="account-field-error">{Array.isArray(value) ? value[0] : value}</small> : null;
  };
  const submitRefund = async event => {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const result = await accountingApi.createCustomerRefund({
        branch_id: Number(form.branch_id),
        transaction_id: transactionId,
        recipient_name: form.recipient_name.trim(),
        payout_method: form.payout_method,
        destination_institution: requiresExternalAccount ? selectedDestinationInstitution : null,
        destination_account_name: requiresExternalAccount ? form.destination_account_name.trim() : null,
        destination_account_identifier: requiresExternalAccount ? form.destination_account_identifier.trim() : null,
        transaction_fee: transactionFee,
        payout_reference: form.payout_reference.trim() || null,
        reference: form.reference.trim() || null,
      });
      setCreatedRefund(result);
      setRefundableOrders(current => current.filter(order => Number(order.transaction_id) !== transactionId));
      setForm(emptyRefundForm());
    } catch (requestError) {
      setError(requestError.message || 'Customer refund could not be created.');
      setFieldErrors(requestError.details || {});
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <main className="content inner-page"><section className="panel transaction-state"><RefreshCw className="spin" size={22}/><strong>Loading refund workspace…</strong></section></main>;

  return <main className="content inner-page transfer-page refund-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>Customer refund</h1><p>Select the branch and search for an eligible customer order transaction.</p></div><AppLink href={pagePath('refund-list')} className="secondary-button"><ReceiptText size={16}/>View refund list</AppLink></div>
    {error && <div className="account-save-message error"><CircleHelp size={18}/><span><strong>Refund needs attention</strong>{error}</span><button type="button" onClick={() => setError('')}>Dismiss</button></div>}
    {createdRefund && <div className="account-save-message success"><Check size={18}/><span><strong>{createdRefund.status === 'posted' ? 'Refund posted' : 'Draft saved'}</strong>{recordDisplayId('RFD', createdRefund.id, createdRefund.refund_date || createdRefund.created_at, createdRefund.branch_id)} · {money(createdRefund.amount, createdRefund.currency || 'PHP')}</span><button type="button" onClick={() => setCreatedRefund(null)}>Dismiss</button></div>}

    <section className="transfer-layout">
      <form className="panel transfer-form" onSubmit={submitRefund}>
        <div className="transfer-section-head"><span><RotateCcw size={20}/></span><div><h2>Refund details</h2><p>The refund amount and original payment details are resolved automatically from the customer order.</p></div></div>
        <div className="transfer-fields refund-original-payment">
          <label>1. Choose branch<select value={form.branch_id} onChange={event => selectBranch(event.target.value)} required><option value="">Select branch first</option>{branches.map(branch => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select>{issue('branch_id')}<small className="account-field-help">The selected branch determines which customer orders can be refunded.</small></label>
          <label>2. Customer order transaction<input type="search" inputMode="numeric" list="refundable-customer-orders" value={form.transaction_id} onChange={event => updateForm('transaction_id', event.target.value.replace(/\D/g, ''))} placeholder={!form.branch_id ? 'Choose a branch first' : ordersLoading ? 'Loading eligible orders…' : 'Search by transaction ID'} autoComplete="off" disabled={!form.branch_id || ordersLoading} required/><datalist id="refundable-customer-orders">{refundableOrders.map(order => <option key={order.transaction_id} value={order.transaction_id}>{order.customer_name || 'Customer'} · {calendarDate(order.date)} · {money(order.refund_amount, 'PHP')} · {order.payment_method_name || 'payment'}</option>)}</datalist>{issue('transaction_id')}{ordersError ? <small className="account-field-error">{ordersError}</small> : !fieldErrors.transaction_id && <small className="account-field-help">{!form.branch_id ? 'Choose a branch to load its eligible customer orders.' : ordersLoading ? 'Checking the selected branch for refundable transactions…' : refundableOrders.length ? `${refundableOrders.length} refundable transaction${refundableOrders.length === 1 ? '' : 's'} available. Select a listed order to enter its external refund destination.` : 'No refundable transactions were found for this branch.'}</small>}</label>
        </div>
        {selectedOrder && <section className="refund-destination-card">
          <div className="refund-destination-head"><span><ShieldCheck size={18}/></span><div><h3>External refund destination</h3><p>Record who receives the money. This customer destination stays outside MDR financial accounts.</p></div></div>
          <div className="refund-destination-grid">
            <label className="span-2">Refund recipient<input value={form.recipient_name} placeholder="Customer from the selected order" readOnly disabled/><small>Automatically taken from the selected customer order.</small>{issue('recipient_name')}</label>
            <label className="span-2">Paid from MDR account<input value={sourceAccount || 'Original receiving account'} readOnly disabled/><small>Automatically uses the original receiving account that will be reduced.</small></label>
            <label className="refund-payout-method span-2">Refund payment method<select value={form.payout_method} onChange={event => { const payoutMethod = event.target.value; setForm(current => ({ ...current, payout_method: payoutMethod, destination_institution: '', destination_institution_other: '', destination_account_identifier: '', payout_reference: '', has_fee: false, transaction_fee: '' })); setError(''); }} required><option value="">Select method</option><option value="cash">Cash</option><option value="e_wallet">E-wallet</option><option value="bank_transfer">Bank transfer</option></select><small>Choose how the customer will actually receive the refund.</small></label>
            {requiresExternalAccount ? <>
              <label>{form.payout_method === 'e_wallet' ? 'E-wallet provider' : 'Bank name'}<select value={form.destination_institution} onChange={event => updateForm('destination_institution', event.target.value)} required><option value="">Select {form.payout_method === 'e_wallet' ? 'provider' : 'bank'}</option>{payoutOptions.map(option => <option value={option} key={option}>{option}</option>)}<option value="OTHER">Other</option></select>{issue('destination_institution')}</label>
              {form.destination_institution === 'OTHER' && <label>{form.payout_method === 'e_wallet' ? 'Other e-wallet provider' : 'Other bank name'}<input value={form.destination_institution_other} onChange={event => updateForm('destination_institution_other', event.target.value)} placeholder="Enter institution name" required/></label>}
              <label>Account name<input value={form.destination_account_name} onChange={event => updateForm('destination_account_name', event.target.value)} placeholder="Name registered on the account" required/>{issue('destination_account_name')}</label>
              <label>Account number or mobile number<input value={form.destination_account_identifier} onChange={event => updateForm('destination_account_identifier', event.target.value)} placeholder="Customer external account number" autoComplete="off" required/>{issue('destination_account_identifier')}<small>Encrypted after saving; only the last four digits are displayed.</small></label>
            </> : <p className="refund-cash-note span-2">Cash refund: confirm the recipient name. No external wallet or bank account is required.</p>}
            <label className="span-2">{requiresExternalAccount ? 'Transaction reference number' : 'Receipt reference number (optional)'}<input value={form.payout_reference} onChange={event => updateForm('payout_reference', event.target.value)} placeholder={requiresExternalAccount ? 'Enter the bank or e-wallet reference number' : 'Enter receipt number, if available'} required={requiresExternalAccount}/>{issue('payout_reference')}<small>{requiresExternalAccount ? 'Reference issued by the bank or e-wallet for this refund.' : 'Optional reference for the cash refund receipt.'}</small></label>
            <label className="refund-fee-toggle span-2"><input type="checkbox" checked={form.has_fee} onChange={event => setForm(current => ({ ...current, has_fee: event.target.checked, transaction_fee: event.target.checked ? current.transaction_fee : '' }))}/><span><strong>There is a transaction fee</strong><small>Record a bank or wallet fee separately from the customer refund amount.</small></span></label>
            {form.has_fee && <label>Transaction fee<input type="number" min="0.01" step="0.01" value={form.transaction_fee} onChange={event => updateForm('transaction_fee', event.target.value)} placeholder="PHP 0.00" required/>{issue('transaction_fee')}</label>}
            <label className="span-2">Internal refund reference<input value={form.reference} readOnly disabled/><small>Automatically linked to the customer order.</small>{issue('reference')}</label>
          </div>
        </section>}
        <button className="primary-button transfer-submit" disabled={!canSubmit || submitting}>{submitting ? <><RefreshCw className="spin" size={16}/>Posting refund…</> : <><RotateCcw size={16}/>Post customer refund</>}</button>
      </form>

      <aside className="panel transfer-preview refund-preview">
        <p className="eyebrow">REFUND PREVIEW</p><h2>{selectedOrder ? money(selectedOrder.refund_amount, 'PHP') : 'Pending lookup'}</h2>
        <dl className="transfer-preview-list"><div><dt>Branch</dt><dd>{selectedBranch?.name || 'Not selected'}</dd></div><div><dt>Transaction ID</dt><dd>{validTransactionId ? `#${transactionId}` : 'Not entered'}</dd></div>{selectedOrder && <><div><dt>Refund to</dt><dd>{form.recipient_name || selectedOrder.customer_name || 'Not entered'}</dd></div><div><dt>Refund method</dt><dd>{form.payout_method ? humanize(form.payout_method) : 'Not selected'}</dd></div><div><dt>Paid from</dt><dd>{sourceAccount || 'Original MDR account'}</dd></div>{requiresExternalAccount && <><div><dt>External destination</dt><dd>{selectedDestinationInstitution || 'Not entered'}{form.destination_account_identifier ? ` · •••• ${form.destination_account_identifier.slice(-4)}` : ''}</dd></div><div><dt>Account name</dt><dd>{form.destination_account_name || 'Not entered'}</dd></div></>}<div><dt>Payout reference</dt><dd>{form.payout_reference || (requiresExternalAccount ? 'Not entered' : 'Optional')}</dd></div><div><dt>Customer refund</dt><dd>{money(selectedOrder.refund_amount, 'PHP')}</dd></div><div><dt>Transaction fee</dt><dd>{money(transactionFee, 'PHP')}</dd></div><div><dt>Total money released</dt><dd>{money(Number(selectedOrder.refund_amount || 0) + transactionFee, 'PHP')}</dd></div><div><dt>Order date</dt><dd>{calendarDate(selectedOrder.date)}</dd></div><div><dt>Total paid</dt><dd>{money(selectedOrder.total_account, 'PHP')}</dd></div><div><dt>Current order total</dt><dd>{money(selectedOrder.total_amount, 'PHP')}</dd></div></>}<div><dt>Eligibility</dt><dd>{selectedOrder ? 'Refundable order selected' : 'Pending'}</dd></div><div><dt>Posting</dt><dd>{selectedOrder ? 'Post now' : 'Waiting for selection'}</dd></div></dl>
        <p className="transfer-disbursement-note"><ShieldCheck size={15}/>The MDR account is the source of funds only. The customer wallet, bank, or cash recipient is recorded as an external refund destination.</p>
      </aside>
    </section>

    {submitting && <div className="modal-backdrop transfer-processing-backdrop" role="alert" aria-live="assertive"><div className="modal transfer-processing-modal"><div className="transfer-processing-spinner"><RefreshCw className="spin" size={30}/></div><p className="eyebrow">REFUND IN PROGRESS</p><h2>Posting customer refund…</h2><strong>{selectedOrder ? money(selectedOrder.refund_amount, 'PHP') : `Order #${transactionId}`}</strong><p>Please wait while the refund, journal entry, and account balance are updated.</p><div className="transfer-processing-warning"><ShieldCheck size={16}/><span>Do not submit again or close this page.</span></div></div></div>}
  </main>;
}

const emptyRefundListFilters = { date_from: '', date_to: '', status: '', financial_account_id: '' };

function CustomerRefundListPage({ onNewRefund }) {
  const [draftFilters, setDraftFilters] = useState(emptyRefundListFilters);
  const [filters, setFilters] = useState(emptyRefundListFilters);
  const [accounts, setAccounts] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [actionTarget, setActionTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let current = true;
    loadEveryPage(pageNumber => accountingApi.financialAccounts(`?active=1&page=${pageNumber}`))
      .then(records => current && setAccounts(records.map(normalizeAccount).filter(account => !account.isCredit)))
      .catch(() => current && setAccounts([]));
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    const params = new URLSearchParams({ page: String(page), per_page: '15' });
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
    setLoading(true);
    setError('');
    accountingApi.customerRefunds(`?${params.toString()}`)
      .then(response => {
        if (!current) return;
        const records = Array.isArray(response) ? response : response?.data || [];
        setRefunds(records);
        setTotal(Number(response?.total ?? records.length));
        setLastPage(Number(response?.last_page || 1));
      })
      .catch(requestError => current && setError(requestError.message || 'Customer refunds could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [filters.date_from, filters.date_to, filters.status, filters.financial_account_id, page, refreshVersion]);

  const updateFilter = event => setDraftFilters(current => ({ ...current, [event.target.name]: event.target.value }));
  const applyFilters = event => {
    event.preventDefault();
    setPage(1);
    setFilters(draftFilters);
  };
  const clearFilters = () => {
    setDraftFilters(emptyRefundListFilters);
    setFilters(emptyRefundListFilters);
    setPage(1);
  };
  const openAction = (type, refund) => {
    setActionTarget({ type, refund });
    setVoidReason('');
    setActionError('');
  };
  const closeAction = () => {
    if (actionPending) return;
    setActionTarget(null);
    setVoidReason('');
    setActionError('');
  };
  const submitAction = async event => {
    event.preventDefault();
    if (!actionTarget || (actionTarget.type === 'void' && !voidReason.trim())) return;
    setActionPending(true);
    setActionError('');
    try {
      if (actionTarget.type === 'post') await accountingApi.postCustomerRefund(actionTarget.refund.id);
      else await accountingApi.voidCustomerRefund(actionTarget.refund.id, voidReason.trim());
      setActionTarget(null);
      setVoidReason('');
      setRefreshVersion(value => value + 1);
    } catch (requestError) {
      setActionError(requestError.message || `Refund could not be ${actionTarget.type === 'post' ? 'posted' : 'voided'}.`);
    } finally {
      setActionPending(false);
    }
  };

  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  return <main className="content inner-page transfer-history-page refund-list-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>Customer refund list</h1><p>Review refund drafts, posted returns, and voided records.</p></div><AppLink href={pagePath('refunds')} className="primary-button"><Plus size={16}/>Add refund</AppLink></div>
    <section className="panel transfer-history">
      <div className="panel-head"><div><h2>Customer refunds</h2><p>Filter refunds by date, status, or funding account.</p></div><div className="history-head-actions"><span className="transaction-count">{loading ? 'Loading…' : `${total} records`}</span>{activeFilterCount > 0 && <span className="transfer-filter-count">{activeFilterCount} filter{activeFilterCount === 1 ? '' : 's'}</span>}</div></div>
      <form className="transaction-filters transfer-history-filters" onSubmit={applyFilters}>
        <label>Date from<input name="date_from" type="date" value={draftFilters.date_from} max={draftFilters.date_to || undefined} onChange={updateFilter}/></label>
        <label>Date to<input name="date_to" type="date" value={draftFilters.date_to} min={draftFilters.date_from || undefined} onChange={updateFilter}/></label>
        <label>Status<select name="status" value={draftFilters.status} onChange={updateFilter}><option value="">All statuses</option><option value="draft">Draft</option><option value="posted">Posted</option><option value="voided">Void</option></select></label>
        <label>Financial account<select name="financial_account_id" value={draftFilters.financial_account_id} onChange={updateFilter}><option value="">All financial accounts</option>{[...accounts].sort((left, right) => left.name.localeCompare(right.name, 'en', { sensitivity: 'base' })).map(account => <option key={account.id} value={account.id}>{financialAccountOptionLabel(account)}</option>)}</select></label>
        <div className="filter-actions"><button type="button" className="text-button" onClick={clearFilters}>Clear all</button><button type="submit" className="primary-button"><SlidersHorizontal size={15}/>Apply filters</button></div>
      </form>
      {loading && <div className="transaction-state"><RefreshCw className="spin" size={20}/><strong>Loading customer refunds…</strong></div>}
      {!loading && error && <div className="transaction-state error-state"><CircleHelp size={20}/><strong>Unable to load customer refunds</strong><span>{error}</span></div>}
      {!loading && !error && refunds.length === 0 && <div className="transaction-state"><RotateCcw size={21}/><strong>No refunds found</strong><span>Try a different filter or add a customer refund.</span></div>}
      {!loading && !error && refunds.length > 0 && <div className="transfer-history-table"><div className="refund-history-row transfer-history-head"><span>Refund / recipient</span><span>Original payment</span><span>Method</span><span>Paid from MDR</span><span>Date</span><span>Status</span><span>Amount</span><span>Actions</span></div>{refunds.map(refund => {
        const status = String(refund.status || (refund.voided_at ? 'voided' : 'draft')).toLowerCase();
        const originalPayment = refund.original_payment || refund.payment;
        const method = refund.payment_method;
        const account = refund.financial_account || refund.account;
        const externalDestination = [refund.destination_institution, refund.destination_account_name, refund.masked_destination_account, refund.payout_reference ? `Ref: ${refund.payout_reference}` : null].filter(Boolean).join(' · ');
        return <div className="refund-history-row" key={refund.id}><span><strong>{recordDisplayId('RFD', refund.id, refund.refund_date || refund.created_at, refund.branch_id || refund.branch?.id)}</strong><small>{refund.recipient_name || originalPayment?.customer?.name || originalPayment?.counterparty?.name || 'Customer recipient'}</small><small>{externalDestination || refund.reason || 'Cash recipient'}</small></span><span><strong>{originalPayment?.record_code || (originalPayment?.id ? recordDisplayId('PAY', originalPayment.id, originalPayment.payment_date || originalPayment.created_at, originalPayment.branch_id || originalPayment.branch?.id) : `PAY-${refund.original_payment_id || 'NA'}-NODATE`)}</strong><small>{originalPayment?.customer?.name || originalPayment?.counterparty?.name || 'Customer payment'}</small></span><span>{humanize(refund.payout_method || method?.type || '—')}<small>{Number(refund.transaction_fee || 0) > 0 ? `${money(refund.transaction_fee, refund.currency || 'PHP')} fee` : 'No fee'}</small></span><span><strong>{account?.name || '—'}</strong><small>{account?.account_number_masked || account?.masked_account_number || ''}</small></span><span>{calendarDate(refund.refund_date || refund.created_at)}</span><span><em className={`history-status ${status}`}>{status === 'voided' ? 'Void' : humanize(status)}</em></span><span><strong>{money(refund.amount, refund.currency || 'PHP')}</strong><small>{Number(refund.transaction_fee || 0) > 0 ? `${money(Number(refund.amount || 0) + Number(refund.transaction_fee || 0), refund.currency || 'PHP')} released` : ''}</small></span><span className="refund-history-actions">{status === 'draft' && <button type="button" onClick={() => openAction('post', refund)}>Post</button>}{status === 'posted' && <button type="button" className="void-link" onClick={() => openAction('void', refund)}>Void</button>}{!['draft', 'posted'].includes(status) && <small>—</small>}</span></div>;
      })}</div>}
      {!loading && !error && lastPage > 1 && <div className="transfer-pagination"><button type="button" className="secondary-button" onClick={() => setPage(current => Math.max(1, current - 1))} disabled={page === 1}><ArrowLeft size={15}/>Previous</button><span>Page {page} of {lastPage}</span><button type="button" className="secondary-button" onClick={() => setPage(current => Math.min(lastPage, current + 1))} disabled={page === lastPage}>Next<ChevronRight size={15}/></button></div>}
    </section>

    {actionTarget && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && closeAction()}><form className="modal confirmation-modal" onSubmit={submitAction}><div className="modal-head"><div><p className="eyebrow">{actionTarget.type === 'post' ? 'POST CUSTOMER REFUND' : 'VOID CUSTOMER REFUND'}</p><h2>{actionTarget.type === 'post' ? 'Post this refund?' : 'Reverse this refund?'}</h2></div><button type="button" className="icon-button" onClick={closeAction} disabled={actionPending}><X size={19}/></button></div><p className="modal-intro">{actionTarget.type === 'post' ? 'Posting creates the journal entry and reduces the selected financial account balance.' : 'Voiding preserves the original refund and creates the appropriate reversal for the audit trail.'}</p>{actionTarget.type === 'void' && <label className="void-reason-field">Reason<textarea rows="3" value={voidReason} onChange={event => setVoidReason(event.target.value)} placeholder="Why is this refund being voided?" required/></label>}{actionError && <div className="portal-login-error"><CircleHelp size={16}/><span>{actionError}</span></div>}<div className="modal-actions"><button type="button" className="text-button" onClick={closeAction} disabled={actionPending}>Cancel</button><button type="submit" className={`primary-button ${actionTarget.type === 'void' ? 'danger-button' : ''}`} disabled={actionPending || (actionTarget.type === 'void' && !voidReason.trim())}>{actionPending ? <><RefreshCw className="spin" size={15}/>Saving…</> : actionTarget.type === 'post' ? 'Post refund' : 'Void refund'}</button></div></form></div>}
  </main>;
}

const emptyTransferHistoryFilters = { date_from: '', date_to: '', status: '', financial_account_id: '' };

function TransferHistoryPage({ onNewTransfer }) {
  const [draftFilters, setDraftFilters] = useState(emptyTransferHistoryFilters);
  const [filters, setFilters] = useState(emptyTransferHistoryFilters);
  const [accounts, setAccounts] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);
  const [voidError, setVoidError] = useState('');
  const [voidResult, setVoidResult] = useState(null);

  useEffect(() => {
    let current = true;
    loadEveryPage(pageNumber => accountingApi.financialAccounts(`?active=1&page=${pageNumber}`))
      .then(records => current && setAccounts(records.map(normalizeAccount).filter(account => !account.isCredit)))
      .catch(() => current && setAccounts([]));
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    const params = new URLSearchParams({ page: String(page), per_page: '15' });
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
    setLoading(true);
    setError('');
    accountingApi.transfers(`?${params.toString()}`)
      .then(response => {
        if (!current) return;
        const records = Array.isArray(response) ? response : response?.data || [];
        setTransfers(records);
        setTotal(Number(response?.total ?? records.length));
        setLastPage(Number(response?.last_page || 1));
      })
      .catch(requestError => current && setError(requestError.message || 'Transfer history could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [filters.date_from, filters.date_to, filters.status, filters.financial_account_id, page, refreshVersion]);

  const updateFilter = event => setDraftFilters(current => ({ ...current, [event.target.name]: event.target.value }));
  const applyFilters = event => {
    event.preventDefault();
    setPage(1);
    setFilters(draftFilters);
  };
  const clearFilters = () => {
    setDraftFilters(emptyTransferHistoryFilters);
    setFilters(emptyTransferHistoryFilters);
    setPage(1);
  };
  const openVoidTransfer = transfer => {
    setVoidTarget(transfer);
    setVoidReason('');
    setVoidError('');
  };
  const closeVoidTransfer = () => {
    if (voiding) return;
    setVoidTarget(null);
    setVoidReason('');
    setVoidError('');
  };
  const submitVoidTransfer = async event => {
    event.preventDefault();
    const reason = voidReason.trim();
    if (!voidTarget || !reason || voiding) return;
    setVoiding(true);
    setVoidError('');
    try {
      const result = await accountingApi.voidTransfer(voidTarget.id, reason);
      setTransfers(current => current.map(transfer => String(transfer.id) === String(result.id) ? result : transfer));
      setVoidResult(result);
      setVoidTarget(null);
      setVoidReason('');
      setRefreshVersion(value => value + 1);
    } catch (requestError) {
      setVoidError(requestError.message || 'The transfer could not be voided.');
    } finally {
      setVoiding(false);
    }
  };
  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const accountMethodGroups = [
    { label: 'Online banking', kinds: ['bank_account'] },
    { label: 'E-wallet', kinds: ['e_wallet'] },
    { label: 'Cash', kinds: ['cash'] },
    { label: 'Cheque', kinds: ['checking_account'] },
  ].map(group => ({
    ...group,
    accounts: accounts
      .filter(account => group.kinds.includes(account.kind))
      .sort((left, right) => left.name.localeCompare(right.name, 'en', { sensitivity: 'base' })),
  }));
  const groupedAccountIds = new Set(accountMethodGroups.flatMap(group => group.accounts.map(account => String(account.id))));
  const otherAccounts = accounts
    .filter(account => !groupedAccountIds.has(String(account.id)))
    .sort((left, right) => left.name.localeCompare(right.name, 'en', { sensitivity: 'base' }));

  return <main className="content inner-page transfer-history-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>Transfer history</h1><p>Review internal and external money transfers, newest first.</p></div><AppLink href={pagePath('transfers')} className="primary-button"><Plus size={16}/>New transfer</AppLink></div>
    <section className="panel transfer-history">
      <div className="panel-head"><div><h2>Money transfers</h2><p>Filter by transfer date, posting status, or source/destination account.</p></div><div className="history-head-actions"><span className="transaction-count">{loading ? 'Loading…' : `${total} records`}</span>{activeFilterCount > 0 && <span className="transfer-filter-count">{activeFilterCount} filter{activeFilterCount === 1 ? '' : 's'}</span>}</div></div>
      <form className="transaction-filters transfer-history-filters" onSubmit={applyFilters}>
        <label>Date from<input name="date_from" type="date" value={draftFilters.date_from} max={draftFilters.date_to || undefined} onChange={updateFilter}/></label>
        <label>Date to<input name="date_to" type="date" value={draftFilters.date_to} min={draftFilters.date_from || undefined} onChange={updateFilter}/></label>
        <label>Status<select name="status" value={draftFilters.status} onChange={updateFilter}><option value="">All statuses</option><option value="draft">Draft</option><option value="posted">Posted</option><option value="voided">Voided</option></select></label>
        <label>Payment method / account<select name="financial_account_id" value={draftFilters.financial_account_id} onChange={updateFilter}><option value="">All payment methods and accounts</option>{accountMethodGroups.map(group => group.accounts.length > 0 && <optgroup key={group.label} label={group.label}>{group.accounts.map(account => <option key={account.id} value={account.id}>{financialAccountOptionLabel(account)}</option>)}</optgroup>)}{otherAccounts.length > 0 && <optgroup label="Other">{otherAccounts.map(account => <option key={account.id} value={account.id}>{financialAccountOptionLabel(account)}</option>)}</optgroup>}</select></label>
        <div className="filter-actions"><button type="button" className="text-button" onClick={clearFilters}>Clear all</button><button type="submit" className="primary-button"><SlidersHorizontal size={15}/>Apply filters</button></div>
      </form>
      {loading && <div className="transaction-state"><RefreshCw className="spin" size={20}/><strong>Loading transfer history…</strong></div>}
      {!loading && error && <div className="transaction-state error-state"><CircleHelp size={20}/><strong>Unable to load transfer history</strong><span>{error}</span></div>}
      {!loading && !error && transfers.length === 0 && <div className="transaction-state"><ArrowLeftRight size={21}/><strong>No transfers found</strong><span>Try a different filter or create a new transfer.</span></div>}
      {!loading && !error && transfers.length > 0 && <div className="transfer-history-table"><div className="transfer-history-row transfer-history-head"><span>Transfer</span><span>Method</span><span>From</span><span>To</span><span>Date</span><span>Status</span><span>Amount</span><span>Details</span><span>Actions</span></div>{transfers.map(transfer => {
        const external = transfer.destination_type === 'external';
        const status = String(transfer.status || 'draft').toLowerCase();
        return <div className={`transfer-history-row ${status === 'voided' ? 'voided-transfer-row' : ''}`} key={transfer.id}><span><strong>{recordDisplayId('TRF', transfer.id, transfer.transfer_date || transfer.created_at, [transfer.source_account?.owner_branch_id || transfer.source_account?.owner_branch?.id, transfer.destination_account?.owner_branch_id || transfer.destination_account?.owner_branch?.id])}</strong><small>{external ? 'External transfer' : 'Internal transfer'}</small></span><span>{humanize(transfer.transfer_method || 'online')}</span><span>{transfer.source_account?.name || '—'}</span><span><strong>{external ? transfer.recipient_name : transfer.destination_account?.name || '—'}</strong>{external && <small>{transfer.external_institution_name || transfer.masked_external_account_number || 'External recipient'}</small>}</span><span>{calendarDate(transfer.transfer_date)}</span><span><em className={`history-status ${status}`}>{status === 'voided' ? 'Voided' : humanize(status)}</em></span><span><strong>{money(transfer.amount, transfer.currency || 'PHP')}</strong></span><span><small>{status === 'voided' ? `Reason: ${transfer.void_reason || 'Not provided'}` : transfer.memo || '—'}</small>{status === 'voided' && transfer.voided_at && <small>Reversed {calendarDate(transfer.voided_at)}</small>}</span><span className="transfer-history-actions">{status === 'posted' ? <button type="button" className="void-link" onClick={() => openVoidTransfer(transfer)}><RotateCcw size={13}/>Void</button> : <small>—</small>}</span></div>;
      })}</div>}
      {!loading && !error && lastPage > 1 && <div className="transfer-pagination"><button type="button" className="secondary-button" onClick={() => setPage(current => Math.max(1, current - 1))} disabled={page === 1}><ArrowLeft size={15}/>Previous</button><span>Page {page} of {lastPage}</span><button type="button" className="secondary-button" onClick={() => setPage(current => Math.min(lastPage, current + 1))} disabled={page === lastPage}>Next<ChevronRight size={15}/></button></div>}
    </section>
    {voidTarget && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && closeVoidTransfer()}><form className="modal confirmation-modal transfer-void-modal" onSubmit={submitVoidTransfer}><div className="modal-head"><div><p className="eyebrow">VOID MONEY TRANSFER</p><h2>Reverse this transfer?</h2></div><button type="button" className="icon-button" onClick={closeVoidTransfer} disabled={voiding}><X size={19}/></button></div><p className="modal-intro">This keeps the original transfer for audit and posts a reversing journal entry to restore the affected balances.</p><div className="payment-confirm-summary"><div><span>Transfer</span><strong>{recordDisplayId('TRF', voidTarget.id, voidTarget.transfer_date || voidTarget.created_at)}</strong></div><div><span>Amount</span><strong>{money(voidTarget.amount, voidTarget.currency || 'PHP')}</strong></div><div><span>From</span><strong>{voidTarget.source_account?.name || '—'}</strong></div><div><span>To</span><strong>{voidTarget.destination_type === 'external' ? voidTarget.recipient_name : voidTarget.destination_account?.name || '—'}</strong></div></div><label className="void-reason-field">Reason<textarea rows="3" maxLength="255" value={voidReason} onChange={event => setVoidReason(event.target.value)} placeholder="Example: Wrong destination account or duplicate transfer" required/></label>{voidError && <div className="portal-login-error" role="alert"><CircleHelp size={16}/><span>{voidError}</span></div>}<div className="modal-actions"><button type="button" className="text-button" onClick={closeVoidTransfer} disabled={voiding}>Cancel</button><button type="submit" className="primary-button danger-button" disabled={voiding || !voidReason.trim()}>{voiding ? <><RefreshCw className="spin" size={15}/>Voiding…</> : <><RotateCcw size={15}/>Void transfer</>}</button></div></form></div>}
    {voidResult && <div className="modal-backdrop transfer-success-backdrop" role="dialog" aria-modal="true" aria-label="Transfer voided"><div className="modal transfer-success-modal transfer-void-success"><div className="success-icon"><Check size={28}/></div><p className="eyebrow">TRANSFER VOIDED</p><h2>{money(voidResult.amount, voidResult.currency || 'PHP')}</h2><span className="transfer-success-number">{recordDisplayId('TRF', voidResult.id, voidResult.transfer_date || voidResult.created_at)}</span><p>The reversal was posted successfully. The original record remains in history and the affected account balances were restored.</p><button type="button" className="primary-button wide" onClick={() => setVoidResult(null)}>Done</button></div></div>}
  </main>;
}

function GeneralLedgerPage() {
  return <LiveRecordsPage eyebrow="ACCOUNTING" title="General ledger" description="Review posted journal entries and their source transactions." Icon={BookOpen} columns={['Journal', 'Type', 'Description', 'Entry date', 'Lines', 'Debit total']} loadRecords={loadJournals} emptyMessage="Posted journal entries will appear here." rowValues={journal => [recordDisplayId('JRN', journal.id, journal.entry_date || journal.created_at), humanize(journal.kind || 'journal entry'), journal.description, journal.entry_date, (journal.lines || []).length, money((journal.lines || []).reduce((sum, line) => sum + Number(line.debit || 0), 0), journal.currency || 'PHP')]}/>;
}

function InterbranchPage() {
  return <LiveRecordsPage eyebrow="ACCOUNTING" title="Interbranch" description="Monitor orders and settlements moving between business branches." Icon={Building2} columns={['Order', 'Source branch', 'Destination branch', 'Date', 'Status', 'Amount']} loadRecords={loadInterbranchOrders} emptyMessage="Interbranch orders will appear here after they are created." rowValues={order => [recordDisplayId('IBO', order.id, order.order_date || order.created_at, [order.source_branch_id || order.source_branch?.id, order.destination_branch_id || order.destination_branch?.id]), order.source_branch?.name, order.destination_branch?.name, order.order_date, humanize(order.status || 'draft'), money(order.total_amount ?? order.amount, order.currency || 'PHP')]}/>;
}

function UpcomingDuesPage() {
  return <LiveRecordsPage eyebrow="MONEY" title="Upcoming dues" description="Review unpaid obligations and their nearest payment deadlines." Icon={CalendarDays} columns={['Obligation', 'Account or vendor', 'Type', 'Due date', 'Status', 'Amount due']} loadRecords={loadUpcomingDues} emptyMessage="Upcoming card, supplier, and operating obligations will appear here." rowValues={obligation => [recordDisplayId('OBL', obligation.id, obligation.statement_date || obligation.created_at || obligation.due_date, obligation.branch_id || obligation.branch?.id), obligation.financial_account?.name || obligation.vendor?.name || obligation.counterparty?.name, humanize(obligation.type || 'obligation'), obligation.due_date, humanize(obligation.status || 'open'), money(obligation.balance_due ?? obligation.outstanding_amount ?? obligation.amount, obligation.currency || 'PHP')]}/>;
}

function ReconciliationPage() {
  return <ReconciliationWorkspace/>;
}

function ReportsPage() {
  const reports = [
    ['Cash position', 'Balances and availability across all active financial accounts.', WalletCards],
    ['Payment activity', 'Incoming and outgoing payments grouped by period and branch.', BadgeDollarSign],
    ['General ledger', 'Journal activity with debit, credit, and source-document detail.', BookOpen],
    ['Interbranch activity', 'Orders and settlements between branches.', Building2],
  ];
  return <main className="content inner-page module-page"><div className="title-row"><div><p className="eyebrow">ACCOUNTING</p><h1>Reports</h1><p>Open operational and accounting reports from one workspace.</p></div></div><section className="module-card-grid reports-grid">{reports.map(([name, text, Icon]) => <article className="panel module-card" key={name}><span><Icon size={20}/></span><h2>{name}</h2><p>{text}</p><button className="secondary-button"><Download size={15}/>Generate report</button></article>)}</section></main>;
}

function getAccountHolderName(value = {}) {
  const account = value.financial_account || value.financialAccount || value.account || {};
  const userAccount = value.user_account || value.userAccount || account.user_account || account.userAccount || {};
  const legacyHolder = value.cardholder || account.cardholder || account.holder || account.owner || {};
  return userAccount.name
    || userAccount.full_name
    || userAccount.display_name
    || value.account_holder_name
    || value.cardholder_name
    || value.card_holder_name
    || value.holder_name
    || value.owner_name
    || account.account_holder_name
    || account.cardholder_name
    || account.card_holder_name
    || account.holder_name
    || account.owner_name
    || (typeof value.account_holder === 'string' && !/^\d+$/.test(value.account_holder) ? value.account_holder : null)
    || (typeof account.account_holder === 'string' && !/^\d+$/.test(account.account_holder) ? account.account_holder : null)
    || (typeof legacyHolder === 'string' ? legacyHolder : legacyHolder.name || legacyHolder.full_name || legacyHolder.display_name)
    || 'Not provided';
}

>>>>>>> Stashed changes
function normalizeAccount(account) {
  const rawType = account.type || account.account_type || account.category || 'Account';
  const type = String(rawType).replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
  const name = account.name || account.account_name || account.display_name || `Account ${account.id}`;
  const isCredit = String(rawType).toLowerCase().includes('credit');
  return {
    ...account,
    id: account.id,
    name,
    type,
    isCredit,
    balance: Number(account.current_balance ?? account.balance ?? 0),
    creditLimit: account.credit_limit == null ? null : Number(account.credit_limit),
    outstandingBalance: account.outstanding_balance == null ? null : Number(account.outstanding_balance),
    availableCredit: account.available_credit == null ? null : Number(account.available_credit),
    mask: account.masked_number || account.account_number_masked || account.mask || account.reference || 'Account details',
    initials: (account.initials || name.split(/\s+/).map(part => part[0]).join('').slice(0, 2)).toUpperCase(),
    color: account.color || (isCredit ? '#872f42' : '#234a3b'),
  };
}

function AccountsPage({ requestedAccountId, onSelectAccount }) {
  const [accounts, setAccounts] = useState([]);
  const [selectedId, setSelectedId] = useState(() => {
    return requestedAccountId;
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [authVersion, setAuthVersion] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    accountingApi.financialAccounts()
      .then(response => {
        if (!current) return;
        const records = Array.isArray(response) ? response : response?.data || response?.accounts || [];
        const normalized = records.map(normalizeAccount);
        setAccounts(normalized);
        setSelectedId(previous => normalized.find(account => String(account.id) === String(previous))?.id ?? normalized[0]?.id ?? null);
      })
      .catch(requestError => current && setError(requestError))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [authVersion]);

  useEffect(() => {
    if (requestedAccountId != null && accounts.some(account => String(account.id) === String(requestedAccountId))) {
      setSelectedId(requestedAccountId);
    }
  }, [requestedAccountId, accounts]);

  const selected = accounts.find(account => String(account.id) === String(selectedId)) || accounts[0];
  const savingsTotal = accounts.filter(account => !account.isCredit).reduce((sum, account) => sum + account.balance, 0);
  const creditLimitTotal = accounts.filter(account => account.isCredit).reduce((sum, account) => sum + (account.creditLimit || 0), 0);
  const selectAccount = account => {
    setSelectedId(account.id);
    onSelectAccount(account.id);
  };

  return <main className="content inner-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>Financial accounts</h1><p>One source of truth for bank, cash, e-wallet, and credit accounts.</p></div><button className="secondary-button"><Plus size={17}/>Add account</button></div>
    {!loading && !error && accounts.length > 0 && <section className="account-summary">
      <div><span>Current savings</span><strong>{peso.format(savingsTotal)}</strong><small>Across {accounts.filter(account => !account.isCredit).length} cash accounts</small></div>
      <div><span>Total credit limit</span><strong>{peso.format(creditLimitTotal)}</strong><small>Across {accounts.filter(account => account.isCredit).length} credit accounts</small></div>
    </section>}
    {loading && <section className="panel account-state"><RefreshCw className="spin" size={22}/><h2>Loading financial accounts…</h2><p>Fetching your latest posted balances.</p></section>}
    {!loading && error && <section className="panel account-state error-state"><CircleHelp size={24}/><h2>Financial accounts could not be loaded</h2><p>{error.status === 401 ? 'Your accounting API session is not authorized. Please ask an administrator to check the shared authentication setup.' : error.message || 'Could not load financial accounts.'}</p><button className="secondary-button" onClick={() => setAuthVersion(version => version + 1)}><RefreshCw size={16}/>Try again</button></section>}
    {!loading && !error && accounts.length === 0 && <section className="panel account-state"><Landmark size={24}/><h2>No financial accounts yet</h2><p>Add an account to start tracking current balances and credit limits.</p></section>}
    {!loading && !error && selected && <section className="account-page-grid">
      <div className="account-cards">{accounts.map(a => <button key={a.id} className={`big-account-card ${selected.id === a.id ? 'selected' : ''}`} onClick={() => selectAccount(a)}><span className="account-logo large" style={{background:a.color}}>{a.initials}</span><span><small>{a.type}</small><strong>{a.name}</strong><em>{a.mask}</em></span><span className="card-balance"><small>{a.isCredit ? 'Available credit' : 'Current balance'}</small><strong className={!a.isCredit && a.balance < 0 ? 'red' : ''}>{peso.format(a.isCredit ? (a.availableCredit ?? 0) : a.balance)}</strong>{a.isCredit && a.creditLimit != null && <em>Limit {peso.format(a.creditLimit)}</em>}</span><ChevronRight size={18}/></button>)}</div>
      <article className="panel account-detail"><div className="account-detail-head"><div><span className="account-logo large" style={{background:selected.color}}>{selected.initials}</span><div><small>{selected.type}</small><h2>{selected.name}</h2><p>{selected.mask}</p></div></div><button className="icon-button"><MoreHorizontal size={19}/></button></div>
        <div className="balance-block"><span>{selected.isCredit ? 'Available credit' : 'Current balance'}</span><strong className={!selected.isCredit && selected.balance < 0 ? 'red' : ''}>{peso.format(selected.isCredit ? (selected.availableCredit ?? 0) : selected.balance)}</strong><p>Calculated from posted journal entries</p></div>
        {selected.isCredit && <div className="credit-breakdown"><div><span>Credit limit</span><strong>{peso.format(selected.creditLimit ?? 0)}</strong></div><div><span>Outstanding balance</span><strong className="red">{peso.format(selected.outstandingBalance ?? 0)}</strong></div></div>}
        <div className="detail-meta"><div><span>Access</span><strong><Users size={15}/>Company-wide</strong></div><div><span>Owner</span><strong><Store size={15}/>Main office</strong></div><div><span>Status</span><strong><ShieldCheck size={15}/>Active</strong></div></div>
        <button className="primary-button wide"><BookOpen size={17}/>Open passbook</button>
      </article>
    </section>}
  </main>;
}

function PlaceholderPage({ active }) {
  const meta = navGroups.flatMap(g=>g.items).find(i=>i.id===active);
  const Icon = meta?.icon || FileBarChart;
  return <main className="content inner-page"><div className="title-row"><div><p className="eyebrow">ACCOUNTING</p><h1>{meta?.label}</h1><p>Centralized records with branch, account, source document, status, and journal references.</p></div><button className="secondary-button"><Download size={17}/>Export</button></div><section className="panel empty-state"><div className="empty-icon"><Icon size={26}/></div><h2>{meta?.label} workspace</h2><p>This module is connected to the centralized accounting API and ready for live records.</p><div className="empty-features"><span><Check size={15}/>Audit-safe history</span><span><Check size={15}/>Branch filters</span><span><Check size={15}/>CSV export</span></div><button className="primary-button"><Plus size={17}/>Create record</button></section></main>;
}

function NewTransactionModal({ close }) {
  const [choice, setChoice] = useState('Customer payment');
  const [saved, setSaved] = useState(false);
  if (saved) return <div className="modal-backdrop"><div className="modal success-modal"><div className="success-icon"><Check size={28}/></div><h2>Draft created</h2><p>Your {choice.toLowerCase()} is ready to complete. It will not affect balances until posted.</p><button className="primary-button wide" onClick={close}>Continue</button></div></div>;
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && close()}><div className="modal"><div className="modal-head"><div><p className="eyebrow">NEW RECORD</p><h2>Create transaction</h2></div><button className="icon-button" onClick={close}><X size={19}/></button></div><p className="modal-intro">Choose a transaction type. New records are saved as drafts before they are posted to the ledger.</p><div className="transaction-types">{[
    ['Customer payment', ArrowDownLeft, 'Record a receipt from a customer'],
    ['Expense payment', ReceiptText, 'Pay a business expense'],
    ['Account transfer', ArrowLeftRight, 'Move funds between accounts'],
    ['Account adjustment', SlidersHorizontal, 'Reconcile to a statement'],
  ].map(([label, Icon, desc]) => <button key={label} className={choice===label?'selected':''} onClick={()=>setChoice(label)}><span><Icon size={19}/></span><div><strong>{label}</strong><small>{desc}</small></div>{choice===label && <Check size={17}/>}</button>)}</div><div className="modal-actions"><button className="text-button" onClick={close}>Cancel</button><button className="primary-button" onClick={()=>setSaved(true)}>Continue<ChevronRight size={17}/></button></div></div></div>;
}

function LoginPage({ mode, onModeChange, onAuthenticated }) {
  const isRegister = mode === 'register';
  const [login, setLogin] = useState('');
  const [form, setForm] = useState({ name: '', username: '', email: '', first_name: '', last_name: '', phone: '', password: '', password_confirmation: '' });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async event => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const response = isRegister
        ? await authApi.register({
            name: form.name.trim(),
            username: form.username.trim(),
            email: form.email.trim(),
            password: form.password,
            password_confirmation: form.password_confirmation,
            profile: {
              first_name: form.first_name.trim() || null,
              last_name: form.last_name.trim() || null,
              phone: form.phone.trim() || null,
              country: 'PH',
            },
          })
        : await authApi.login(login.trim(), password);
      if (!response?.token) throw new Error('The server did not return an access token.');
      const user = response.user;
      if (!user) throw new Error('The server did not return the user profile.');
      sessionStorage.setItem('accounting_token', response.token);
      sessionStorage.setItem('accounting_user', JSON.stringify(user));
      onAuthenticated(user);
    } catch (requestError) {
      const validationMessage = requestError.details && Object.values(requestError.details).flat()[0];
      setError(validationMessage || requestError.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return <main className="login-page">
    <section className="login-story">
      <div className="login-brand"><Logo/><span>ACCOUNTING PORTAL</span></div>
      <div className="story-copy"><span className="story-kicker"><span/>One view across every branch</span><h1>Clarity for every<br/>peso that moves.</h1><p>Track collections, payments, account balances, and journal activity from one secure workspace.</p></div>
      <div className="story-proof"><div><ShieldCheck size={18}/><span><strong>Audit-ready</strong><small>Posted records stay traceable</small></span></div><div><Building2 size={18}/><span><strong>Multi-branch</strong><small>Centralized company view</small></span></div><div><Activity size={18}/><span><strong>Live balances</strong><small>Calculated from journal lines</small></span></div></div>
      <div className="login-orbit orbit-one"/><div className="login-orbit orbit-two"/><div className="login-glow"/>
    </section>
    <section className="login-panel">
      <div className="login-card">
        <div className="login-mobile-brand"><Logo/></div>
        <div className="auth-tabs"><button className={!isRegister ? 'active' : ''} onClick={() => onModeChange('login')}>Sign in</button><button className={isRegister ? 'active' : ''} onClick={() => onModeChange('register')}>Create account</button></div>
        <div className="login-heading"><span className="secure-label"><LockKeyhole size={13}/>{isRegister ? 'NEW ACCOUNT' : 'SECURE ACCESS'}</span><h2>{isRegister ? 'Join the workspace' : 'Welcome back'}</h2><p>{isRegister ? 'Create your Accounting Portal profile. New accounts begin with viewer access.' : 'Sign in with your accounting username or email.'}</p></div>
        <form className="portal-login-form" onSubmit={submit}>
          {isRegister ? <>
            <label>Display name<div className="login-input"><Users size={17}/><input value={form.name} onChange={event => setForm(value => ({...value, name:event.target.value}))} placeholder="Juan Dela Cruz" autoComplete="name" required autoFocus/></div></label>
            <div className="registration-grid"><label>First name<div className="login-input"><input value={form.first_name} onChange={event => setForm(value => ({...value, first_name:event.target.value}))} placeholder="Juan" autoComplete="given-name"/></div></label><label>Last name<div className="login-input"><input value={form.last_name} onChange={event => setForm(value => ({...value, last_name:event.target.value}))} placeholder="Dela Cruz" autoComplete="family-name"/></div></label></div>
            <label>Username<div className="login-input"><span className="input-symbol">@</span><input value={form.username} onChange={event => setForm(value => ({...value, username:event.target.value}))} placeholder="juan.cruz" autoComplete="username" minLength="3" required/></div></label>
            <label>Email address<div className="login-input"><Mail size={17}/><input type="email" value={form.email} onChange={event => setForm(value => ({...value, email:event.target.value}))} placeholder="juan@example.com" autoComplete="email" required/></div></label>
            <label>Phone <small className="optional-label">Optional</small><div className="login-input"><span className="input-symbol">+63</span><input value={form.phone} onChange={event => setForm(value => ({...value, phone:event.target.value}))} placeholder="917 123 4567" autoComplete="tel"/></div></label>
            <label>Password<div className="login-input"><LockKeyhole size={17}/><input type={showPassword ? 'text' : 'password'} value={form.password} onChange={event => setForm(value => ({...value, password:event.target.value}))} placeholder="At least 8 characters" autoComplete="new-password" minLength="8" required/><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div><small className="field-hint">Use at least one letter and one number.</small></label>
            <label>Confirm password<div className="login-input"><LockKeyhole size={17}/><input type={showPassword ? 'text' : 'password'} value={form.password_confirmation} onChange={event => setForm(value => ({...value, password_confirmation:event.target.value}))} placeholder="Repeat your password" autoComplete="new-password" minLength="8" required/></div></label>
          </> : <>
            <label>Username or email<div className="login-input"><Mail size={17}/><input value={login} onChange={event => setLogin(event.target.value)} placeholder="superadmin or admin@example.test" autoComplete="username" required autoFocus/></div></label>
            <label>Password<div className="login-input"><LockKeyhole size={17}/><input type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your password" autoComplete="current-password" required/><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
          </>}
          <div className="login-options"><span>{isRegister ? 'Role: viewer (super-admin can promote)' : 'Accounting database account'}</span><a href="mailto:admin@bakingstore.com">Need help?</a></div>
          {error && <div className="portal-login-error" role="alert"><CircleHelp size={16}/><span>{error}</span></div>}
          <button className="login-submit" disabled={submitting}>{submitting ? <><RefreshCw className="spin" size={17}/>{isRegister ? 'Creating account…' : 'Signing in…'}</> : <>{isRegister ? 'Create viewer account' : 'Sign in to Ledgerly'}<ChevronRight size={17}/></>}</button>
        </form>
        <div className="login-security"><ShieldCheck size={15}/><span>Protected by Laravel Sanctum</span></div>
      </div>
      <p className="login-copyright">© 2026 Baking Store Co. · Internal use only</p>
    </section>
  </main>;
}

function App() {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('accounting_user')); } catch { return null; }
  });
  const [authMode, setAuthMode] = useState(() => window.location.pathname === '/register' ? 'register' : 'login');
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [active, setActive] = useState(() => pageFromPath(window.location.pathname));
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const navigate = (page, accountId = null) => {
    const path = page === 'accounts' && accountId != null
      ? `/financial-accounts/${encodeURIComponent(accountId)}`
      : pagePaths[page] || '/';
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
    setCurrentPath(path);
    setActive(page);
  };

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
      setActive(pageFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const clearExpiredSession = () => {
      sessionStorage.removeItem('accounting_token');
      sessionStorage.removeItem('accounting_user');
      setSession(null);
    };
    window.addEventListener('accounting:unauthorized', clearExpiredSession);
    return () => window.removeEventListener('accounting:unauthorized', clearExpiredSession);
  }, []);

  const logout = async () => {
    try { await authApi.logout(); } catch { /* Clear the local session even if the token already expired. */ }
    sessionStorage.removeItem('accounting_token');
    sessionStorage.removeItem('accounting_user');
    setSession(null);
  };

  const page = useMemo(() => {
    if (active === 'dashboard') return <Dashboard onNavigate={navigate}/>;
    if (active === 'accounts') {
      const accountId = currentPath.match(/^\/financial-accounts\/([^/]+)$/)?.[1];
      return <AccountsPage requestedAccountId={accountId ? decodeURIComponent(accountId) : null} onSelectAccount={id => navigate('accounts', id)}/>;
    }
    if (active === 'payments') return <PaymentsPage/>;
    if (active === 'reconciliation') return <PaymentsPage title="Payment reconciliation"/>;
    return <PlaceholderPage active={active}/>;
  }, [active, currentPath]);
  const changeAuthMode = nextMode => {
    const nextPath = nextMode === 'register' ? '/register' : '/login';
    window.history.replaceState({}, '', nextPath);
    setAuthMode(nextMode);
  };
  const completeAuthentication = user => {
    setSession(user);
    navigate('dashboard');
  };
  if (!session) return <LoginPage mode={authMode} onModeChange={changeAuthMode} onAuthenticated={completeAuthentication}/>;
  return <div className="app-shell"><Sidebar active={active} setActive={navigate} open={menuOpen} close={()=>setMenuOpen(false)} user={session} onLogout={logout}/><div className="main-shell"><Header active={active} onMenu={()=>setMenuOpen(true)} onNew={()=>setModalOpen(true)}/>{page}</div>{modalOpen && <NewTransactionModal close={()=>setModalOpen(false)}/>}</div>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
