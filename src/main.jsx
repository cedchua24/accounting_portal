import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, ArrowDownLeft, ArrowLeft, ArrowLeftRight, ArrowUpRight, BadgeDollarSign,
  Banknote, Bell, BookOpen, Building2, CalendarDays, Check, CheckCircle2, ChevronDown,
  ChevronLeft, ChevronRight, CircleHelp, CreditCard, Download, Eye, EyeOff, FileBarChart, Landmark,
  LayoutDashboard, Menu, MoreHorizontal, Plus, ReceiptText, RefreshCw,
  LockKeyhole, LogOut, Mail, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Store, Users,
  WalletCards, X, XCircle, Zap, Pencil, Save, Globe2, RotateCcw, HandCoins, Percent, UserRound,
  BriefcaseBusiness, FolderTree, Tags, TableProperties, Truck, TrendingUp
} from 'lucide-react';
import './styles.css';
import './financial-accounts.css';
import './credit-cards.css';
import './loans.css';
import './expenses.css';
import './cheques.css';
import './collections.css';
import './balances.css';
import './payables.css';
import './dashboard-daily.css';
import './dashboard-card-activity.css';
import './delivery-payables.css';
import './modal-readability.css';
import './sidebar-theme.css';
import './accounting-theme.css';
import './financial-account-list.css';
import './global-actions.css';
import { accountingApi, authApi } from './api.js';
import { AppLink, pagePath, pagePaths, visitPath } from './navigation.jsx';
import { authSession, createAuthTabBridge } from './auth-session.js';
import { financialAccountInstitutionName, financialAccountListIdentity, financialAccountOptionLabel } from './financial-account-labels.js';
import FundingAccountOption, { availableFundingBalance } from './funding-account-option.jsx';

const DeliveryPayablesPage = lazy(() => import('./delivery-payables.jsx'));
const ForecastPage = lazy(() => import('./forecast.jsx'));
const DueCalendar = lazy(() => import('./due-calendar.jsx').then(module => ({ default: module.DueCalendar })));
const DueViewToggle = lazy(() => import('./due-calendar.jsx').then(module => ({ default: module.DueViewToggle })));
const ExpensesWorkspace = lazy(() => import('./expenses.jsx'));
const UserAccountsWorkspace = lazy(() => import('./user-accounts.jsx'));
const ChequesWorkspace = lazy(() => import('./cheques.jsx'));
const ChequeDepositDialog = lazy(() => import('./cheques.jsx').then(module => ({ default: module.ChequeDepositDialog })));
const VoidedPaymentsPage = lazy(() => import('./voided-payments.jsx'));
const CustomerCreditPage = lazy(() => import('./customer-credit.jsx'));
const CustomerCreditHistoryPage = lazy(() => import('./customer-credit.jsx').then(module => ({ default: module.CustomerCreditHistoryPage })));
const CustomerCreditPaymentMethodsPage = lazy(() => import('./customer-credit.jsx').then(module => ({ default: module.CustomerCreditPaymentMethodsPage })));
const CustomerCreditPaymentMethodHistoryPage = lazy(() => import('./customer-credit.jsx').then(module => ({ default: module.CustomerCreditPaymentMethodHistoryPage })));
const CustomerCreditMovementsPage = lazy(() => import('./customer-credit.jsx').then(module => ({ default: module.CustomerCreditMovementsPage })));
const ReconciliationWorkspace = lazy(() => import('./reconciliation.jsx'));

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 });

function localIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dashboardPeriod(preset = 'today') {
  const dayTo = new Date();
  const dayFrom = new Date(dayTo);
  if (preset === 'week') dayFrom.setDate(dayFrom.getDate() - ((dayFrom.getDay() + 6) % 7));
  if (preset === 'month') dayFrom.setDate(1);
  return { dayFrom: localIsoDate(dayFrom), dayTo: localIsoDate(dayTo) };
}

function shortDate(dateString, includeYear = false) {
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    ...(includeYear ? { year: 'numeric' } : {}),
  }).format(new Date(`${dateString}T00:00:00`));
}

const standalonePageTitles = {
  'cash-balance': 'Balances',
  payables: 'Payables',
  'delivery-payables': 'Delivery payables',
  'delivery-payables-list': 'Delivery payables list',
  collections: 'Collections',
  'customer-credit': 'Customer credit',
  'customer-credit-history': 'Credit history',
  'customer-credit-payment-methods': 'Credit by payment method',
  'customer-credit-payment-method-history': 'Receiving account history',
  'customer-credit-movements': 'All credit movements',
  payments: 'Payments',
  'voided-payments': 'Voided payments',
  'upcoming-dues': 'Upcoming dues',
  'transfer-history': 'Transfer history',
  'refund-list': 'Customer refund list',
  help: 'Help center',
  settings: 'Settings',
};

function sidebarSelection(activePage) {
  if (activePage.startsWith('customer-credit-')) return 'customer-credit';
  if (activePage === 'upcoming-dues') return 'payments';
  if (activePage === 'transfer-history') return 'transfers';
  if (activePage === 'refund-list') return 'refunds';
  if (activePage === 'delivery-payables-list') return 'delivery-payables';
  return activePage;
}

function pageFromPath(pathname) {
  if (pathname === '/user-accounts' || pathname.startsWith('/user-accounts/')) return 'user-accounts';
  if (pathname === '/financial-accounts' || pathname.startsWith('/financial-accounts/')) return 'accounts';
  if (pathname === '/credit-cards' || pathname.startsWith('/credit-cards/')) return 'credit-cards';
  if (pathname === '/loans' || pathname.startsWith('/loans/')) return 'loans';
  if (pathname === '/cheques' || pathname.startsWith('/cheques/')) return 'cheques';
  if (pathname === '/expenses' || pathname.startsWith('/expenses/')) return 'expenses';
  return Object.entries(pagePaths).find(([, path]) => path === pathname)?.[0] || 'dashboard';
}

const navGroups = [
  { label: 'Overview', items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  { label: 'Essentials', items: [
    { id: 'accounts', label: 'Financial accounts', icon: Landmark },
    { id: 'cash-balance', label: 'Balances', icon: WalletCards },
    { id: 'payables', label: 'Payables', icon: CalendarDays },
    { id: 'forecast', label: 'Forecasting', icon: TrendingUp },
    { id: 'reconciliation', label: 'Reconciliation', icon: RefreshCw },
  ] },
  { label: 'Cash flow', items: [
    { id: 'collections', label: 'Collections', icon: ArrowDownLeft },
    { id: 'customer-credit', label: 'Customer credit', icon: WalletCards },
    { id: 'payments', label: 'Payments', icon: BadgeDollarSign },
    { id: 'voided-payments', label: 'Voided payments', icon: RotateCcw },
  ] },
  { label: 'Operations', items: [
    { id: 'transfers', label: 'Transfer money', icon: ArrowLeftRight },
    { id: 'delivery-payables', label: 'Delivery payables', icon: Truck },
    { id: 'refunds', label: 'Customer refunds', icon: RotateCcw },
  ] },
  { label: 'Financial instruments', items: [
    { id: 'credit-cards', label: 'Credit cards', icon: CreditCard },
    { id: 'loans', label: 'Loans', icon: HandCoins },
    { id: 'cheques', label: 'Cheques', icon: Banknote },
  ] },
  { label: 'Accounting', items: [
    { id: 'expenses', label: 'Expense', icon: BriefcaseBusiness },
    { id: 'ledger', label: 'General ledger', icon: BookOpen },
    { id: 'reports', label: 'Reports', icon: FileBarChart },
    { id: 'interbranch', label: 'Interbranch', icon: Building2 },
    { id: 'user-accounts', label: 'User accounts', icon: Users },
  ] },
];

function Logo() {
  return <div className="logo"><span className="logo-mark"><span /><span /><span /></span><span>MDR Accounting</span></div>;
}

function Sidebar({ active, currentPath, setActive, open, close, user, onLogout }) {
  const selectedItem = sidebarSelection(active);
  const [activeBranches, setActiveBranches] = useState([]);
  const [branchesLoaded, setBranchesLoaded] = useState(false);
  const [branchListOpen, setBranchListOpen] = useState(false);
  const branchListRef = useRef(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(selectedItem === 'accounts');
  const customerCreditPage = active === 'customer-credit-history' ? 'customer-credit'
    : ['customer-credit-payment-method-history', 'customer-credit-movements'].includes(active) ? 'customer-credit-payment-methods' : active;
  const [customerCreditMenuOpen, setCustomerCreditMenuOpen] = useState(selectedItem === 'customer-credit');
  const [transferMenuOpen, setTransferMenuOpen] = useState(selectedItem === 'transfers');
  const [refundMenuOpen, setRefundMenuOpen] = useState(selectedItem === 'refunds');
  const [deliveryPayablesMenuOpen, setDeliveryPayablesMenuOpen] = useState(selectedItem === 'delivery-payables');
  const [creditCardMenuOpen, setCreditCardMenuOpen] = useState(selectedItem === 'credit-cards');
  const [loanMenuOpen, setLoanMenuOpen] = useState(selectedItem === 'loans');
  const [chequeMenuOpen, setChequeMenuOpen] = useState(selectedItem === 'cheques');
  const [expenseMenuOpen, setExpenseMenuOpen] = useState(selectedItem === 'expenses');
  useEffect(() => {
    if (selectedItem === 'accounts') setAccountMenuOpen(true);
    if (selectedItem === 'customer-credit') setCustomerCreditMenuOpen(true);
    if (selectedItem === 'transfers') setTransferMenuOpen(true);
    if (selectedItem === 'refunds') setRefundMenuOpen(true);
    if (selectedItem === 'delivery-payables') setDeliveryPayablesMenuOpen(true);
    if (selectedItem === 'credit-cards') setCreditCardMenuOpen(true);
    if (selectedItem === 'loans') setLoanMenuOpen(true);
    if (selectedItem === 'cheques') setChequeMenuOpen(true);
    if (selectedItem === 'expenses') setExpenseMenuOpen(true);
  }, [selectedItem]);
  useEffect(() => {
    let mounted = true;

    accountingApi.branchList('?active=1')
      .then(payload => {
        if (!mounted) return;
        const branches = Array.isArray(payload) ? payload : payload?.data || [];
        setActiveBranches(branches);
        setBranchesLoaded(true);
      })
      .catch(() => {
        if (mounted) setBranchesLoaded(true);
      });

    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    if (!branchListOpen) return undefined;
    const closeBranchList = event => {
      if (!branchListRef.current?.contains(event.target)) setBranchListOpen(false);
    };
    const closeOnEscape = event => {
      if (event.key === 'Escape') setBranchListOpen(false);
    };
    document.addEventListener('mousedown', closeBranchList);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeBranchList);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [branchListOpen]);

  const branchSummary = !branchesLoaded
    ? 'Company-wide access'
    : `${activeBranches.length} active branch${activeBranches.length === 1 ? '' : 'es'}`;

  return <>
    {open && <button className="scrim" onClick={close} aria-label="Close navigation" />}
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-top"><AppLink href={pagePath('dashboard')} onNavigate={close} aria-label="MDR Accounting dashboard"><Logo /></AppLink><button className="mobile-close" onClick={close}><X size={20}/></button></div>
      <div className="company-switcher-wrap" ref={branchListRef}>
        <button type="button" className={`company-switcher ${branchListOpen ? 'open' : ''}`} aria-expanded={branchListOpen} aria-controls="sidebar-branch-list" onClick={() => setBranchListOpen(value => !value)}>
          <span className="company-avatar"><Building2 size={16}/></span>
          <span className="company-switcher-copy"><strong>All MDR branches</strong><span>{branchSummary}</span></span>
          <ChevronDown className={branchListOpen ? 'open' : ''} size={16} aria-hidden="true"/>
        </button>
        {branchListOpen && <div className="company-branch-list" id="sidebar-branch-list" aria-label="Active MDR branches">
          <div className="company-branch-list-head"><span>Branches in this workspace</span><ShieldCheck size={14} aria-label="Centralized accounting workspace"/></div>
          {!branchesLoaded && <div className="company-branch-state"><RefreshCw className="spin" size={14}/>Loading branches…</div>}
          {branchesLoaded && activeBranches.length === 0 && <div className="company-branch-state">No active branches found.</div>}
          {activeBranches.map(branch => <div className="company-branch-row" key={branch.id}>
            <span className="company-branch-icon"><Store size={14}/></span>
            <span><strong>{branch.name}</strong><small>{branch.code || `Branch ${branch.id}`}</small></span>
            <em>Active</em>
          </div>)}
        </div>}
      </div>
      <nav>
        {navGroups.map(group => <div className="nav-group" key={group.label}>
          <p>{group.label}</p>
          {group.items.map(item => item.id === 'accounts' ? <div className="nav-dropdown" key={item.id}>
            <button type="button" className={`nav-dropdown-toggle ${selectedItem === 'accounts' ? 'parent-active' : ''}`}
              aria-expanded={accountMenuOpen} onClick={() => setAccountMenuOpen(value => !value)}>
              <item.icon size={18}/><span>{item.label}</span><ChevronDown className={accountMenuOpen ? 'open' : ''} size={15}/>
            </button>
            {accountMenuOpen && <div className="nav-submenu">
              {[{ href: pagePath('accounts'), label: 'Enabled accounts', icon: CheckCircle2 },
                { href: pagePath('accounts', null, { view: 'disabled' }), label: 'Disabled accounts', icon: XCircle }].map(link => (
                <AppLink key={link.href} href={link.href} onNavigate={close}
                  className={currentPath === link.href ? 'active' : ''}
                  aria-current={currentPath === link.href ? 'page' : undefined}>
                  <link.icon size={14}/><span>{link.label}</span>
                </AppLink>
              ))}
            </div>}
          </div> : item.id === 'customer-credit' ? <div className="nav-dropdown" key={item.id}>
            <button type="button" className={`nav-dropdown-toggle ${selectedItem === 'customer-credit' ? 'parent-active' : ''}`}
              aria-expanded={customerCreditMenuOpen} onClick={() => setCustomerCreditMenuOpen(value => !value)}>
              <item.icon size={18}/><span>{item.label}</span><ChevronDown className={customerCreditMenuOpen ? 'open' : ''} size={15}/>
            </button>
            {customerCreditMenuOpen && <div className="nav-submenu">
              {[{ id: 'customer-credit-payment-methods', label: 'Credit by payment method', icon: FileBarChart },
                { id: 'customer-credit', label: 'Customer balances', icon: Users }].map(link => (
                <AppLink key={link.id} href={pagePath(link.id)} onNavigate={close}
                  className={customerCreditPage === link.id ? 'active' : ''}
                  aria-current={active === link.id ? 'page' : undefined}>
                  <link.icon size={14}/><span>{link.label}</span>
                </AppLink>
              ))}
            </div>}
          </div> : item.id === 'delivery-payables' ? <div className="nav-dropdown" key={item.id}>
            <button type="button" className={`nav-dropdown-toggle ${selectedItem === 'delivery-payables' ? 'parent-active' : ''}`} aria-expanded={deliveryPayablesMenuOpen} onClick={() => setDeliveryPayablesMenuOpen(value => !value)}><item.icon size={18}/><span>{item.label}</span><ChevronDown className={deliveryPayablesMenuOpen ? 'open' : ''} size={15}/></button>
            {deliveryPayablesMenuOpen && <div className="nav-submenu"><AppLink href={pagePath('delivery-payables')} className={active === 'delivery-payables' ? 'active' : ''} aria-current={active === 'delivery-payables' ? 'page' : undefined} onNavigate={close}><BadgeDollarSign size={14}/><span>Pay provider</span></AppLink><AppLink href={pagePath('delivery-payables-list')} className={active === 'delivery-payables-list' ? 'active' : ''} aria-current={active === 'delivery-payables-list' ? 'page' : undefined} onNavigate={close}><ReceiptText size={14}/><span>Payables list</span></AppLink></div>}
          </div> : item.id === 'refunds' ? <div className="nav-dropdown" key={item.id}>
            <button type="button" className={`nav-dropdown-toggle ${selectedItem === 'refunds' ? 'parent-active' : ''}`} aria-expanded={refundMenuOpen} onClick={() => setRefundMenuOpen(value => !value)}><item.icon size={18}/><span>{item.label}</span><ChevronDown className={refundMenuOpen ? 'open' : ''} size={15}/></button>
            {refundMenuOpen && <div className="nav-submenu"><AppLink href={pagePath('refunds')} className={active === 'refunds' ? 'active' : ''} aria-current={active === 'refunds' ? 'page' : undefined} onNavigate={close}><Plus size={14}/><span>Add refund</span></AppLink><AppLink href={pagePath('refund-list')} className={active === 'refund-list' ? 'active' : ''} aria-current={active === 'refund-list' ? 'page' : undefined} onNavigate={close}><ReceiptText size={14}/><span>Refund list</span></AppLink></div>}
          </div> : item.id === 'transfers' ? <div className="nav-dropdown" key={item.id}>
            <button type="button" className={`nav-dropdown-toggle ${selectedItem === 'transfers' ? 'parent-active' : ''}`} aria-expanded={transferMenuOpen} onClick={() => setTransferMenuOpen(value => !value)}><item.icon size={18}/><span>{item.label}</span><ChevronDown className={transferMenuOpen ? 'open' : ''} size={15}/></button>
            {transferMenuOpen && <div className="nav-submenu"><AppLink href={pagePath('transfers')} className={active === 'transfers' ? 'active' : ''} aria-current={active === 'transfers' ? 'page' : undefined} onNavigate={close}><Plus size={14}/><span>New transfer</span></AppLink><AppLink href={pagePath('transfer-history')} className={active === 'transfer-history' ? 'active' : ''} aria-current={active === 'transfer-history' ? 'page' : undefined} onNavigate={close}><ReceiptText size={14}/><span>History</span></AppLink></div>}
          </div> : item.id === 'credit-cards' ? <div className="nav-dropdown" key={item.id}>
            <button type="button" className={`nav-dropdown-toggle ${selectedItem === 'credit-cards' ? 'parent-active' : ''}`} aria-expanded={creditCardMenuOpen} onClick={() => setCreditCardMenuOpen(value => !value)}><item.icon size={18}/><span>{item.label}</span><ChevronDown className={creditCardMenuOpen ? 'open' : ''} size={15}/></button>
            {creditCardMenuOpen && <div className="nav-submenu"><AppLink href={pagePath('credit-cards')} className={currentPath === '/credit-cards' || /^\/credit-cards\/(?!new$|upcoming$|issues$|paid$)[^/]+(?:\/adjustments)?$/.test(currentPath) ? 'active' : ''} aria-current={currentPath === '/credit-cards' ? 'page' : undefined} onNavigate={close}><ReceiptText size={14}/><span>Credit card list</span></AppLink><AppLink href={pagePath('credit-cards', null, { view: 'upcoming' })} className={currentPath === '/credit-cards/upcoming' ? 'active' : ''} aria-current={currentPath === '/credit-cards/upcoming' ? 'page' : undefined} onNavigate={close}><CalendarDays size={14}/><span>Upcoming dues</span></AppLink><AppLink href={pagePath('credit-cards', null, { view: 'issues' })} className={currentPath === '/credit-cards/issues' ? 'active' : ''} aria-current={currentPath === '/credit-cards/issues' ? 'page' : undefined} onNavigate={close}><XCircle size={14}/><span>Credit card issues</span></AppLink><AppLink href={pagePath('credit-cards', null, { view: 'paid' })} className={currentPath === '/credit-cards/paid' ? 'active' : ''} aria-current={currentPath === '/credit-cards/paid' ? 'page' : undefined} onNavigate={close}><CheckCircle2 size={14}/><span>Paid transactions</span></AppLink></div>}
          </div> : item.id === 'loans' ? <div className="nav-dropdown" key={item.id}>
            <button type="button" className={`nav-dropdown-toggle ${selectedItem === 'loans' ? 'parent-active' : ''}`} aria-expanded={loanMenuOpen} onClick={() => setLoanMenuOpen(value => !value)}><item.icon size={18}/><span>{item.label}</span><ChevronDown className={loanMenuOpen ? 'open' : ''} size={15}/></button>
            {loanMenuOpen && <div className="nav-submenu"><AppLink href={pagePath('loans')} className={currentPath === '/loans' || /^\/loans\/(?!new$|upcoming$|issues$|paid$)[^/]+$/.test(currentPath) ? 'active' : ''} aria-current={currentPath === '/loans' ? 'page' : undefined} onNavigate={close}><ReceiptText size={14}/><span>Loan list</span></AppLink><AppLink href={pagePath('loans', null, { view: 'upcoming' })} className={currentPath === '/loans/upcoming' ? 'active' : ''} aria-current={currentPath === '/loans/upcoming' ? 'page' : undefined} onNavigate={close}><CalendarDays size={14}/><span>Upcoming dues</span></AppLink><AppLink href={pagePath('loans', null, { view: 'issues' })} className={currentPath === '/loans/issues' ? 'active' : ''} aria-current={currentPath === '/loans/issues' ? 'page' : undefined} onNavigate={close}><XCircle size={14}/><span>Loan issues</span></AppLink><AppLink href={pagePath('loans', null, { view: 'paid' })} className={currentPath === '/loans/paid' ? 'active' : ''} aria-current={currentPath === '/loans/paid' ? 'page' : undefined} onNavigate={close}><CheckCircle2 size={14}/><span>Paid loans</span></AppLink></div>}
          </div> : item.id === 'cheques' ? <div className="nav-dropdown" key={item.id}>
            <button type="button" className={`nav-dropdown-toggle ${selectedItem === 'cheques' ? 'parent-active' : ''}`} aria-expanded={chequeMenuOpen} onClick={() => setChequeMenuOpen(value => !value)}><item.icon size={18}/><span>{item.label}</span><ChevronDown className={chequeMenuOpen ? 'open' : ''} size={15}/></button>
            {chequeMenuOpen && <div className="nav-submenu"><AppLink href={pagePath('cheques', null, { view: 'checking-accounts' })} className={currentPath === '/cheques/checking-accounts' || /^\/cheques\/checking-accounts\/[^/]+$/.test(currentPath) ? 'active' : ''} onNavigate={close}><Landmark size={14}/><span>Checking accounts</span></AppLink><AppLink href={pagePath('cheques')} className={currentPath === '/cheques' ? 'active' : ''} onNavigate={close}><ReceiptText size={14}/><span>Cheque list</span></AppLink><AppLink href={pagePath('cheques', null, { view: 'due' })} className={currentPath === '/cheques/due' || /^\/cheques\/banks\/[^/]+\/dues$/.test(currentPath) ? 'active' : ''} onNavigate={close}><CalendarDays size={14}/><span>Cheque due</span></AppLink><AppLink href={pagePath('cheques', null, { view: 'issues' })} className={currentPath === '/cheques/issues' ? 'active' : ''} onNavigate={close}><XCircle size={14}/><span>Cheque issues</span></AppLink><AppLink href={pagePath('cheques', null, { view: 'paid' })} className={currentPath === '/cheques/paid' || /^\/cheques\/paid\/[^/]+$/.test(currentPath) ? 'active' : ''} onNavigate={close}><CheckCircle2 size={14}/><span>Cheque paid</span></AppLink></div>}
          </div> : item.id === 'expenses' ? <div className="nav-dropdown expense-nav" key={item.id}>
            <button type="button" className={`nav-dropdown-toggle ${selectedItem === 'expenses' ? 'parent-active' : ''}`} aria-expanded={expenseMenuOpen} onClick={() => setExpenseMenuOpen(value => !value)}><item.icon size={18}/><span>{item.label}</span><ChevronDown className={expenseMenuOpen ? 'open' : ''} size={15}/></button>
            {expenseMenuOpen && <div className="nav-submenu expense-nav-submenu"><AppLink href={pagePath('expenses', null, { view: 'chart-accounts' })} className={currentPath === '/expenses/chart-accounts' ? 'active' : ''} aria-current={currentPath === '/expenses/chart-accounts' ? 'page' : undefined} onNavigate={close}><FolderTree size={14}/><span>Chart of Accounts</span></AppLink><AppLink href={pagePath('expenses', null, { view: 'types' })} className={currentPath === '/expenses/types' ? 'active' : ''} aria-current={currentPath === '/expenses/types' ? 'page' : undefined} onNavigate={close}><Tags size={14}/><span>Expense Type</span></AppLink><AppLink href={pagePath('expenses', null, { view: 'categories' })} className={currentPath === '/expenses/categories' ? 'active' : ''} aria-current={currentPath === '/expenses/categories' ? 'page' : undefined} onNavigate={close}><TableProperties size={14}/><span>Expense Category</span></AppLink><AppLink href={pagePath('expenses', null, { view: 'items' })} className={currentPath === '/expenses/items' ? 'active' : ''} aria-current={currentPath === '/expenses/items' ? 'page' : undefined} onNavigate={close}><ReceiptText size={14}/><span>Expense</span></AppLink><AppLink href={pagePath('expenses', null, { view: 'new' })} className={currentPath === '/expenses/new' ? 'active' : ''} aria-current={currentPath === '/expenses/new' ? 'page' : undefined} onNavigate={close}><Plus size={14}/><span>Add expense transaction</span></AppLink><AppLink href={pagePath('expenses', null, { view: 'ledger' })} className={currentPath === '/expenses' || currentPath === '/expenses/ledger' || currentPath === '/expenses/approvals' ? 'active' : ''} aria-current={currentPath === '/expenses' || currentPath === '/expenses/ledger' ? 'page' : undefined} onNavigate={close}><ReceiptText size={14}/><span>Expense transaction list</span></AppLink></div>}
          </div> : <AppLink href={pagePath(item.id)} key={item.id} className={selectedItem === item.id ? 'active' : ''} aria-current={selectedItem === item.id ? 'page' : undefined} onNavigate={close}>
            <item.icon size={18}/><span>{item.label}</span>{item.count && <em>{item.count}</em>}
          </AppLink>)}
        </div>)}
      </nav>
      <div className="sidebar-footer">
        <AppLink href={pagePath('help')}><CircleHelp size={18}/><span>Help center</span></AppLink>
        <AppLink href={pagePath('settings')}><Settings size={18}/><span>Settings</span></AppLink>
        <button onClick={onLogout}><LogOut size={18}/><span>Sign out</span></button>
        <div className="user-card"><div className="avatar">{(user?.name || user?.username || 'User').split(/\s+/).map(part => part[0]).join('').slice(0,2).toUpperCase()}</div><div><strong>{user?.name || user?.username || 'Accounting user'}</strong><span>{String(user?.role || 'viewer').replaceAll('_', ' ')}</span></div><MoreHorizontal size={18}/></div>
      </div>
    </aside>
  </>;
}

function Header({ active, onMenu, onChequeDeposit, isCheckingAccounts = false }) {
  const title = navGroups.flatMap(g => g.items).find(i => i.id === active)?.label || standalonePageTitles[active] || 'Dashboard';
  return <header>
    <button className="menu-button" onClick={onMenu}><Menu size={21}/></button>
    <div className="page-heading"><span>Accounting</span><ChevronRight size={14}/><strong>{title}</strong></div>
    <div className="header-actions">
      <label className="search-box"><Search size={17}/><input placeholder="Search anything…"/><kbd>⌘ K</kbd></label>
      <button className="icon-button" aria-label="Notifications"><Bell size={19}/><span className="notification-dot"/></button>
      {isCheckingAccounts && <button className="primary-button" onClick={onChequeDeposit}><Banknote size={18}/>Deposit balance</button>}
    </div>
  </header>;
}

function MiniChart({ dataPoints }) {
  const chartPoints = Array.isArray(dataPoints) ? dataPoints : [];
  const values = chartPoints.map(point => Number(point.cumulative_net_cash_flow || 0));
  const rawMin = Math.min(0, ...values);
  const rawMax = Math.max(0, ...values);
  const span = rawMax - rawMin || 1;
  const min = rawMin - span * 0.08;
  const max = rawMax + span * 0.08;
  const yFor = value => 115 - ((value - min) / (max - min)) * 100;
  const xFor = index => chartPoints.length <= 1 ? 280 : (index / (chartPoints.length - 1)) * 560;
  const linePoints = chartPoints.map((point, index) => `${xFor(index)},${yFor(Number(point.cumulative_net_cash_flow || 0))}`).join(' ');
  const baselineY = yFor(0);
  const labelIndexes = chartPoints.length <= 5
    ? chartPoints.map((_, index) => index)
    : Array.from(new Set([0, 1, 2, 3, 4].map(step => Math.round(step * (chartPoints.length - 1) / 4))));
  const lastValue = values.at(-1) || 0;
  return <div className="chart-wrap">
    <svg viewBox="0 0 560 140" preserveAspectRatio="none" aria-label="Cash flow trend chart">
      <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#347967" stopOpacity=".24"/><stop offset="1" stopColor="#347967" stopOpacity="0"/></linearGradient></defs>
      {[24,54,84,114].map(y => <line key={y} x1="0" x2="560" y1={y} y2={y} stroke="#e8efed" strokeWidth="1" strokeDasharray="4 5"/>)}
      <line x1="0" x2="560" y1={baselineY} y2={baselineY} stroke="#dae6e3" strokeWidth="1"/>
      {chartPoints.length > 0 && <polygon points={`0,${baselineY} ${linePoints} 560,${baselineY}`} fill="url(#area)"/>}
      {chartPoints.length > 0 && <polyline points={linePoints} fill="none" stroke="#2c705e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>}
      {chartPoints.length > 0 && <circle cx={xFor(chartPoints.length - 1)} cy={yFor(lastValue)} r="5" fill="#fff" stroke="#2c705e" strokeWidth="3"/>}
    </svg>
    <div className="chart-labels">{labelIndexes.map(index => <span key={chartPoints[index]?.date || index}>{chartPoints[index]?.date ? shortDate(chartPoints[index].date) : ''}</span>)}</div>
  </div>;
}

function Dashboard({ onNavigate }) {
  const [selectedDay, setSelectedDay] = useState(() => localIsoDate(new Date()));
  const dayFrom = selectedDay;
  const dayTo = selectedDay;
  const [cashBalance, setCashBalance] = useState(null);
  const [cashBalanceError, setCashBalanceError] = useState('');
  const [collections, setCollections] = useState(null);
  const [collectionsError, setCollectionsError] = useState('');
  const [payments, setPayments] = useState(null);
  const [paymentsError, setPaymentsError] = useState('');
  const [upcomingDues, setUpcomingDues] = useState(null);
  const [upcomingDuesError, setUpcomingDuesError] = useState('');
  const [cashFlow, setCashFlow] = useState(null);
  const [cashFlowError, setCashFlowError] = useState('');
  const [upcomingDuesList, setUpcomingDuesList] = useState(null);
  const [upcomingDuesListError, setUpcomingDuesListError] = useState('');
  const [duePaymentMethodType, setDuePaymentMethodType] = useState('');
  const [dueInstitutionId, setDueInstitutionId] = useState('');
  const [dueFilterOptions, setDueFilterOptions] = useState({ paymentMethods: [], institutions: [] });

  useEffect(() => {
    let current = true;
    Promise.allSettled([
      accountingApi.paymentMethods('?active=1&creates_obligation=1'),
      accountingApi.financialInstitutions('?type=bank&active=1'),
    ]).then(([paymentMethodsResult, institutionsResult]) => {
      if (!current) return;
      const configuredMethods = paymentMethodsResult.status === 'fulfilled'
        ? (Array.isArray(paymentMethodsResult.value) ? paymentMethodsResult.value : paymentMethodsResult.value?.data || [])
        : [];
      const methodLabels = new Map(configuredMethods.map(method => [method.type, method.name]));
      const paymentMethods = [
        { type: 'credit_card', name: methodLabels.get('credit_card') || 'Credit card' },
        { type: 'cheque', name: methodLabels.get('cheque') || 'Cheque' },
        { type: 'other', name: 'Other payables' },
      ];
      const institutions = institutionsResult.status === 'fulfilled'
        ? (Array.isArray(institutionsResult.value) ? institutionsResult.value : institutionsResult.value?.data || [])
        : [];
      setDueFilterOptions({ paymentMethods, institutions });
    });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    setCashBalance(null);
    setCashBalanceError('');
    accountingApi.dashboardTotalCashBalance(dayFrom, dayTo)
      .then(result => {
        if (current) setCashBalance(result);
      })
      .catch(error => {
        if (current) setCashBalanceError(error.message || 'Cash balance could not be loaded.');
      });
    return () => { current = false; };
  }, [dayFrom, dayTo]);

  useEffect(() => {
    let current = true;
    setCollections(null);
    setCollectionsError('');
    accountingApi.dashboardCollections(dayFrom, dayTo)
      .then(result => {
        if (current) setCollections(result);
      })
      .catch(error => {
        if (current) setCollectionsError(error.message || 'Collections could not be loaded.');
      });
    return () => { current = false; };
  }, [dayFrom, dayTo]);

  useEffect(() => {
    let current = true;
    setPayments(null);
    setPaymentsError('');
    accountingApi.dashboardPayments(dayFrom, dayTo)
      .then(result => {
        if (current) setPayments(result);
      })
      .catch(error => {
        if (current) setPaymentsError(error.message || 'Payments could not be loaded.');
      });
    return () => { current = false; };
  }, [dayFrom, dayTo]);

  useEffect(() => {
    let current = true;
    setUpcomingDues(null);
    setUpcomingDuesError('');
    accountingApi.dashboardUpcomingDues(null, dayTo)
      .then(result => {
        if (current) setUpcomingDues(result);
      })
      .catch(error => {
        if (current) setUpcomingDuesError(error.message || 'Upcoming dues could not be loaded.');
      });
    return () => { current = false; };
  }, [dayFrom, dayTo]);

  useEffect(() => {
    let current = true;
    setCashFlow(null);
    setCashFlowError('');
    accountingApi.dashboardCashFlow(dayFrom, dayTo)
      .then(result => {
        if (current) setCashFlow(result);
      })
      .catch(error => {
        if (current) setCashFlowError(error.message || 'Cash flow could not be loaded.');
      });
    return () => { current = false; };
  }, [dayFrom, dayTo]);

  useEffect(() => {
    let current = true;
    setUpcomingDuesList(null);
    setUpcomingDuesListError('');
    const params = new URLSearchParams({ day_from: '2000-01-01', day_to: dayTo, as_of: dayTo, limit: '5' });
    if (duePaymentMethodType) params.set('payment_method_type', duePaymentMethodType);
    if (dueInstitutionId) params.set('financial_institution_id', dueInstitutionId);
    accountingApi.dashboardUpcomingDuesList(`?${params.toString()}`)
      .then(result => {
        if (current) setUpcomingDuesList(result);
      })
      .catch(error => {
        if (current) setUpcomingDuesListError(error.message || 'Upcoming dues list could not be loaded.');
      });
    return () => { current = false; };
  }, [dayFrom, dayTo, duePaymentMethodType, dueInstitutionId]);

  const changeDay = amount => {
    const next = new Date(`${selectedDay}T00:00:00`);
    next.setDate(next.getDate() + amount);
    setSelectedDay(localIsoDate(next));
  };

  const totalCashBalance = cashBalance?.total_cash_balance == null ? Number.NaN : Number(cashBalance.total_cash_balance);
  const changePercentage = cashBalance?.change_percentage == null ? Number.NaN : Number(cashBalance.change_percentage);
  const hasCashBalance = Number.isFinite(totalCashBalance);
  const hasChange = Number.isFinite(changePercentage);
  const changeClass = changePercentage > 0 ? 'positive' : changePercentage < 0 ? 'negative' : '';
  const ChangeIcon = changePercentage < 0 ? ArrowDownLeft : ArrowUpRight;
  const totalCollections = collections?.total_collections == null ? Number.NaN : Number(collections.total_collections);
  const collectionsChange = collections?.change_percentage == null ? Number.NaN : Number(collections.change_percentage);
  const hasCollections = Number.isFinite(totalCollections);
  const hasCollectionsChange = Number.isFinite(collectionsChange);
  const collectionsChangeClass = collectionsChange > 0 ? 'positive' : collectionsChange < 0 ? 'negative' : '';
  const CollectionsChangeIcon = collectionsChange < 0 ? ArrowDownLeft : ArrowUpRight;
  const totalPayments = payments?.total_payments == null ? Number.NaN : Number(payments.total_payments);
  const paymentsChange = payments?.change_percentage == null ? Number.NaN : Number(payments.change_percentage);
  const hasPayments = Number.isFinite(totalPayments);
  const nonCashCommitments = payments?.non_cash_commitments_total == null ? Number.NaN : Number(payments.non_cash_commitments_total);
  const creditCardCharges = payments?.credit_card_charges == null ? Number.NaN : Number(payments.credit_card_charges);
  const chequesIssued = payments?.cheques_issued == null ? Number.NaN : Number(payments.cheques_issued);
  const nonCashCommitmentCount = Number(payments?.non_cash_commitment_count || 0);
  const creditCardChargeCount = Number(payments?.credit_card_charge_count || 0);
  const chequeIssuedCount = Number(payments?.cheque_issued_count || 0);
  const hasNonCashCommitments = [nonCashCommitments, creditCardCharges, chequesIssued].every(Number.isFinite);
  const hasPaymentsChange = Number.isFinite(paymentsChange);
  const paymentsChangeClass = paymentsChange > 0 ? 'negative' : paymentsChange < 0 ? 'positive' : '';
  const PaymentsChangeIcon = paymentsChange < 0 ? ArrowDownLeft : ArrowUpRight;
  const totalUpcomingDues = upcomingDues?.total_upcoming_dues == null ? Number.NaN : Number(upcomingDues.total_upcoming_dues);
  const obligationCount = upcomingDues?.obligation_count == null ? Number.NaN : Number(upcomingDues.obligation_count);
  const hasUpcomingDues = Number.isFinite(totalUpcomingDues);
  const hasObligationCount = Number.isFinite(obligationCount);
  const nearestDueDate = upcomingDues?.nearest_due_date;
  const cashFlowMoneyIn = cashFlow?.money_in == null ? Number.NaN : Number(cashFlow.money_in);
  const cashFlowMoneyOut = cashFlow?.money_out == null ? Number.NaN : Number(cashFlow.money_out);
  const cashFlowNet = cashFlow?.net_cash_flow == null ? Number.NaN : Number(cashFlow.net_cash_flow);
  const hasCashFlow = [cashFlowMoneyIn, cashFlowMoneyOut, cashFlowNet].every(Number.isFinite);
  const isToday = dayFrom === dayTo && dayTo === localIsoDate(new Date());
  const periodLabel = isToday ? `Today · ${shortDate(dayTo, true)}` : shortDate(dayTo, true);
  const selectedDayHeading = new Intl.DateTimeFormat('en-PH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${selectedDay}T00:00:00`)).toUpperCase();
  const hasDueFilters = Boolean(duePaymentMethodType || dueInstitutionId);

  return <main className="content">
    <section className="welcome-row">
      <div><p className="eyebrow">{selectedDayHeading}</p><h1>{isToday ? 'Today’s activity' : 'Daily activity'}</h1><p>Collections, payments, dues, and account movements recorded on this day only.</p></div>
      <div className="daily-date-control"><button type="button" onClick={() => changeDay(-1)} aria-label="Previous day"><ChevronDown size={16}/></button><label><CalendarDays size={16}/><input type="date" value={selectedDay} onChange={event => event.target.value && setSelectedDay(event.target.value)}/></label><button type="button" onClick={() => changeDay(1)} aria-label="Next day"><ChevronDown size={16}/></button>{!isToday && <button type="button" className="daily-today-button" onClick={() => setSelectedDay(localIsoDate(new Date()))}>Today</button>}</div>
    </section>

    <section className="metric-grid">
      <AppLink href={pagePath('cash-balance')} className="metric-card featured" title={cashBalanceError || undefined}><div className="metric-top"><span>Available money</span><div className="metric-icon"><WalletCards size={19}/></div></div><strong>{cashBalanceError ? 'Unavailable' : hasCashBalance ? peso.format(totalCashBalance) : 'Loading…'}</strong><div className="metric-foot">{cashBalanceError ? <span>Could not load balance</span> : cashBalance ? <><span className={changeClass}>{hasChange && <ChangeIcon size={14}/>} {hasChange ? `${Math.abs(changePercentage).toFixed(2)}%` : '—'}</span><span>movement during this day</span></> : <span>As of {shortDate(dayTo, true)}</span>}</div></AppLink>
      <AppLink href={pagePath('collections')} className="metric-card" title={collectionsError || undefined}><div className="metric-top"><span>Collected this day</span><div className="metric-icon pale-green"><ArrowDownLeft size={19}/></div></div><strong>{collectionsError ? 'Unavailable' : hasCollections ? peso.format(totalCollections) : 'Loading…'}</strong><div className="metric-foot">{collectionsError ? <span>Could not load collections</span> : collections ? <><span className={collectionsChangeClass}>{hasCollectionsChange && <CollectionsChangeIcon size={14}/>} {hasCollectionsChange ? `${Math.abs(collectionsChange).toFixed(2)}%` : '—'}</span><span>vs. previous day</span></> : <span>{periodLabel}</span>}</div></AppLink>
      <AppLink href={pagePath('payments')} className="metric-card" title={paymentsError || undefined}><div className="metric-top"><span>Paid this day</span><div className="metric-icon pale-amber"><ArrowUpRight size={19}/></div></div><strong>{paymentsError ? 'Unavailable' : hasPayments ? peso.format(totalPayments) : 'Loading…'}</strong><div className="metric-foot">{paymentsError ? <span>Could not load payments</span> : payments ? <><span className={paymentsChangeClass}>{hasPaymentsChange && <PaymentsChangeIcon size={14}/>} {hasPaymentsChange ? `${Math.abs(paymentsChange).toFixed(2)}%` : '—'}</span><span>vs. previous day</span></> : <span>{periodLabel}</span>}</div></AppLink>
      <AppLink href={pagePath('payables')} className="metric-card" title={upcomingDuesError || undefined}><div className="metric-top"><span>Unpaid due</span><div className="metric-icon pale-red"><CalendarDays size={19}/></div></div><strong>{upcomingDuesError ? 'Unavailable' : hasUpcomingDues ? peso.format(totalUpcomingDues) : 'Loading…'}</strong><div className="metric-foot">{upcomingDuesError ? <span>Could not load dues</span> : upcomingDues ? <><span className="warning">{hasObligationCount ? `${obligationCount} ${obligationCount === 1 ? 'obligation' : 'obligations'}` : '—'}</span><span>due through {shortDate(selectedDay)}</span></> : <span>{periodLabel}</span>}</div></AppLink>
    </section>

    <section className="panel non-cash-commitments-panel">
      <div className="non-cash-commitments-copy"><span className="non-cash-kicker"><ShieldCheck size={14}/>Not included in paid cash</span><h2>Non-cash commitments</h2><p>Credit-card charges and cheques issued on {shortDate(selectedDay, true)}. They count as paid only when the card or cheque is settled.</p></div>
      {paymentsError ? <div className="non-cash-commitments-state">Unavailable</div> : !payments || !hasNonCashCommitments ? <div className="non-cash-commitments-state"><RefreshCw className="spin" size={18}/>Loading…</div> : <>
        <div className="non-cash-commitment-total"><span>Committed this day</span><strong>{peso.format(nonCashCommitments)}</strong><small>{nonCashCommitmentCount} {nonCashCommitmentCount === 1 ? 'commitment' : 'commitments'}</small></div>
        <AppLink href={pagePath('payments')} className="non-cash-commitment-breakdown card"><CreditCard size={19}/><span><small>Credit-card charges</small><strong>{peso.format(creditCardCharges)}</strong><em>{creditCardChargeCount} {creditCardChargeCount === 1 ? 'charge' : 'charges'}</em></span></AppLink>
        <AppLink href={pagePath('cheques', null, { view: 'due' })} className="non-cash-commitment-breakdown cheque"><Banknote size={19}/><span><small>Cheques issued</small><strong>{peso.format(chequesIssued)}</strong><em>{chequeIssuedCount} {chequeIssuedCount === 1 ? 'cheque' : 'cheques'}</em></span></AppLink>
      </>}
    </section>

    <section className="dashboard-grid">
      <article className="panel daily-movement-panel">
        <div className="panel-head"><div><h2>Money movement</h2><p>Posted inflows and outflows on {shortDate(selectedDay, true)}</p></div><span className="daily-scope-badge"><CalendarDays size={13}/>One day only</span></div>
        {cashFlowError ? <div className="cashflow-state error-state"><CircleHelp size={19}/><span>{cashFlowError}</span></div> : !cashFlow || !hasCashFlow ? <div className="cashflow-state"><RefreshCw className="spin" size={19}/><span>Loading daily movement…</span></div> : <div className="daily-movement-grid"><article className="in"><span><ArrowDownLeft size={16}/>Money in</span><strong>{peso.format(cashFlowMoneyIn)}</strong><small>Funds received on this day</small></article><article className="out"><span><ArrowUpRight size={16}/>Money out</span><strong>{peso.format(cashFlowMoneyOut)}</strong><small>Funds released on this day</small></article><article className={cashFlowNet < 0 ? 'net negative' : 'net'}><span><ArrowLeftRight size={16}/>Net movement</span><strong>{cashFlowNet > 0 ? '+' : ''}{peso.format(cashFlowNet)}</strong><small>{cashFlowNet > 0 ? 'More money entered than left' : cashFlowNet < 0 ? 'More money left than entered' : 'Inflows and outflows are balanced'}</small></article></div>}
      </article>
      <article className="panel obligations-panel">
        <div className="panel-head"><div><h2>Payments due</h2><p>All unpaid obligations due on or before {shortDate(selectedDay, true)}</p></div><AppLink href={pagePath('payables')} className="link-button">Open payables</AppLink></div>
        <div className="due-filter-bar">
          <label><span>Payment method</span><select value={duePaymentMethodType} onChange={event => setDuePaymentMethodType(event.target.value)}><option value="">All payment methods</option>{dueFilterOptions.paymentMethods.map(method => <option key={method.type} value={method.type}>{method.name}</option>)}</select></label>
          <label><span>Bank</span><select value={dueInstitutionId} onChange={event => setDueInstitutionId(event.target.value)}><option value="">All banks</option>{dueFilterOptions.institutions.map(institution => <option key={institution.id} value={institution.id}>{institution.name}</option>)}</select></label>
          {hasDueFilters && <button type="button" onClick={() => { setDuePaymentMethodType(''); setDueInstitutionId(''); }}>Clear</button>}
        </div>
        {upcomingDuesListError ? <div className="dashboard-panel-state error-state"><CircleHelp size={19}/><span>{upcomingDuesListError}</span></div> : !upcomingDuesList ? <div className="dashboard-panel-state"><RefreshCw className="spin" size={19}/><span>Loading unpaid dues…</span></div> : upcomingDuesList.data?.length === 0 ? <div className="dashboard-panel-state daily-clear-state"><CheckCircle2 size={22}/><strong>No unpaid payments due</strong><span>There are no current or overdue obligations.</span></div> : <div className="due-list">{(upcomingDuesList.data || []).map(item => {
          const urgent = item.is_overdue || Number(item.days_until_due) <= 3;
          return <div className="due-row" key={item.id}>
            <div className={`due-date ${urgent ? 'urgent' : ''}`}><strong>{item.due_day || item.due?.split(' ')[1]}</strong><span>{item.due_month || item.due?.split(' ')[0]}</span></div>
            <div className="due-info"><strong>{item.vendor || 'Obligation'}</strong><span>{[item.ref || item.number || humanize(item.type), item.financial_institution].filter(Boolean).join(' · ')}</span></div>
            <div className="due-amount"><strong>{money(item.amount_due ?? item.amount, item.currency || 'PHP')}</strong><span className={urgent ? 'red' : ''}>{item.urgency || (item.is_overdue ? 'Overdue' : item.due)}</span></div>
          </div>;
        })}</div>}
      </article>
    </section>
  </main>;
}

function StatusPill({ status }) { return <span className={`status ${status.toLowerCase()}`}>{status === 'Posted' && <Check size={12}/>} {status}</span>; }

function CollectionsPage() {
  const today = localIsoDate(new Date());
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState('');
  const [branchesLoading, setBranchesLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(today);
  const [dateTo, setDateTo] = useState(today);
  const [page, setPage] = useState(1);
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    accountingApi.branches('?active=1')
      .then(response => {
        if (current) setBranches(Array.isArray(response) ? response : response?.data || []);
      })
      .catch(() => {
        if (current) setBranches([]);
      })
      .finally(() => {
        if (current) setBranchesLoading(false);
      });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ page: String(page), per_page: '15' });
      params.set('day_from', dateFrom);
      params.set('day_to', dateTo);
      if (branchId) params.set('branch_id', branchId);
      if (filter !== 'All') params.set('status', filter.toLowerCase());
      if (search.trim()) params.set('search', search.trim());
      setLoading(true);
      setError('');
      accountingApi.collections(`?${params.toString()}`)
        .then(response => current && setPayload(response))
        .catch(requestError => current && setError(requestError.message || 'Collections could not be loaded.'))
        .finally(() => current && setLoading(false));
    }, search.trim() ? 250 : 0);

    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [filter, search, branchId, dateFrom, dateTo, page]);

  const summary = payload?.summary || {};
  const records = Array.isArray(payload?.data) ? payload.data : [];
  const currentPage = Number(payload?.current_page || page);
  const lastPage = Number(payload?.last_page || 1);
  const changeFilter = value => {
    setFilter(value);
    setPage(1);
  };
  const changeSearch = event => {
    setSearch(event.target.value);
    setPage(1);
  };
  const changeBranch = event => {
    setBranchId(event.target.value);
    setPage(1);
  };
  const changeDateFrom = event => {
    const value = event.target.value;
    setDateFrom(value);
    if (dateTo < value) setDateTo(value);
    setPage(1);
  };
  const changeDateTo = event => {
    const value = event.target.value;
    setDateTo(value);
    if (dateFrom > value) setDateFrom(value);
    setPage(1);
  };
  const showToday = () => {
    setDateFrom(today);
    setDateTo(today);
    setPage(1);
  };
  const isDaily = dateFrom === dateTo;
  const periodLabel = isDaily ? calendarDate(dateFrom) : `${calendarDate(dateFrom)} – ${calendarDate(dateTo)}`;

  return <main className="content inner-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>Daily collections</h1><p>Track incoming customer collections by day or across a selected date range.</p></div><button className="secondary-button"><Download size={17}/>Export</button></div>
    <section className="summary-strip"><div><span>{isDaily ? 'Daily volume' : 'Range volume'}</span><strong>{peso.format(Number(summary.total_volume || 0))}</strong><small className="collection-period-label">{periodLabel}</small></div><div><span>Transactions</span><strong>{Number(summary.transaction_count || 0)}</strong></div><div><span>Needs review</span><strong className="amber">{Number(summary.needs_review_count || 0)}</strong></div><div><span>Posted</span><strong>{Number(summary.posted_count || 0)}</strong></div></section>
    <section className="panel table-panel">
      <div className="table-toolbar collection-toolbar"><div className="segmented">{['All','Posted','Review'].map(value => <button key={value} className={filter === value ? 'active' : ''} onClick={() => changeFilter(value)}>{value}</button>)}</div><div className="toolbar-right collection-toolbar-right"><label className="collection-branch-filter"><span>Branch</span><select value={branchId} onChange={changeBranch} disabled={branchesLoading}><option value="">All branches</option>{branches.map(branch => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label><label className="collection-date-filter"><span>Date from</span><input type="date" value={dateFrom} max={dateTo} onChange={changeDateFrom}/></label><label className="collection-date-filter"><span>Date to</span><input type="date" value={dateTo} min={dateFrom} onChange={changeDateTo}/></label>{(dateFrom !== today || dateTo !== today) && <button type="button" className="collection-today-button" onClick={showToday}>Today</button>}<label className="small-search collection-search"><Search size={16}/><input value={search} onChange={changeSearch} placeholder="Search customer, order, account…"/></label></div></div>
      {loading && !payload && <div className="account-state"><RefreshCw className="spin" size={22}/><h2>Loading collections…</h2></div>}
      {!loading && error && <div className="account-state error-state"><CircleHelp size={22}/><h2>Collections could not be loaded</h2><p>{error}</p></div>}
      {!error && payload && <>
        <div className="data-table collection-table"><div className="table-row table-head collection-table-row"><span>Collection ID</span><span>Customer name</span><span>Branch</span><span>Account / method</span><span>Date</span><span>Status</span><span>Amount</span></div>
          {records.map(item => {
            const line = item.receiving_lines?.[0];
            const account = line?.financial_account;
            const method = line?.payment_method;
            const extraAccounts = Math.max(0, Number(item.receiving_lines?.length || 0) - 1);
            const collectionCode = item.record_code || recordDisplayId('CO', item.id, item.payment_date, item.branch?.id);
            return <div className="table-row collection-table-row" key={item.id}><span><strong>{collectionCode}</strong></span><span><strong>{item.customer?.name || 'Customer payment'}</strong><small>{item.customer?.code || 'Customer'}</small></span><span>{item.branch?.name || '—'}</span><span><strong>{account?.name || '—'}{extraAccounts ? ` +${extraAccounts}` : ''}</strong><small>{[method?.name, account?.masked_account_number].filter(Boolean).join(' · ') || '—'}</small></span><span>{calendarDate(item.payment_date)}</span><span><StatusPill status={item.status === 'review' ? 'Review' : 'Posted'}/></span><span className="green"><strong>{money(item.amount, item.currency || 'PHP')}</strong></span></div>;
          })}
        </div>
        {records.length === 0 && <div className="account-state"><ArrowDownLeft size={22}/><h2>No collections found</h2><p>No customer collections matched {periodLabel}. Try another date range, status, or search term.</p></div>}
        {lastPage > 1 && <div className="transfer-pagination"><button className="secondary-button" disabled={currentPage <= 1 || loading} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button><span>Page {currentPage} of {lastPage}</span><button className="secondary-button" disabled={currentPage >= lastPage || loading} onClick={() => setPage(value => Math.min(lastPage, value + 1))}>Next</button></div>}
      </>}
    </section>
  </main>;
}

function PaymentsPage({ title = 'Payments', direction = null }) {
  const today = localIsoDate(new Date());
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState(today);
  const [dateTo, setDateTo] = useState(today);
  const [page, setPage] = useState(1);
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ page: String(page), per_page: '15', active: '1' });
      params.set('day_from', dateFrom);
      params.set('day_to', dateTo);
      if (direction) params.set('direction', direction === 'out' ? 'outflow' : 'inflow');
      if (filter !== 'All') params.set('status', filter.toLowerCase());
      if (search.trim()) params.set('search', search.trim());
      setLoading(true);
      setError('');
      accountingApi.paymentRecords(`?${params.toString()}`)
        .then(response => current && setPayload(response))
        .catch(requestError => current && setError(requestError.message || 'Payments could not be loaded.'))
        .finally(() => current && setLoading(false));
    }, search.trim() ? 250 : 0);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [direction, filter, search, dateFrom, dateTo, page]);
  const summary = payload?.summary || {};
  const records = Array.isArray(payload?.data) ? payload.data : [];
  const currentPage = Number(payload?.current_page || page);
  const lastPage = Number(payload?.last_page || 1);
  const changeFilter = value => {
    setFilter(value);
    setPage(1);
  };
  const changeSearch = event => {
    setSearch(event.target.value);
    setPage(1);
  };
  const changeDateFrom = event => {
    const value = event.target.value;
    setDateFrom(value);
    if (dateTo < value) setDateTo(value);
    setPage(1);
  };
  const changeDateTo = event => {
    const value = event.target.value;
    setDateTo(value);
    if (dateFrom > value) setDateFrom(value);
    setPage(1);
  };
  const showToday = () => {
    setDateFrom(today);
    setDateTo(today);
    setPage(1);
  };
  const isDaily = dateFrom === dateTo;
  const periodLabel = isDaily ? calendarDate(dateFrom) : `${calendarDate(dateFrom)} – ${calendarDate(dateTo)}`;
  const description = direction === 'in'
    ? 'Track incoming customer collections across every branch and financial account.'
    : direction === 'out'
      ? 'Track outgoing supplier, expense, and direct-account payments.'
      : 'Monitor money movement across every branch and financial account.';
  return <main className="content inner-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>{title === 'Payments' ? 'Daily payments' : title}</h1><p>{description}</p></div><button className="secondary-button"><Download size={17}/>Export</button></div>
    <section className="summary-strip"><div><span>{isDaily ? 'Daily payment events' : 'Payment events'}</span><strong>{peso.format(Number(summary.total_volume || 0))}</strong><small className="collection-period-label">{periodLabel}</small></div><div><span>Transactions</span><strong>{Number(summary.transaction_count || 0)}</strong></div><div><span>Needs review</span><strong className="amber">{Number(summary.needs_review_count || 0)}</strong></div><div><span>Posted</span><strong>{Number(summary.posted_count || 0)}</strong></div></section>
    <section className="summary-strip payment-breakdown"><div><span>Credit-card charges</span><strong>{peso.format(Number(summary.card_charge_volume || 0))}</strong><small>Supplier or direct purchases charged to cards</small></div><div><span>Card settlements</span><strong>{peso.format(Number(summary.card_settlement_volume || 0))}</strong><small>Bank payments clearing card statements</small></div><div><span>Cheques issued</span><strong>{peso.format(Number(summary.cheque_volume || 0))}</strong><small>Tracked separately until marked paid</small></div><div><span>Cash / bank payments</span><strong>{peso.format(Number(summary.cash_payment_volume || 0))}</strong><small>Other outgoing account payments</small></div></section>
    <section className="panel table-panel">
      <div className="table-toolbar collection-toolbar"><div className="segmented">{['All','Posted','Review'].map(x => <button key={x} className={filter === x ? 'active' : ''} onClick={() => changeFilter(x)}>{x}</button>)}</div><div className="toolbar-right collection-toolbar-right"><label className="collection-date-filter"><span>Date from</span><input type="date" value={dateFrom} max={dateTo} onChange={changeDateFrom}/></label><label className="collection-date-filter"><span>Date to</span><input type="date" value={dateTo} min={dateFrom} onChange={changeDateTo}/></label>{(dateFrom !== today || dateTo !== today) && <button type="button" className="collection-today-button" onClick={showToday}>Today</button>}<label className="small-search collection-search"><Search size={16}/><input value={search} onChange={changeSearch} placeholder="Search transaction, supplier, account…"/></label></div></div>
      {loading && !payload && <div className="account-state"><RefreshCw className="spin" size={22}/><h2>Loading payments…</h2></div>}
      {!loading && error && <div className="account-state error-state"><CircleHelp size={22}/><h2>Payments could not be loaded</h2><p>{error}</p></div>}
      {!error && payload && <>
      <div className="data-table"><div className="table-row table-head"><span>Transaction</span><span>Branch</span><span>Account</span><span>Date</span><span>Status</span><span>Amount</span></div>
        {records.map(item => {
          const line = item.lines?.[0];
          const extraAccounts = Math.max(0, Number(item.lines?.length || 0) - 1);
          const methodType = line?.payment_method?.type;
          const isCardSettlement = item.allocations?.some(allocation => allocation.obligation?.type === 'credit_card_statement') || String(item.memo || '').startsWith('Credit card payment for ');
          const isCardCharge = !isCardSettlement && methodType === 'credit_card';
          const isCheque = methodType === 'cheque';
          const paymentKind = isCardSettlement
            ? { label: 'Card settlement', className: 'card-settlement' }
            : isCardCharge
              ? { label: 'Credit-card charge', className: 'card-charge' }
              : isCheque
                ? { label: 'Cheque issued', className: 'cheque-issued' }
                : { label: 'Cash / bank payment', className: 'cash-payment' };
          const transactionTitle = isCardSettlement
            ? 'Credit-card statement payment'
            : isCardCharge && item.type === 'purchase_order'
              ? 'Supplier card payment'
              : isCardCharge
                ? 'Credit-card purchase'
                : isCheque && item.type === 'purchase_order'
                  ? 'Supplier cheque payment'
                  : item.type === 'purchase_order'
                    ? 'Supplier payment'
                    : item.type === 'expense'
                      ? 'Expense payment'
                      : 'Direct-account payment';
          const reference = item.purchase_order?.number || item.expense?.number || item.number;
          const status = item.status === 'draft' ? 'Review' : 'Posted';
          return <div className="table-row" key={item.id}><span><strong>{transactionTitle}</strong><small>{reference}</small><em className={`payment-kind ${paymentKind.className}`}>{paymentKind.label}</em></span><span>{item.branch?.name || '—'}</span><span><strong>{line?.financial_account?.name || '—'}{extraAccounts ? ` +${extraAccounts}` : ''}</strong><small>{[line?.payment_method?.name, line?.financial_account?.masked_account_number].filter(Boolean).join(' · ') || '—'}</small></span><span>{calendarDate(item.payment_date)}</span><span><StatusPill status={status}/></span><span><strong>{money(-Math.abs(Number(item.amount || 0)), item.currency || 'PHP')}</strong></span></div>;
        })}
      </div>
      {records.length === 0 && <div className="account-state"><ArrowUpRight size={22}/><h2>No payments found</h2><p>No payments matched {periodLabel}. Try another date range, status, or search term.</p></div>}
      {lastPage > 1 && <div className="transfer-pagination"><button className="secondary-button" disabled={currentPage <= 1 || loading} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button><span>Page {currentPage} of {lastPage}</span><button className="secondary-button" disabled={currentPage >= lastPage || loading} onClick={() => setPage(value => Math.min(lastPage, value + 1))}>Next</button></div>}
      </>}
    </section>
  </main>;
}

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

  const compatibleKinds = form.transfer_method === 'cash' ? ['cash'] : form.transfer_method === 'e_wallet' ? ['e_wallet'] : form.transfer_method === 'cheque' ? ['checking_account'] : ['bank_account', 'checking_account'];
  const sourceAccounts = accounts.filter(account => !account.isCredit && compatibleKinds.includes(account.kind) && account.usable_for_payments !== false);
  const availableSourceAccounts = sourceAccounts.filter(account => Number(account.availableBalance ?? 0) > 0);
  const unavailableSourceAccounts = sourceAccounts.filter(account => Number(account.availableBalance ?? 0) <= 0);
  const selectedSource = accounts.find(account => String(account.id) === String(form.source_financial_account_id));
  const destinationAccounts = accounts.filter(account => !account.isCredit && String(account.id) !== String(form.source_financial_account_id) && account.currency === form.currency && account.usable_for_receipts !== false);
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
          <label className="span-2">Send from<select className="transfer-source-select" value={form.source_financial_account_id} onChange={event => chooseSource(event.target.value)} required><option value="">Select a compatible source account</option>{availableSourceAccounts.length > 0 && <optgroup label={`Available accounts (${availableSourceAccounts.length})`}>{availableSourceAccounts.map(account => <FundingAccountOption key={account.id} account={account}/>)}</optgroup>}{unavailableSourceAccounts.length > 0 && <optgroup label={`Unavailable accounts (${unavailableSourceAccounts.length})`}>{unavailableSourceAccounts.map(account => <FundingAccountOption key={account.id} account={account} disabled/>)}</optgroup>}</select>{sourceAccounts.length === 0 && <small className="account-field-help">No active account is enabled for this transfer method.</small>}{sourceAccounts.length > 0 && availableSourceAccounts.length === 0 && <small className="transfer-source-availability-note">All compatible accounts are unavailable because they have no transferable balance.</small>}{availableSourceAccounts.length > 0 && unavailableSourceAccounts.length > 0 && <small className="transfer-source-availability-note">Unavailable accounts have zero or negative available balance.</small>}{issue('source_financial_account_id')}</label>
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
    payment_method_id: '',
    financial_account_id: '',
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
  const [refundMethods, setRefundMethods] = useState([]);
  const [refundAccounts, setRefundAccounts] = useState([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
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
    Promise.all([
      accountingApi.shopBranches(),
      accountingApi.paymentMethods('?active=1&creates_obligation=0'),
    ])
      .then(([branchRecords, methodResponse]) => {
        if (!current) return;
        setBranches(Array.isArray(branchRecords) ? branchRecords : branchRecords?.data || []);
        const methods = Array.isArray(methodResponse) ? methodResponse : methodResponse?.data || [];
        setRefundMethods(methods.filter(method => ['cash', 'e_wallet', 'bank_transfer'].includes(method.type)));
      })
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
  const selectedRefundMethod = refundMethods.find(method => String(method.id) === String(form.payment_method_id));
  const selectedRefundAccount = refundAccounts.find(account => String(account.id) === String(form.financial_account_id));
  const refundAmount = Number(selectedOrder?.refund_amount || 0);
  const availableRefundAccounts = refundAccounts.filter(account => availableFundingBalance(account) > 0 && Number(account.available_money_balance ?? account.current_balance ?? 0) >= refundAmount);
  const requiresExternalAccount = Boolean(selectedOrder && form.payout_method !== 'cash');
  const selectedDestinationInstitution = form.destination_institution === 'OTHER'
    ? form.destination_institution_other.trim()
    : form.destination_institution.trim();
  const payoutOptions = form.payout_method === 'e_wallet'
    ? ['GCash', 'Maya', 'ShopeePay', 'GrabPay']
    : ['BDO', 'BPI', 'Metrobank', 'UnionBank', 'Security Bank', 'RCBC', 'LandBank', 'Chinabank'];
  const transactionFee = form.has_fee ? Number(form.transaction_fee || 0) : 0;
  const canSubmit = Boolean(
    Number(form.branch_id) > 0
    && selectedOrder
    && form.recipient_name.trim()
    && selectedRefundMethod
    && selectedRefundAccount
    && availableFundingBalance(selectedRefundAccount) > 0
    && Number(selectedRefundAccount.available_money_balance ?? selectedRefundAccount.current_balance ?? 0) >= refundAmount
    && (!requiresExternalAccount || (selectedDestinationInstitution && form.destination_account_name.trim() && form.destination_account_identifier.trim()))
    && (!requiresExternalAccount || form.payout_reference.trim())
    && (!form.has_fee || transactionFee > 0)
  );

  useEffect(() => {
    if (!selectedOrder) return;
    setForm(current => ({
      ...current,
      recipient_name: selectedOrder.customer_name || '',
      payment_method_id: refundMethods.some(method => String(method.id) === String(selectedOrder.payment_method_id))
        ? String(selectedOrder.payment_method_id)
        : '',
      financial_account_id: '',
      payout_method: ['cash', 'e_wallet', 'bank_transfer'].includes(selectedOrder.payment_method_type) ? selectedOrder.payment_method_type : '',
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
  }, [selectedOrder?.transaction_id, refundMethods]);

  useEffect(() => {
    if (!selectedOrder || !form.payment_method_id) {
      setRefundAccounts([]);
      setAccountsLoading(false);
      return undefined;
    }

    let current = true;
    const params = new URLSearchParams({
      active: '1',
      payments: '1',
      branch_id: String(selectedOrder.branch_id),
      payment_method_id: String(form.payment_method_id),
    });
    setAccountsLoading(true);
    setRefundAccounts([]);
    loadEveryPage(page => accountingApi.financialAccounts(`?${params.toString()}&page=${page}`))
      .then(accounts => current && setRefundAccounts(accounts.filter(account => {
        const applications = Array.isArray(account.applications) ? account.applications : [];
        return applications.length === 0 || applications.some(application =>
          application.application === 'customer_refund' || application.type?.code === 'customer_refund'
        );
      })))
      .catch(loadError => current && setError(loadError.message || 'Refund funding accounts could not be loaded.'))
      .finally(() => current && setAccountsLoading(false));
    return () => { current = false; };
  }, [selectedOrder?.transaction_id, selectedOrder?.branch_id, form.payment_method_id]);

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
        financial_account_id: Number(form.financial_account_id),
        payment_method_id: Number(form.payment_method_id),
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
          <label>2. Customer order transaction<input type="search" inputMode="numeric" list="refundable-customer-orders" value={form.transaction_id} onChange={event => updateForm('transaction_id', event.target.value.replace(/\D/g, ''))} placeholder={!form.branch_id ? 'Choose a branch first' : ordersLoading ? 'Loading eligible orders…' : 'Search by transaction ID'} autoComplete="off" disabled={!form.branch_id || ordersLoading} required/><datalist id="refundable-customer-orders">{refundableOrders.map(order => <option key={order.transaction_id} value={order.transaction_id}>{order.customer_name || 'Customer'} · {calendarDate(order.date)} · {money(order.refund_amount, 'PHP')} · {order.payment_method_name || 'payment'}</option>)}</datalist>{issue('transaction_id')}{ordersError ? <small className="account-field-error">{ordersError}</small> : !fieldErrors.transaction_id && <small className="account-field-help">{!form.branch_id ? 'Choose a branch to load its eligible customer orders.' : ordersLoading ? 'Checking the selected branch for refundable transactions…' : refundableOrders.length ? `${refundableOrders.length} refundable transaction${refundableOrders.length === 1 ? '' : 's'} available. Select a listed order, payment method, and MDR account.` : 'No refundable transactions were found for this branch.'}</small>}</label>
        </div>
        {selectedOrder && <section className="refund-destination-card">
          <div className="refund-destination-head"><span><ShieldCheck size={18}/></span><div><h3>External refund destination</h3><p>Record who receives the money and choose the MDR account that will fund the refund.</p></div></div>
          <div className="refund-destination-grid">
            <label className="span-2">Refund recipient<input value={form.recipient_name} placeholder="Customer from the selected order" readOnly disabled/><small>Automatically taken from the selected customer order.</small>{issue('recipient_name')}</label>
            <label className="refund-payout-method span-2">Refund payment method<select value={form.payment_method_id} onChange={event => { const paymentMethodId = event.target.value; const method = refundMethods.find(item => String(item.id) === paymentMethodId); setForm(current => ({ ...current, payment_method_id: paymentMethodId, financial_account_id: '', payout_method: method?.type || '', destination_institution: '', destination_institution_other: '', destination_account_identifier: '', payout_reference: '', has_fee: false, transaction_fee: '' })); setError(''); }} required><option value="">Select method</option>{refundMethods.map(method => <option value={method.id} key={method.id}>{method.name}</option>)}</select>{issue('payment_method_id')}<small>Choose how the customer will actually receive the refund.</small></label>
            <label className="span-2">Paid from MDR account<select value={form.financial_account_id} onChange={event => updateForm('financial_account_id', event.target.value)} disabled={!form.payment_method_id || accountsLoading} required><option value="">{!form.payment_method_id ? 'Choose refund payment method first' : accountsLoading ? 'Loading compatible accounts…' : 'Select financial account'}</option>{refundAccounts.map(account => { const available = Number(account.available_money_balance ?? account.current_balance ?? 0); return <FundingAccountOption key={account.id} account={account} disabled={available < refundAmount} unavailableLabel="Insufficient funds"/>; })}</select>{issue('financial_account_id')}{form.payment_method_id && !accountsLoading && refundAccounts.length === 0 && <small className="account-field-error">No compatible customer-refund accounts are available for this method and branch.</small>}{refundAccounts.length > 0 && availableRefundAccounts.length === 0 && <small className="account-field-error">No compatible account has enough balance for this refund.</small>}<small>Uses the same account selection rules as supplier payments.</small></label>
            {requiresExternalAccount ? <>
              <label>{form.payout_method === 'e_wallet' ? 'E-wallet provider' : 'Bank name'}<select value={form.destination_institution} onChange={event => updateForm('destination_institution', event.target.value)} required><option value="">Select {form.payout_method === 'e_wallet' ? 'provider' : 'bank'}</option>{payoutOptions.map(option => <option value={option} key={option}>{option}</option>)}<option value="OTHER">Other</option></select>{issue('destination_institution')}</label>
              {form.destination_institution === 'OTHER' && <label>{form.payout_method === 'e_wallet' ? 'Other e-wallet provider' : 'Other bank name'}<input value={form.destination_institution_other} onChange={event => updateForm('destination_institution_other', event.target.value)} placeholder="Enter institution name" required/></label>}
              <label>Account name<input value={form.destination_account_name} onChange={event => updateForm('destination_account_name', event.target.value)} placeholder="Name registered on the account" required/>{issue('destination_account_name')}</label>
              <label>Account number or mobile number<input value={form.destination_account_identifier} onChange={event => updateForm('destination_account_identifier', event.target.value)} placeholder="Customer external account number" autoComplete="off" required/>{issue('destination_account_identifier')}<small>Encrypted after saving; only the last four digits are displayed.</small></label>
            </> : form.payout_method === 'cash' ? <p className="refund-cash-note span-2">Cash refund: confirm the recipient name. No external wallet or bank account is required.</p> : null}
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
        <dl className="transfer-preview-list"><div><dt>Branch</dt><dd>{selectedBranch?.name || 'Not selected'}</dd></div><div><dt>Transaction ID</dt><dd>{validTransactionId ? `#${transactionId}` : 'Not entered'}</dd></div>{selectedOrder && <><div><dt>Refund to</dt><dd>{form.recipient_name || selectedOrder.customer_name || 'Not entered'}</dd></div><div><dt>Refund method</dt><dd>{selectedRefundMethod?.name || 'Not selected'}</dd></div><div><dt>Paid from</dt><dd>{selectedRefundAccount ? financialAccountOptionLabel(selectedRefundAccount) : 'Not selected'}</dd></div>{requiresExternalAccount && <><div><dt>External destination</dt><dd>{selectedDestinationInstitution || 'Not entered'}{form.destination_account_identifier ? ` · •••• ${form.destination_account_identifier.slice(-4)}` : ''}</dd></div><div><dt>Account name</dt><dd>{form.destination_account_name || 'Not entered'}</dd></div></>}<div><dt>Payout reference</dt><dd>{form.payout_reference || (requiresExternalAccount ? 'Not entered' : 'Optional')}</dd></div><div><dt>Customer refund</dt><dd>{money(selectedOrder.refund_amount, 'PHP')}</dd></div><div><dt>Transaction fee</dt><dd>{money(transactionFee, 'PHP')}</dd></div><div><dt>Total money released</dt><dd>{money(Number(selectedOrder.refund_amount || 0) + transactionFee, 'PHP')}</dd></div><div><dt>Order date</dt><dd>{calendarDate(selectedOrder.date)}</dd></div><div><dt>Total paid</dt><dd>{money(selectedOrder.total_account, 'PHP')}</dd></div><div><dt>Current order total</dt><dd>{money(selectedOrder.total_amount, 'PHP')}</dd></div></>}<div><dt>Eligibility</dt><dd>{selectedOrder ? 'Refundable order selected' : 'Pending'}</dd></div><div><dt>Posting</dt><dd>{selectedOrder && selectedRefundAccount ? 'Post now' : 'Waiting for selection'}</dd></div></dl>
        <p className="transfer-disbursement-note"><ShieldCheck size={15}/>The selected MDR account funds the refund. The customer wallet, bank, or cash recipient remains an external destination.</p>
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
        return <div className="refund-history-row" key={refund.id}><span><strong>{recordDisplayId('RFD', refund.id, refund.refund_date || refund.created_at, refund.branch_id || refund.branch?.id)}</strong><small>{refund.recipient_name || originalPayment?.customer?.name || originalPayment?.counterparty?.name || 'Customer recipient'}</small><small>{externalDestination || refund.reason || 'Cash recipient'}</small></span><span><strong>{originalPayment?.record_code || (originalPayment?.id ? recordDisplayId('PAY', originalPayment.id, originalPayment.payment_date || originalPayment.created_at, originalPayment.branch_id || originalPayment.branch?.id) : `PAY-${refund.original_payment_id || 'NA'}-NODATE`)}</strong><small>{originalPayment?.customer?.name || originalPayment?.counterparty?.name || 'Customer payment'}</small></span><span>{humanize(refund.payout_method || method?.type || '—')}<small>{Number(refund.transaction_fee || 0) > 0 ? `${money(refund.transaction_fee, refund.currency || 'PHP')} fee` : 'No fee'}</small></span><span><strong>{account?.name || '—'}</strong><small>{account?.account_number_masked || account?.masked_account_number || ''}</small></span><span>{calendarDate(refund.refund_date || refund.created_at)}</span><span><em className={`history-status ${status}`}>{status === 'voided' ? 'Void' : humanize(status)}</em></span><span><strong>{money(refund.amount, refund.currency || 'PHP')}</strong><small>{Number(refund.transaction_fee || 0) > 0 ? `${money(Number(refund.amount || 0) + Number(refund.transaction_fee || 0), refund.currency || 'PHP')} released` : ''}</small></span><span className="refund-history-actions">{status === 'draft' && <button type="button" onClick={() => openAction('post', refund)}>Post</button>}{status === 'posted' && <button type="button" className="void-link global-void-button" onClick={() => openAction('void', refund)}><RotateCcw size={13}/>Void</button>}{!['draft', 'posted'].includes(status) && <small>—</small>}</span></div>;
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
        return <div className={`transfer-history-row ${status === 'voided' ? 'voided-transfer-row' : ''}`} key={transfer.id}><span><strong>{recordDisplayId('TRF', transfer.id, transfer.transfer_date || transfer.created_at, [transfer.source_account?.owner_branch_id || transfer.source_account?.owner_branch?.id, transfer.destination_account?.owner_branch_id || transfer.destination_account?.owner_branch?.id])}</strong><small>{external ? 'External transfer' : 'Internal transfer'}</small></span><span>{humanize(transfer.transfer_method || 'online')}</span><span>{transfer.source_account?.name || '—'}</span><span><strong>{external ? transfer.recipient_name : transfer.destination_account?.name || '—'}</strong>{external && <small>{transfer.external_institution_name || transfer.masked_external_account_number || 'External recipient'}</small>}</span><span>{calendarDate(transfer.transfer_date)}</span><span><em className={`history-status ${status}`}>{status === 'voided' ? 'Voided' : humanize(status)}</em></span><span><strong>{money(transfer.amount, transfer.currency || 'PHP')}</strong></span><span><small>{status === 'voided' ? `Reason: ${transfer.void_reason || 'Not provided'}` : transfer.memo || '—'}</small>{status === 'voided' && transfer.voided_at && <small>Reversed {calendarDate(transfer.voided_at)}</small>}</span><span className="transfer-history-actions">{status === 'posted' ? <button type="button" className="void-link global-void-button" onClick={() => openVoidTransfer(transfer)}><RotateCcw size={13}/>Void</button> : <small>—</small>}</span></div>;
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

function normalizeAccount(account) {
  const rawType = account.kind || account.type || account.account_type || account.category || 'Account';
  const normalizedKind = String(account.kind || account.account_type || rawType).trim().toLowerCase().replace(/[\s-]+/g, '_');
  const type = String(rawType).replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
  const name = account.name || account.account_name || account.display_name || `Account ${account.id}`;
  const accountNumber = account.account_number_masked
    || account.masked_account_number
    || account.masked_number
    || account.card_number_masked
    || account.account_number
    || account.card_number
    || account.number
    || 'Not provided';
  const isCredit = String(rawType).toLowerCase().includes('credit');
  const currentBalance = Number(account.current_balance ?? account.outstanding_balance ?? account.balance ?? 0);
  const availableBalance = Number(account.available_balance ?? account.available_credit ?? (isCredit && account.credit_limit != null ? Number(account.credit_limit) - currentBalance : currentBalance));
  return {
    ...account,
    id: account.id,
    name,
    kind: normalizedKind,
    holderName: getAccountHolderName(account),
    accountNumber,
    type,
    isCredit,
    balance: currentBalance,
    currentBalance,
    availableBalance,
    availableMoneyBalance: Number(account.available_money_balance ?? (normalizedKind === 'checking_account' && currentBalance < 0 ? 0 : currentBalance)),
    creditLimit: account.credit_limit == null ? null : Number(account.credit_limit),
    outstandingBalance: Number(account.outstanding_balance ?? currentBalance),
    availableCredit: isCredit ? availableBalance : null,
    balanceUpdatedAt: account.balance_updated_at || null,
    mask: account.masked_number || account.account_number_masked || account.mask || account.reference || 'Account details',
    initials: (account.initials || name.split(/\s+/).map(part => part[0]).join('').slice(0, 2)).toUpperCase(),
    color: account.color || (isCredit ? '#872f42' : '#214c41'),
  };
}

function humanize(value = '') {
  return String(value).replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}

function balanceUpdatedLabel(value) {
  if (!value) return 'Update time unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Update time unavailable';
  return `Updated ${date.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })}`;
}

async function loadActiveChartAccounts() {
  const accounts = [];
  let page = 1;
  let lastPage = 1;
  do {
    const response = await accountingApi.chartAccounts(`?page=${page}`);
    const records = Array.isArray(response) ? response : response?.data || [];
    accounts.push(...records);
    lastPage = Array.isArray(response) ? 1 : Number(response?.last_page || 1);
    page += 1;
  } while (page <= lastPage);
  const parentIds = new Set(accounts.map(account => account.parent_id).filter(Boolean).map(String));
  return accounts.filter(account => account.is_active !== false && !parentIds.has(String(account.id)));
}

async function loadEveryPage(requestPage) {
  const records = [];
  let page = 1;
  let hasMore = true;
  while (hasMore) {
    const response = await requestPage(page);
    const pageRecords = Array.isArray(response) ? response : response?.data || [];
    records.push(...pageRecords);
    if (Array.isArray(response)) {
      hasMore = false;
      continue;
    }
    const currentPage = Number(response?.current_page || page);
    const lastPage = Number(response?.last_page);
    const perPage = Number(response?.per_page);
    const total = Number(response?.total);
    if (Number.isFinite(lastPage) && lastPage > 0) hasMore = currentPage < lastPage;
    else if (Object.prototype.hasOwnProperty.call(response || {}, 'next_page_url')) hasMore = Boolean(response.next_page_url);
    else if (Number.isFinite(total) && Number.isFinite(perPage) && perPage > 0) hasMore = currentPage * perPage < total;
    else hasMore = false;
    page = currentPage + 1;
  }
  return records;
}

const apiRecords = response => Array.isArray(response) ? response : response?.data || [];

async function loadFinancialInstitutions(params = '') {
  const response = await accountingApi.financialInstitutions(params);
  return apiRecords(response);
}

function adjustmentLedgerAccounts(accounts) {
  const findNamed = pattern => accounts.find(account => pattern.test(account.name || ''));
  const ownerEquity = findNamed(/\b(owner(?:'s)? equity|capital)\b/i);
  const generalExpense = findNamed(/\bgeneral expense\b/i);
  const existingBalance = findNamed(/\b(opening balance|beginning balance|prior period|historical balance|balance forward|brought forward)\b/i) || ownerEquity;
  const feeAccount = findNamed(/\b(fee|fees|charge|charges)\b/i) || generalExpense;
  const interestAccount = findNamed(/\b(interest|finance charge|finance charges|finance cost|finance costs)\b/i) || generalExpense;

  return [
    existingBalance && { ...existingBalance, choiceKey: `${existingBalance.id}:existing`, purpose: 'Existing dues', choiceLabel: `Existing dues — ${existingBalance.name}` },
    feeAccount && { ...feeAccount, choiceKey: `${feeAccount.id}:fees`, purpose: 'Fees and charges', choiceLabel: `Fees and charges — ${feeAccount.name}` },
    interestAccount && { ...interestAccount, choiceKey: `${interestAccount.id}:interest`, purpose: 'Interest', choiceLabel: `Interest — ${interestAccount.name}` },
  ].filter(Boolean);
}

function transactionParty(item) {
  const details = item.transaction || {};
  if (details.counterparty?.name) return details.counterparty.name;
  if (details.source_account || details.destination_account) {
    return [details.source_account?.name, details.destination_account?.name].filter(Boolean).join(' → ');
  }
  return details.destination_account?.name || details.adjustment_account?.name || '—';
}

function transactionMethod(item) {
  const details = item.transaction || {};
  return details.payment_method?.name || details.reference || item.branch?.name || 'Journal entry';
}

function paymentLineConfirmation(item) {
  const details = item.transaction || {};
  const line = details.payment_line || details.paymentLine;
  const canUpdate = Boolean(line?.id) && details.payment?.status === 'posted';
  if (!details.payment && !line) return { state: 'na', label: '—' };
  if (!line) return { state: 'unknown', label: 'Unavailable' };
  const confirmedAt = line.confirmed_at || null;
  const confirmed = line.confirmed ?? line.is_confirmed ?? Boolean(confirmedAt);
  if (!confirmed && !canUpdate) return { state: 'na', label: '—', lineId: line.id, canUpdate: false };
  if (!confirmed) return { state: 'pending', label: 'Not confirmed', lineId: line.id, canUpdate: true, confirmed: false };
  const confirmedBy = line.confirmed_by?.name || line.confirmed_by_name || null;
  return { state: 'confirmed', label: 'Confirmed', confirmedAt, confirmedBy, lineId: line.id, canUpdate, confirmed: true };
}

const emptyTransactionFilters = { transaction_type_id: '', branch_id: '', date_from: '', date_to: '', direction: '', confirmed: '', debit: '', credit: '', status: '', event: '', sort: 'latest' };

const financialAccountKinds = [
  ['cash', 'Cash'],
  ['bank_account', 'Bank account'],
  ['checking_account', 'Checking account'],
  ['e_wallet', 'E-wallet'],
  ['credit_card', 'Credit card'],
];

function defaultFinancialAccountName(kind) {
  return {
    cash: 'Cash Account',
    bank_account: 'Bank Account',
    checking_account: 'Checking Account',
    credit_card: 'Credit Card',
    e_wallet: 'E-Wallet',
  }[kind] || 'Financial Account';
}

function isGeneratedFinancialAccountName(name, kind) {
  return String(name || '').trim().toLowerCase() === defaultFinancialAccountName(kind).toLowerCase();
}

function financialApplicationUsage(application = {}) {
  const key = `${application.code || ''} ${application.name || ''}`.toLowerCase().replaceAll(/[^a-z0-9]+/g, ' ');
  if (key.includes('balance adjustment')) return 'adjustment';
  if (key.includes('interbranch') || key.includes('account transfer')) return 'both';
  if (key.includes('customer receipt') || key.includes('end of day settlement')) return 'receipt';
  if (key.includes('purchase order') || key.includes('expense payment') || key.includes('obligation payment') || key.includes('direct payment')) return 'payment';
  return 'either';
}

function canUseFinancialApplication(application, form) {
  if (!form.kind) return false;
  const usage = financialApplicationUsage(application);
  if (form.kind === 'credit_card') {
    if (usage === 'adjustment') return true;
    if (usage === 'payment') return form.usable_for_payments;
    return false;
  }
  if (usage === 'receipt') return form.usable_for_receipts;
  if (usage === 'payment') return form.usable_for_payments;
  if (usage === 'both') return form.usable_for_receipts && form.usable_for_payments;
  return form.usable_for_receipts || form.usable_for_payments;
}

function financialAccountForm(account, applicationTypes = []) {
  const kind = account.kind || '';
  const accountHolderId = account.account_holder == null ? '' : String(account.account_holder);
  const storedName = String(account.name || '').trim();
  const applicationValues = (account.application_ids || account.applications || []).map(item => {
    if (typeof item === 'number' || (typeof item === 'string' && /^\d+$/.test(item))) return String(item);
    if (item?.application_id != null) return String(item.application_id);
    const code = typeof item === 'string' ? item : item?.application || item?.type?.code;
    const type = applicationTypes.find(applicationType => applicationType.code === code);
    return type ? String(type.id) : null;
  }).filter(Boolean);
  const accessibleBranches = account.accessible_branches || account.accessibleBranches || [];
  const branchIds = Array.isArray(account.branch_ids) ? account.branch_ids : accessibleBranches.map(branch => branch.id);
  const form = {
    name: accountHolderId && isGeneratedFinancialAccountName(storedName, kind) ? '' : storedName,
    account_number: '',
    account_holder: accountHolderId,
    description: account.description || '',
    kind,
    financial_institution_id: account.financial_institution_id == null ? '' : String(account.financial_institution_id),
    chart_account_id: account.chart_account_id == null ? '' : String(account.chart_account_id),
    currency: account.currency || 'PHP',
    credit_limit: account.credit_limit == null ? '' : String(account.credit_limit),
    statement_day: account.statement_day == null ? '' : String(account.statement_day),
    due_day: account.due_day == null ? '' : String(account.due_day),
    usable_for_receipts: kind === 'credit_card' ? false : account.usable_for_receipts !== false,
    usable_for_payments: kind === 'credit_card' ? true : account.usable_for_payments !== false,
    is_active: account.is_active !== false,
    applications: applicationValues,
    branch_ids: branchIds.map(String),
  };
  return {
    ...form,
    applications: form.applications.filter(value => {
      const application = applicationTypes.find(type => String(type.id) === value);
      return application && canUseFinancialApplication(application, form);
    }),
  };
}

function transactionQuery(filters, page = null) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && !(key === 'sort' && value === 'latest')) params.set(key, value);
  });
  if (page) params.set('page', page);
  const query = params.toString();
  return query ? `?${query}` : '';
}

function matchPaymentMethodKinds(type) {
  return {
    cash: ['cash'],
    bank_transfer: ['bank_account', 'checking_account'],
    cheque: ['checking_account'],
    credit_card: ['credit_card'],
    e_wallet: ['e_wallet'],
  }[type] || [];
}

function AccountsPage({ enabled = true }) {
  const [accounts, setAccounts] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [userAccounts, setUserAccounts] = useState([]);
  const [accountFilter, setAccountFilter] = useState('');
  const [userAccountFilter, setUserAccountFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [authVersion, setAuthVersion] = useState(0);

  useEffect(() => {
    let current = true;
    accountingApi.paymentMethods()
      .then(response => {
        if (!current) return;
        const records = Array.isArray(response) ? response : response?.data || [];
        const preferredOrder = ['cash', 'online_transfer', 'e_wallet', 'cheque', 'credit_card', 'interbranch_settlement'];
        const methodKey = method => String(method.code || method.slug || method.name || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
        setPaymentMethods(records
          .filter(method => method.is_active !== false)
          .sort((left, right) => {
            const leftRank = preferredOrder.indexOf(methodKey(left));
            const rightRank = preferredOrder.indexOf(methodKey(right));
            if (leftRank !== rightRank) return (leftRank < 0 ? preferredOrder.length : leftRank) - (rightRank < 0 ? preferredOrder.length : rightRank);
            return String(left.name || '').localeCompare(String(right.name || ''), 'en', { sensitivity: 'base' });
          }));
      })
      .catch(() => {
        if (!current) return;
        setPaymentMethods([]);
      });
    loadEveryPage(page => accountingApi.userAccounts(`?active=1&per_page=100&page=${page}`))
      .then(records => {
        if (!current) return;
        setUserAccounts(records.sort((left, right) => String(left.name || left.display_name || '').localeCompare(String(right.name || right.display_name || ''), 'en', { sensitivity: 'base' })));
      })
      .catch(() => {
        if (!current) return;
        setUserAccounts([]);
      });
    return () => { current = false; };
  }, [authVersion]);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    const request = loadEveryPage(page => {
      const params = new URLSearchParams({ page: String(page), active: enabled ? '1' : '0' });
      if (accountFilter) params.set('payment_method_id', accountFilter);
      return accountingApi.financialAccounts(`?${params.toString()}`);
    });
    request
      .then(records => {
        if (!current) return;
        const validRecords = records.filter(Boolean);
        const filteredRecords = userAccountFilter
          ? validRecords.filter(record => String(record.user_account?.id || record.userAccount?.id || record.account_holder || record.user_account_id || '') === userAccountFilter)
          : validRecords;
        setAccounts(filteredRecords.map(normalizeAccount));
      })
      .catch(requestError => current && setError(requestError))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [authVersion, accountFilter, userAccountFilter, enabled]);

  const savingsTotal = accounts.filter(account => !account.isCredit).reduce((sum, account) => sum + account.availableMoneyBalance, 0);
  const creditLimitTotal = accounts.filter(account => account.isCredit).reduce((sum, account) => sum + (account.creditLimit || 0), 0);
  const accountSortBalance = account => {
    const balance = Number(account.currentBalance);
    return Number.isFinite(balance) ? balance : Number.NEGATIVE_INFINITY;
  };
  const sortedAccounts = [...accounts].sort((left, right) => accountSortBalance(right) - accountSortBalance(left)
    || String(left.name || '').localeCompare(String(right.name || ''), 'en', { sensitivity: 'base' }));

  return <main className="content inner-page">
    <div className="title-row"><div><p className="eyebrow">MONEY</p><h1>{enabled ? 'Enabled financial accounts' : 'Disabled financial accounts'}</h1></div><AppLink href={pagePath('accounts', null, { view: 'new' })} className="secondary-button"><Plus size={17}/>Add account</AppLink></div>
    <section className="account-filter" aria-label="Financial account filters">
      <div className="account-filter-control"><label htmlFor="payment-method-filter"><SlidersHorizontal size={16}/><span>Payment method</span></label><div className="filter-select-wrap"><select id="payment-method-filter" value={accountFilter} onChange={event => setAccountFilter(event.target.value)}><option value="">All payment methods</option>{paymentMethods.map(method => <option key={method.id} value={method.id}>{method.name}</option>)}</select><ChevronDown size={15}/></div></div>
      <div className="account-filter-control"><label htmlFor="user-account-filter"><UserRound size={16}/><span>User account</span></label><div className="filter-select-wrap"><select id="user-account-filter" value={userAccountFilter} onChange={event => setUserAccountFilter(event.target.value)}><option value="">All user accounts</option>{userAccounts.map(account => <option key={account.id} value={account.id}>{account.name || account.display_name || `User account ${account.id}`}</option>)}</select><ChevronDown size={15}/></div></div>
    </section>
    {!loading && !error && accounts.length > 0 && <section className="account-summary">
      <div><span>Current savings</span><strong>{peso.format(savingsTotal)}</strong><small>Across {accounts.filter(account => !account.isCredit).length} cash accounts</small></div>
      <div><span>Total credit limit</span><strong>{peso.format(creditLimitTotal)}</strong><small>Across {accounts.filter(account => account.isCredit).length} credit accounts</small></div>
    </section>}
    {loading && <section className="panel account-state"><RefreshCw className="spin" size={22}/><h2>Loading financial accounts…</h2><p>Fetching your latest posted balances.</p></section>}
    {!loading && error && <section className="panel account-state error-state"><CircleHelp size={24}/><h2>Financial accounts could not be loaded</h2><p>{error.status === 401 ? 'Your accounting API session is not authorized. Please ask an administrator to check the shared authentication setup.' : error.message || 'Could not load financial accounts.'}</p><button className="secondary-button" onClick={() => setAuthVersion(version => version + 1)}><RefreshCw size={16}/>Try again</button></section>}
    {!loading && !error && accounts.length === 0 && <section className="panel account-state"><Landmark size={24}/><h2>{accountFilter || userAccountFilter ? 'No matching financial accounts' : enabled ? 'No enabled accounts' : 'No disabled accounts'}</h2>{(accountFilter || userAccountFilter) && <p>Try a different payment method or user account.</p>}</section>}
    {!loading && !error && accounts.length > 0 && <section className="financial-account-list panel" aria-label="Financial accounts list">
      <div className="financial-account-list-head" aria-hidden="true"><span>Account</span><span>Account holder</span><span>Account number</span><span>Balance ↓</span><span>Last updated</span><span/></div>
      {sortedAccounts.map(a => {
        const identity = financialAccountListIdentity(a);
        return <AppLink href={pagePath('accounts', a.id)} key={a.id} className="financial-account-list-row" data-account-kind={a.kind}>
          <span className="financial-account-identity">
            <span className="account-logo large">{a.initials}</span>
            <span>{identity.typeLabel && <small>{identity.typeLabel}</small>}<strong title={identity.title}>{identity.title}</strong></span>
          </span>
          <span className="financial-account-list-holder"><small>Account holder</small><strong>{a.holderName}</strong></span>
          <span className="financial-account-list-number"><small>Account number</small><strong>{a.accountNumber}</strong></span>
          <span className="financial-account-list-balance"><small>{a.isCredit ? 'Outstanding balance' : 'Current balance'}</small><strong className={!a.isCredit && a.balance < 0 ? 'red' : ''}>{peso.format(a.currentBalance)}</strong>{a.isCredit && <em>Available {peso.format(a.availableBalance)}</em>}</span>
          <span className="financial-account-list-updated"><small>Last updated</small><strong>{balanceUpdatedLabel(a.balanceUpdatedAt).replace(/^Updated\s+/i, '')}</strong></span>
          <ChevronRight className="financial-account-list-arrow" size={18}/>
        </AppLink>;
      })}
    </section>}
  </main>;
}

function AccountTransactionsPage({ accountId, onBack, onAdjust, onEdit }) {
  const [account, setAccount] = useState(null);
  const [branches, setBranches] = useState([]);
  const [transactionTypes, setTransactionTypes] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [transactionMeta, setTransactionMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirmationError, setConfirmationError] = useState('');
  const [updatingConfirmationId, setUpdatingConfirmationId] = useState(null);
  const [confirmationDialog, setConfirmationDialog] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState(emptyTransactionFilters);
  const [appliedFilters, setAppliedFilters] = useState(emptyTransactionFilters);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    Promise.all([
      accountingApi.financialAccount(accountId),
      accountingApi.branches('?active=1').catch(() => ({ data: [] })),
      accountingApi.transactionTypes().catch(() => []),
    ])
      .then(([accountResponse, branchResponse, transactionTypeResponse]) => {
        if (!current) return;
        setAccount(normalizeAccount(accountResponse?.data || accountResponse));
        setBranches(Array.isArray(branchResponse) ? branchResponse : branchResponse?.data || []);
        const typeRecords = Array.isArray(transactionTypeResponse) ? transactionTypeResponse : transactionTypeResponse?.data || [];
        setTransactionTypes([...typeRecords].sort((left, right) => String(left.name || left.code || '').localeCompare(String(right.name || right.code || ''), 'en', { sensitivity: 'base' })));
      })
      .catch(requestError => current && setError(requestError))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [accountId]);

  useEffect(() => {
    let current = true;
    setTransactionsLoading(true);
    setTransactions([]);
    setTransactionMeta(null);
    setError(null);
    accountingApi.accountTransactions(accountId, transactionQuery(appliedFilters))
      .then(response => {
        if (!current) return;
        setTransactions(Array.isArray(response) ? response : response?.data || []);
        setTransactionMeta(Array.isArray(response) ? null : response);
      })
      .catch(requestError => current && setError(requestError))
      .finally(() => current && setTransactionsLoading(false));
    return () => { current = false; };
  }, [accountId, appliedFilters]);

  const loadMore = async () => {
    if (!transactionMeta?.next_page_url) return;
    setLoadingMore(true);
    try {
      const page = Number(transactionMeta.current_page || 1) + 1;
      const response = await accountingApi.accountTransactions(accountId, transactionQuery(appliedFilters, page));
      setTransactions(current => [...current, ...(response?.data || [])]);
      setTransactionMeta(response);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoadingMore(false);
    }
  };

  const updateFilter = event => setDraftFilters(filters => ({ ...filters, [event.target.name]: event.target.value }));
  const applyFilters = event => {
    event.preventDefault();
    setAppliedFilters({ ...draftFilters });
  };
  const clearFilters = () => {
    setDraftFilters(emptyTransactionFilters);
    setAppliedFilters(emptyTransactionFilters);
  };
  const activeFilterCount = Object.entries(appliedFilters).filter(([key, value]) => value !== '' && !(key === 'sort' && value === 'latest')).length;
  const totalDebit = Number(transactionMeta?.summary?.total_debit ?? transactions.reduce((sum, item) => sum + Number(item.debit || 0), 0));
  const totalCredit = Number(transactionMeta?.summary?.total_credit ?? transactions.reduce((sum, item) => sum + Number(item.credit || 0), 0));
  const managingBranch = account?.branch || account?.owner_branch || account?.ownerBranch;
  const managingBranchLabel = managingBranch
    ? `${managingBranch.name || 'Unnamed branch'}${managingBranch.code ? ` (${managingBranch.code})` : ''}`
    : 'Not assigned';

  const updateConfirmation = async event => {
    event.preventDefault();
    const confirmation = confirmationDialog;
    if (!confirmation?.canUpdate || !confirmation.lineId) return;
    setUpdatingConfirmationId(confirmation.lineId);
    setConfirmationError('');
    try {
      const updatedLine = await accountingApi.updatePaymentLineConfirmation(confirmation.lineId, confirmation.nextConfirmed);
      setTransactions(current => current.map(item => {
        const line = item.transaction?.payment_line || item.transaction?.paymentLine;
        if (String(line?.id) !== String(confirmation.lineId)) return item;
        return {
          ...item,
          transaction: {
            ...item.transaction,
            payment_line: {
              ...line,
              confirmed: Boolean(updatedLine.confirmed_at),
              confirmed_at: updatedLine.confirmed_at,
              confirmed_by: updatedLine.confirmed_by || null,
            },
          },
        };
      }));
      setConfirmationDialog(null);
    } catch (requestError) {
      setConfirmationError(requestError.message || 'Confirmation could not be updated.');
    } finally {
      setUpdatingConfirmationId(null);
    }
  };

  if (loading) return <main className="content inner-page"><section className="panel account-state"><RefreshCw className="spin" size={22}/><h2>Loading account transactions…</h2><p>Fetching the account and its complete journal history.</p></section></main>;
  if (error && !account) return <main className="content inner-page"><AppLink href={pagePath('accounts')} className="back-button"><ArrowLeft size={16}/>Financial accounts</AppLink><section className="panel account-state error-state"><CircleHelp size={24}/><h2>Account history could not be loaded</h2><p>{error.message || 'Please try again.'}</p></section></main>;

  return <main className="content inner-page account-transactions-page">
    <AppLink href={pagePath('accounts', null, { view: account.is_active === false ? 'disabled' : undefined })} className="back-button"><ArrowLeft size={16}/>Financial accounts</AppLink>
    <div className="title-row account-history-title"><div><p className="eyebrow">ACCOUNT PASSBOOK</p><h1>{account.name}</h1><p>{account.type}</p><p className="account-history-holder">Account holder name: <strong>{account.holderName}</strong></p><p className="account-history-number">Account number: <strong>{account.accountNumber}</strong></p><p className="account-history-branch">Managing branch: <strong>{managingBranchLabel}</strong></p></div><div className="account-history-actions"><AppLink href={pagePath('accounts', accountId, { view: 'edit' })} className="secondary-button"><Pencil size={15}/>Edit details</AppLink><AppLink href={pagePath('accounts', accountId, { view: 'adjustments' })} className="secondary-button"><SlidersHorizontal size={15}/>{account.isCredit ? 'Adjust amount due' : 'Adjust balance'}</AppLink><span className="account-logo history-logo" style={{background:account.color}}>{account.initials}</span></div></div>
    <section className="account-history-summary">
      <div><span>{account.isCredit ? 'Outstanding balance' : 'Current balance'}</span><strong className={!account.isCredit && account.currentBalance < 0 ? 'red' : ''}>{peso.format(account.currentBalance)}</strong></div>
      <div><span>{account.isCredit ? 'Available credit' : 'Available balance'}</span><strong>{peso.format(account.availableBalance)}</strong></div>
      <div><span>Total transactions</span><strong>{transactionMeta?.total ?? transactions.length}</strong></div>
      <div className="debit-total"><span>Total debit</span><strong>{peso.format(totalDebit)}</strong></div>
      <div className="credit-total"><span>Total credit</span><strong>{peso.format(totalCredit)}</strong></div>
      <div><span>Account status</span><strong>Active</strong></div>
      {account.isCredit && <div><span>Credit limit</span><strong>{peso.format(account.creditLimit ?? 0)}</strong></div>}
      <div><span>Balance snapshot</span><strong className="snapshot-time">{balanceUpdatedLabel(account.balanceUpdatedAt)}</strong></div>
    </section>
    <section className="panel transaction-history">
      <div className="panel-head"><div><h2>All transactions</h2><p>Every debit and credit from payments, orders, expenses, transfers, refunds, settlements, and adjustments</p></div><div className="history-head-actions"><span className="transaction-count">{transactionMeta?.total ?? transactions.length} records</span><button className={`filter-toggle ${filtersOpen ? 'active' : ''}`} onClick={() => setFiltersOpen(open => !open)}><SlidersHorizontal size={15}/>Filters{activeFilterCount > 0 && <em>{activeFilterCount}</em>}<ChevronDown size={14}/></button></div></div>
      {filtersOpen && <form className="transaction-filters" onSubmit={applyFilters}>
        <label>Transaction type<select name="transaction_type_id" value={draftFilters.transaction_type_id} onChange={updateFilter}><option value="">All transaction types</option>{transactionTypes.map(type => <option key={type.id} value={type.id}>{type.name || humanize(type.code)}</option>)}</select></label>
        <label>Branch<select name="branch_id" value={draftFilters.branch_id} onChange={updateFilter}><option value="">All branches</option>{branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
        <label>Date from<input name="date_from" type="date" value={draftFilters.date_from} max={draftFilters.date_to || undefined} onChange={updateFilter}/></label>
        <label>Date to<input name="date_to" type="date" value={draftFilters.date_to} min={draftFilters.date_from || undefined} onChange={updateFilter}/></label>
        <label>Direction<select name="direction" value={draftFilters.direction} onChange={updateFilter}><option value="">Inbound & outbound</option><option value="IN_BOUND">Inbound</option><option value="OUT_BOUND">Outbound</option></select></label>
        <label>Confirmation<select name="confirmed" value={draftFilters.confirmed} onChange={updateFilter}><option value="">All confirmation states</option><option value="1">Confirmed</option><option value="0">Unconfirmed</option></select></label>
        <label>Debit amount<input name="debit" type="number" min="0" step="0.0001" placeholder="Any amount" value={draftFilters.debit} onChange={updateFilter}/></label>
        <label>Credit amount<input name="credit" type="number" min="0" step="0.0001" placeholder="Any amount" value={draftFilters.credit} onChange={updateFilter}/></label>
        <label>Status<select name="status" value={draftFilters.status} onChange={updateFilter}><option value="">All statuses</option><option value="posted">Posted</option><option value="voided">Voided</option></select></label>
        <label>Event<select name="event" value={draftFilters.event} onChange={updateFilter}><option value="">Debit & credit</option><option value="DEBIT">Debit</option><option value="CREDIT">Credit</option></select></label>
        <label>Sort by<select name="sort" value={draftFilters.sort} onChange={updateFilter}><option value="latest">Latest first</option><option value="oldest">Oldest first</option></select></label>
        <div className="filter-actions"><button type="button" className="text-button" onClick={clearFilters}>Clear all</button><button type="submit" className="primary-button"><SlidersHorizontal size={15}/>Apply filters</button></div>
      </form>}
      {confirmationError && <div className="confirmation-error"><CircleHelp size={15}/><span>{confirmationError}</span><button onClick={() => setConfirmationError('')} aria-label="Dismiss"><X size={14}/></button></div>}
      {transactionsLoading && <div className="transaction-state"><RefreshCw className="spin" size={20}/><span>Filtering transactions…</span></div>}
      {!transactionsLoading && transactions.length === 0 && !error && <div className="transaction-state"><ReceiptText size={21}/><strong>No transactions found</strong><span>Try clearing the filters or choosing different filter values.</span></div>}
      {!transactionsLoading && transactions.length > 0 && <div className="transaction-table"><div className="transaction-row transaction-head"><span>Date</span><span>Branch</span><span>Transaction</span><span>Party / method</span><span>Status</span><span>Event</span><span>Confirmed</span><span>Debit</span><span>Credit</span><span>Balance effect</span></div>{transactions.map(item => {
        const details = item.transaction || {};
        const transactionBranch = item.branch || details.branch;
        const sourceNumber = details.source_number || item.journal_number;
        const shortSourceNumber = sourceNumber ? String(sourceNumber).slice(-5) : null;
        const paymentNumber = details.payment?.number;
        const effect = Number(item.balance_effect || 0);
        const event = item.event || (Number(item.debit || 0) > 0 ? 'DEBIT' : 'CREDIT');
        const transactionType = item.transaction_type || details.transaction_type;
        const confirmation = paymentLineConfirmation(item);
        const isUpdating = String(updatingConfirmationId) === String(confirmation.lineId);
        return <div className="transaction-row" key={item.id}><span className="transaction-date">{item.entry_date || '—'}</span><span className="transaction-branch"><strong>{transactionBranch?.name || '—'}</strong></span><span className="transaction-source" title={sourceNumber || undefined}><strong>{transactionType?.name || humanize(transactionType?.code || details.source_type || item.movement_type)}</strong>{shortSourceNumber && <small>{String(sourceNumber).length > 5 ? '…' : ''}{shortSourceNumber}</small>}</span><span className="transaction-party"><strong>{transactionParty(item)}</strong><small>{transactionMethod(item)}</small></span><span><span className={`history-status ${(details.source_status || details.payment?.status || '').toLowerCase()}`}>{humanize(details.source_status || details.payment?.status || 'Recorded')}</span></span><span><span className={`event-badge ${event.toLowerCase()}`}>{event}</span></span><span className="confirmation-cell">{confirmation.canUpdate ? <button className={`confirmation-badge confirmation-action ${confirmation.state}`} disabled={isUpdating} aria-pressed={confirmation.confirmed} onClick={() => setConfirmationDialog({ ...confirmation, nextConfirmed: confirmation.confirmed, paymentNumber, sourceNumber })} title="Update payment confirmation">{isUpdating ? 'Updating…' : confirmation.label}</button> : <span className={`confirmation-badge ${confirmation.state}`}>{confirmation.label}</span>}{confirmation.confirmedAt && <small>{new Date(confirmation.confirmedAt).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })}</small>}{confirmation.confirmedBy && <small>{confirmation.confirmedBy}</small>}</span><span>{Number(item.debit || 0) ? peso.format(Number(item.debit)) : '—'}</span><span>{Number(item.credit || 0) ? peso.format(Number(item.credit)) : '—'}</span><span className={effect >= 0 ? 'green' : 'red'}><strong>{effect >= 0 ? '+' : '−'}{peso.format(Math.abs(effect))}</strong><small>{humanize(item.direction)}</small></span></div>;
      })}</div>}
      {error && <p className="transaction-inline-error">{error.message}</p>}
      {transactionMeta?.next_page_url && <div className="transaction-more"><button className="secondary-button" onClick={loadMore} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Load more transactions'}</button></div>}
    </section>
    {confirmationDialog && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !updatingConfirmationId && setConfirmationDialog(null)}><form className="modal confirmation-modal" onSubmit={updateConfirmation}><div className="modal-head"><div><p className="eyebrow">PAYMENT LINE</p><h2>Update confirmation</h2></div><button type="button" className="icon-button" onClick={() => setConfirmationDialog(null)} disabled={Boolean(updatingConfirmationId)}><X size={19}/></button></div><p className="confirmation-reference">{confirmationDialog.sourceNumber || 'Payment'}{confirmationDialog.paymentNumber ? ` · ${confirmationDialog.paymentNumber}` : ''}</p><label className="confirmation-check"><input type="checkbox" checked={confirmationDialog.nextConfirmed} onChange={event => setConfirmationDialog(dialog => ({ ...dialog, nextConfirmed: event.target.checked }))}/><span><strong>Payment confirmed</strong><small>Record this payment line as reviewed and confirmed.</small></span></label><div className="modal-actions"><button type="button" className="text-button" onClick={() => setConfirmationDialog(null)} disabled={Boolean(updatingConfirmationId)}>Cancel</button><button type="submit" className="primary-button" disabled={Boolean(updatingConfirmationId)}>{updatingConfirmationId ? 'Saving…' : 'Submit'}</button></div></form></div>}
  </main>;
}

function FinancialAccountEditPage({ accountId, onBack, onSaved, initialKind = '', backHref }) {
  const isCreate = accountId == null;
  const [account, setAccount] = useState(null);
  const [form, setForm] = useState(null);
  const [institutions, setInstitutions] = useState([]);
  const [branches, setBranches] = useState([]);
  const [userAccounts, setUserAccounts] = useState([]);
  const [applicationTypes, setApplicationTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [editingAccountNumber, setEditingAccountNumber] = useState(false);

  useEffect(() => {
    let current = true;
    setLoading(true);
    Promise.all([
      isCreate ? Promise.resolve(null) : accountingApi.financialAccount(accountId),
      loadFinancialInstitutions(),
      loadEveryPage(page => accountingApi.branches(`?active=1&page=${page}`)),
      loadEveryPage(page => accountingApi.userAccounts(`?active=1&per_page=100&page=${page}`)),
      accountingApi.financialAccountApplicationTypes(),
    ]).then(([accountResponse, institutionResponse, branchResponse, userAccountResponse, applicationTypeResponse]) => {
      if (!current) return;
      const record = accountResponse?.data || accountResponse || {};
      const initializedRecord = isCreate && initialKind ? { ...record, kind: initialKind } : record;
      const typeRecords = Array.isArray(applicationTypeResponse) ? applicationTypeResponse : applicationTypeResponse?.data || [];
      setAccount(initializedRecord);
      setForm(financialAccountForm(initializedRecord, typeRecords));
      setEditingAccountNumber(false);
      setInstitutions(institutionResponse);
      setBranches(branchResponse);
      setUserAccounts([...userAccountResponse].sort((left, right) => String(left.name || '').localeCompare(String(right.name || ''), 'en', { sensitivity: 'base' })));
      setApplicationTypes(typeRecords);
    }).catch(requestError => current && setError(requestError.message || 'Account settings could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [accountId, isCreate, initialKind]);

  const update = event => {
    const { name, value, type, checked } = event.target;
    setFieldErrors(errors => ({ ...errors, [name]: undefined }));
    setForm(current => {
      const next = {
        ...current,
        [name]: type === 'checkbox' ? checked : value,
        ...(name === 'kind' && value === 'credit_card' ? { usable_for_receipts: false, usable_for_payments: true } : {}),
      };
      return {
        ...next,
        applications: next.applications.filter(applicationId => {
          const application = applicationTypes.find(item => String(item.id) === applicationId);
          return application && canUseFinancialApplication(application, next);
        }),
      };
    });
  };
  const toggleApplication = value => setForm(current => ({
    ...current,
    applications: current.applications.includes(value)
      ? current.applications.filter(application => application !== value)
      : [...current.applications, value],
  }));
  const toggleBranch = value => setForm(current => ({
    ...current,
    branch_ids: current.branch_ids.includes(value)
      ? current.branch_ids.filter(branchId => branchId !== value)
      : [...current.branch_ids, value],
  }));

  const submit = async event => {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    const creditCard = form.kind === 'credit_card';
    const cash = form.kind === 'cash';
    const effectiveName = form.name.trim() || defaultFinancialAccountName(form.kind);
    const validationErrors = {};
    if (!form.name.trim() && !form.account_holder) validationErrors.name = ['Enter an account name or select an account holder.'];
    if (!form.kind) validationErrors.kind = ['Select an account type.'];
    if (form.currency.trim().length !== 3) validationErrors.currency = ['Enter a three-letter currency code.'];
    if (!cash && !form.financial_institution_id) validationErrors.financial_institution_id = ['Select a financial institution.'];
    const hasStoredAccountNumber = Boolean(account?.masked_account_number || account?.account_number_masked);
    if (!cash && !form.account_number.trim() && (isCreate || !hasStoredAccountNumber)) {
      validationErrors.account_number = ['Enter the account number.'];
    }
    if (creditCard && form.credit_limit === '') validationErrors.credit_limit = ['Enter the credit limit.'];
    if (creditCard && !form.statement_day) validationErrors.statement_day = ['Enter the statement day.'];
    if (creditCard && !form.due_day) validationErrors.due_day = ['Enter the due day.'];
    if (form.branch_ids.length === 0) validationErrors.branch_ids = ['Select at least one branch.'];
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError('Complete the highlighted required fields before saving.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSaving(true);
    const payload = {
      name: effectiveName,
      account_holder: form.account_holder ? Number(form.account_holder) : null,
      description: form.description.trim() || null,
      kind: form.kind,
      financial_institution_id: cash ? null : Number(form.financial_institution_id),
      currency: form.currency.trim().toUpperCase(),
      credit_limit: creditCard ? Number(form.credit_limit) : null,
      statement_day: creditCard ? Number(form.statement_day) : null,
      due_day: creditCard ? Number(form.due_day) : null,
      usable_for_receipts: creditCard ? false : form.usable_for_receipts,
      usable_for_payments: form.usable_for_payments,
      is_active: form.is_active,
      application_ids: form.applications.filter(applicationId => {
        const application = applicationTypes.find(item => String(item.id) === applicationId);
        return application && canUseFinancialApplication(application, { ...form, usable_for_receipts: creditCard ? false : form.usable_for_receipts });
      }).map(Number),
      is_company_wide: false,
      owner_branch_id: null,
      branch_ids: form.branch_ids.map(Number),
    };
    if (form.account_number.trim()) payload.account_number = form.account_number.trim();
    let createdLedger = null;
    try {
      if (isCreate) {
        const ledgerCode = `FA-${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
        createdLedger = await accountingApi.createChartAccount({
          code: ledgerCode,
          name: effectiveName,
          type: creditCard ? 'liability' : 'asset',
          description: `Dedicated ledger for financial account: ${effectiveName}`,
          is_postable: true,
          is_active: true,
        });
        payload.chart_account_id = Number(createdLedger.id);
      }
      const updated = isCreate
        ? await accountingApi.createFinancialAccount(payload)
        : await accountingApi.updateFinancialAccount(accountId, payload);
      onSaved(updated?.data?.id || updated?.id || accountId, payload.is_active);
    } catch (requestError) {
      if (isCreate && createdLedger?.id) {
        await accountingApi.deleteChartAccount(createdLedger.id).catch(() => null);
      }
      setFieldErrors(requestError.details || {});
      setError(requestError.message || 'The account could not be updated.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  const issue = name => fieldErrors[name] && <small className="account-field-error">{[].concat(fieldErrors[name])[0]}</small>;
  if (loading) return <main className="content inner-page"><section className="panel account-state"><RefreshCw className="spin" size={22}/><h2>Loading account settings…</h2><p>Preparing financial account initialization details.</p></section></main>;
  if (!form) return <main className="content inner-page"><AppLink href={backHref || (accountId ? pagePath('accounts', accountId) : pagePath('accounts'))} className="back-button"><ArrowLeft size={16}/>Account details</AppLink><section className="panel account-state error-state"><CircleHelp size={24}/><h2>Account settings could not be loaded</h2><p>{error}</p></section></main>;

  const maskedNumber = account.masked_account_number || account.account_number_masked || 'No number saved';
  const hasStoredAccountNumber = maskedNumber !== 'No number saved';
  const isCreditCard = form.kind === 'credit_card';
  const isCash = form.kind === 'cash';
  const accountNumberRequired = !isCash && (isCreate || !hasStoredAccountNumber);
  const selectedInstitution = institutions.find(item => String(item.id) === String(form.financial_institution_id));
  const selectedAccountHolder = userAccounts.find(item => String(item.id) === String(form.account_holder));
  const previewName = form.name.trim() || selectedAccountHolder?.name || defaultFinancialAccountName(form.kind);
  const accountIdentityLabel = form.name.trim() || selectedAccountHolder?.name || defaultFinancialAccountName(form.kind);
  const accountDisplayPreview = [selectedInstitution?.name, form.name.trim() || selectedAccountHolder?.name].filter(Boolean).join(' · ');
  return <main className="content inner-page account-edit-page">
    <AppLink href={backHref || (isCreate ? pagePath('accounts') : pagePath('accounts', accountId))} className="back-button"><ArrowLeft size={16}/>{isCreate && initialKind === 'credit_card' ? 'Credit cards' : isCreate ? 'Financial accounts' : 'Account details'}</AppLink>
    <div className="title-row"><div><p className="eyebrow">ACCOUNT SETUP</p><h1>{isCreate && initialKind === 'credit_card' ? 'Add credit card' : isCreate ? 'Create financial account' : 'Edit financial account'}</h1><p>{isCreate && initialKind === 'credit_card' ? 'Add a card, assign its holder, and configure its statement cycle.' : isCreate ? 'Initialize a financial account and choose which branches can use it.' : `Update identity, accounting, access, and transaction settings for ${accountIdentityLabel}.`}</p></div><span className={`edit-status-pill ${form.is_active ? 'active' : 'inactive'}`}>{form.is_active ? 'Active account' : 'Inactive account'}</span></div>
    {error && <div className="account-save-message error" role="alert"><CircleHelp size={18}/><span><strong>We couldn’t save these changes</strong>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error"><X size={15}/></button></div>}
    <form className="account-edit-layout" onSubmit={submit} noValidate>
      <div className="account-edit-sections">
        <section className="panel account-edit-section">
          <div className="account-edit-heading"><span><Landmark size={19}/></span><div><h2>Account identity</h2><p>The name and banking details employees see when selecting this account.</p></div></div>
          <div className="account-form-grid">
            <label className="span-2">Account name <small>(optional when a holder is selected)</small><input name="name" value={form.name} onChange={update} maxLength="255" placeholder="Optional nickname, e.g. Payroll or Platinum Master"/><small className="account-field-help">Use this only when the account needs a nickname. Otherwise, the holder identifies the account.{accountDisplayPreview && <> It will appear as <strong>{accountDisplayPreview}</strong>.</>}</small>{issue('name')}</label>
            <label>Account type<select name="kind" value={form.kind} onChange={update} disabled={isCreate && Boolean(initialKind)} required><option value="">Select account type</option>{financialAccountKinds.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>{issue('kind')}</label>
            <label>Currency<input name="currency" value={form.currency} maxLength="3" placeholder="PHP" disabled required/>{issue('currency')}</label>
            <label>Financial institution<select name="financial_institution_id" value={form.financial_institution_id} onChange={update} disabled={isCash} required={!isCash}><option value="">{isCash ? 'Not required for cash' : 'Select institution'}</option>{institutions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>{issue('financial_institution_id')}</label>
            <label>Account holder<select name="account_holder" value={form.account_holder} onChange={update}><option value="">No account holder</option>{userAccounts.map(item => <option key={item.id} value={item.id}>{item.name || item.display_name || `User account ${item.id}`}</option>)}</select><small className="account-field-help">Only active user accounts can be assigned.</small>{issue('account_holder')}</label>
            <label className="span-2">Account number {accountNumberRequired && <b className="required-marker">*</b>}<div className={`account-number-control ${hasStoredAccountNumber && !editingAccountNumber ? 'saved' : ''}`}>{!isCreate && hasStoredAccountNumber && !editingAccountNumber ? <><input value={maskedNumber} readOnly aria-label="Saved masked account number"/><button type="button" className="account-number-edit-button" onClick={() => setEditingAccountNumber(true)}><Pencil size={12}/>Edit</button></> : <><input name="account_number" value={form.account_number} onChange={update} maxLength="100" placeholder={isCash ? 'Optional for cash accounts' : hasStoredAccountNumber ? 'Enter the new full account number' : 'Enter account number'} required={accountNumberRequired}/>{!isCreate && hasStoredAccountNumber && <button type="button" className="account-number-edit-button cancel" onClick={() => { setEditingAccountNumber(false); setForm(current => ({ ...current, account_number: '' })); setFieldErrors(errors => ({ ...errors, account_number: undefined })); }}>Cancel</button>}</>}</div>{!isCreate && hasStoredAccountNumber && !editingAccountNumber && <small className="account-field-help">This is the saved masked account number. Use Edit only when replacing it.</small>}{!isCreate && hasStoredAccountNumber && editingAccountNumber && <small className="account-field-help">Enter the new full number, or cancel to keep <strong>{maskedNumber}</strong>.</small>}{!isCreate && !hasStoredAccountNumber && !isCash && <small className="account-field-help">No account number is saved. Add one before saving changes.</small>}{!isCreate && isCash && !hasStoredAccountNumber && <small className="account-field-help">Optional for cash accounts.</small>}{issue('account_number')}</label>
            <label className="span-2">Description<textarea name="description" value={form.description} onChange={update} maxLength="255" rows="3" placeholder="What this account is used for"/>{issue('description')}</label>
          </div>
        </section>

        <section className="panel account-edit-section">
          <div className="account-edit-heading"><span><BookOpen size={19}/></span><div><h2>Accounting configuration</h2><p>Every financial account has one dedicated general-ledger control account.</p></div></div>
          <div className="account-form-grid">
            <div className="span-2 linked-ledger-card">
              <span className="linked-ledger-icon"><LockKeyhole size={18}/></span>
              <span><strong>{isCreate ? 'Dedicated ledger account' : (account.chart_account?.name || account.chartAccount?.name || 'Dedicated ledger account')}</strong><small>{isCreate ? 'Created automatically when you save. It will not be shared with another financial account.' : `${account.chart_account?.code || account.chartAccount?.code || `Ledger #${form.chart_account_id}`} · Fixed one-to-one link`}</small>{issue('chart_account_id')}</span>
              <span className="linked-ledger-badge">1 : 1</span>
            </div>
            {isCreditCard && <>
              <label>Credit limit<input name="credit_limit" type="number" min="0" step="0.01" value={form.credit_limit} onChange={update} placeholder="0.00" required/>{issue('credit_limit')}</label>
              <label>Statement day<input name="statement_day" type="number" min="1" max="31" value={form.statement_day} onChange={update} required/>{issue('statement_day')}</label>
              <label>Due day<input name="due_day" type="number" min="1" max="31" value={form.due_day} onChange={update} required/>{issue('due_day')}</label>
            </>}
          </div>
        </section>

        <section className="panel account-edit-section">
          <div className="account-edit-heading"><span><Globe2 size={19}/></span><div><h2>Branches with access</h2><p>Select the branches whose employees can use this account.</p></div></div>
          <fieldset className="branch-access-settings"><legend>Select at least one branch</legend><div className="choice-grid">{branches.map(branch => <label key={branch.id} className={form.branch_ids.includes(String(branch.id)) ? 'checked' : ''}><input type="checkbox" checked={form.branch_ids.includes(String(branch.id))} onChange={() => toggleBranch(String(branch.id))}/><span><strong>{branch.name}</strong><small>{branch.code || 'Branch'}</small></span><Check size={15}/></label>)}</div>{issue('branch_ids')}</fieldset>
        </section>

        <section className="panel account-edit-section">
          <div className="account-edit-heading"><span><Zap size={19}/></span><div><h2>Usage and applications</h2><p>Control the workflows where employees can select this account.</p></div></div>
          {!form.kind && <p className="usage-prerequisite">Select an account type before configuring usage and applications.</p>}
          {form.kind && !form.usable_for_receipts && !form.usable_for_payments && <p className="usage-prerequisite">Enable Receive money or Send money to choose allowed applications.</p>}
          <div className="account-toggle-row"><label className={!form.kind || isCreditCard ? 'disabled' : ''}><input type="checkbox" name="usable_for_receipts" checked={form.usable_for_receipts} onChange={update} disabled={!form.kind || isCreditCard}/><span><strong>Receive money</strong><small>{!form.kind ? 'Select an account type first' : isCreditCard ? 'Credit cards cannot receive money' : 'Show this account in receipt workflows'}</small></span></label><label className={!form.kind ? 'disabled' : ''}><input type="checkbox" name="usable_for_payments" checked={form.usable_for_payments} onChange={update} disabled={!form.kind}/><span><strong>{isCreditCard ? 'Use for payments/purchases' : 'Send money'}</strong><small>{!form.kind ? 'Select an account type first' : isCreditCard ? 'Use this card for purchase orders and expenses' : 'Show this account in outgoing payment workflows'}</small></span></label></div>
          <fieldset className="application-settings"><legend>Allowed applications</legend><p>No selection means the backend treats the account as unrestricted. Select applications to limit it to exact workflows.</p><div className="choice-grid application-grid">{applicationTypes.map(application => { const value = String(application.id); const available = canUseFinancialApplication(application, form); return <label key={value} className={`${form.applications.includes(value) ? 'checked' : ''}${!available ? ' disabled' : ''}`}><input type="checkbox" checked={form.applications.includes(value)} onChange={() => toggleApplication(value)} disabled={!available}/><span><strong>{application.name}</strong><small>{application.description || humanize(application.code)}</small></span><Check size={15}/></label>; })}</div>{issue('application_ids')}</fieldset>
        </section>
      </div>

      <aside className="panel account-edit-sidebar">
        <div className="account-edit-preview"><span className="account-logo history-logo" style={{background: normalizeAccount({...account, name: previewName, kind: form.kind}).color}}>{previewName.split(/\s+/).map(part => part[0]).join('').slice(0,2).toUpperCase()}</span><div><small>FINANCIAL ACCOUNT</small><strong>{previewName}</strong><span>{humanize(form.kind)} · {form.currency.toUpperCase()}</span></div></div>
        <div className="edit-review-list"><span>Account number<strong>{form.account_number ? (isCreate ? 'Ready to encrypt' : 'New number entered') : maskedNumber}</strong></span><span>Branch access<strong>{form.branch_ids.length} branch{form.branch_ids.length === 1 ? '' : 'es'}</strong></span><span>Applications<strong>{form.applications.length || 'Unrestricted'}</strong></span><span>Receipts / payments<strong>{form.usable_for_receipts ? 'Yes' : 'No'} / {form.usable_for_payments ? 'Yes' : 'No'}</strong></span></div>
        <label className="account-active-toggle"><input type="checkbox" name="is_active" checked={form.is_active} onChange={update}/><span><strong>Account is active</strong><small>Inactive accounts remain in history but cannot be used for new transactions.</small></span></label>
        {issue('is_active')}
        <button type="submit" className="primary-button wide account-save-button" disabled={saving}>{saving ? <><RefreshCw className="spin" size={16}/>{isCreate && initialKind === 'credit_card' ? 'Creating credit card…' : isCreate ? 'Creating account…' : 'Saving changes…'}</> : <><Save size={16}/>{isCreate && initialKind === 'credit_card' ? 'Create credit card' : isCreate ? 'Create financial account' : 'Save account details'}</>}</button>
        <p className="account-security-note"><ShieldCheck size={14}/>Account numbers are encrypted and only the last four digits are returned by the API.</p>
      </aside>
    </form>
  </main>;
}

function FinancialAccountAdjustmentsPage({ accountId, onBack }) {
  const today = useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const [account, setAccount] = useState(null);
  const [adjustments, setAdjustments] = useState([]);
  const [chartAccounts, setChartAccounts] = useState([]);
  const [chartAccountsLoading, setChartAccountsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [adjustmentAccountId, setAdjustmentAccountId] = useState('');
  const [actualBalance, setActualBalance] = useState('');
  const [adjustmentDate, setAdjustmentDate] = useState(today);
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdAdjustment, setCreatedAdjustment] = useState(null);
  const [auditAdjustment, setAuditAdjustment] = useState(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    accountingApi.financialAccount(accountId).then(async accountResponse => {
      if (!current) return;
      const accountRecord = normalizeAccount(accountResponse?.data || accountResponse);
      setAccount(accountRecord);
      if (accountRecord.isCredit) return;
      const adjustmentResponse = await accountingApi.financialAccountAdjustments(accountId);
      if (!current) return;
      const adjustmentRecords = Array.isArray(adjustmentResponse) ? adjustmentResponse : adjustmentResponse?.data || adjustmentResponse?.adjustments || [];
      setAdjustments(adjustmentRecords);
      setActualBalance(String(accountRecord.currentBalance));
    }).catch(requestError => current && setError(requestError.message || 'Account adjustments could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [accountId, refreshVersion]);

  useEffect(() => {
    if (!account || account.isCredit) return;
    let current = true;
    setChartAccountsLoading(true);
    loadActiveChartAccounts()
      .then(records => current && setChartAccounts(adjustmentLedgerAccounts(records.filter(item => String(item.id) !== String(account.chart_account_id)))))
      .catch(requestError => current && setError(requestError.message || 'Adjustment ledger accounts could not be loaded.'))
      .finally(() => current && setChartAccountsLoading(false));
    return () => { current = false; };
  }, [account]);

  const currency = account?.currency || 'PHP';
  const systemBalance = Number(account?.currentBalance || 0);
  const adjustmentAmount = Number(actualBalance || 0) - systemBalance;
  const adjustmentDirection = adjustmentAmount > 0 ? 'Increase balance' : adjustmentAmount < 0 ? 'Decrease balance' : 'No adjustment';
  const selectedAdjustmentAccount = chartAccounts.find(item => item.choiceKey === adjustmentAccountId);
  const canSubmit = Boolean(adjustmentAccountId && adjustmentDate && reason.trim() && Number(actualBalance) >= 0 && Math.abs(adjustmentAmount) >= .005 && !account?.isCredit);

  const submitAdjustment = async event => {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await accountingApi.createFinancialAccountAdjustment(accountId, {
        adjustment_account_id: Number(selectedAdjustmentAccount.id),
        actual_balance: Number(actualBalance),
        adjustment_date: adjustmentDate,
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        reason: reason.trim(),
      });
      setCreatedAdjustment(response?.data || response);
      setConfirmOpen(false);
      setAdjustmentAccountId('');
      setReference('');
      setReason('');
      setRefreshVersion(version => version + 1);
    } catch (requestError) {
      const validationMessage = requestError.details && Object.values(requestError.details).flat()[0];
      setError(validationMessage || requestError.message || 'The balance adjustment could not be posted.');
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const openAudit = async adjustment => {
    setAuditLoading(true);
    setError('');
    try {
      const response = await accountingApi.financialAccountAdjustment(accountId, adjustment.id);
      setAuditAdjustment(response?.data || response);
    } catch (requestError) {
      setError(requestError.message || 'Adjustment details could not be loaded.');
    } finally {
      setAuditLoading(false);
    }
  };

  const voidAdjustment = async event => {
    event.preventDefault();
    if (!voidTarget || !voidReason.trim()) return;
    setVoiding(true);
    setError('');
    try {
      await accountingApi.voidFinancialAccountAdjustment(accountId, voidTarget.id, voidReason.trim());
      setVoidTarget(null);
      setVoidReason('');
      setAuditAdjustment(null);
      setRefreshVersion(version => version + 1);
    } catch (requestError) {
      const validationMessage = requestError.details && Object.values(requestError.details).flat()[0];
      setError(validationMessage || requestError.message || 'The balance adjustment could not be voided.');
    } finally {
      setVoiding(false);
    }
  };

  if (loading) return <main className="content inner-page"><AppLink href={pagePath('accounts', accountId)} className="back-button"><ArrowLeft size={16}/>Account history</AppLink><section className="panel account-state"><RefreshCw className="spin" size={22}/><h2>Loading balance adjustments…</h2><p>Fetching the account balance and audit history.</p></section></main>;
  if (!account) return <main className="content inner-page"><AppLink href={pagePath('accounts', accountId)} className="back-button"><ArrowLeft size={16}/>Account history</AppLink><section className="panel account-state error-state"><CircleHelp size={24}/><h2>Adjustment page could not be loaded</h2><p>{error || 'Financial account not found.'}</p></section></main>;
  if (account.isCredit) return <CreditCardAdjustmentsPage cardId={accountId} onBack={onBack}/>;

  return <main className="content inner-page credit-adjustments-page financial-adjustments-page">
    <div className="credit-adjustment-pagebar"><AppLink href={new URLSearchParams(window.location.search).get('from') === 'credit-card' ? pagePath('credit-cards', accountId, { asOf: new URLSearchParams(window.location.search).get('as_of') }) : pagePath('accounts', accountId)} className="back-button"><ArrowLeft size={16}/>Account history</AppLink><div><p className="eyebrow">BALANCE RECONCILIATION</p><h1>Financial account adjustments</h1><p>Match MDR Accounting with the balance reported by the bank, cash count, or wallet.</p></div><button className="secondary-button" onClick={() => setRefreshVersion(version => version + 1)}><RefreshCw size={15}/>Refresh</button></div>
    {error && <div className="payment-form-error adjustment-page-error" role="alert"><CircleHelp size={15}/><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss"><X size={14}/></button></div>}
    <section className="adjustment-context panel">
      <div><span>Financial account</span><strong>{account.name}</strong><small>{account.type} · {account.accountNumber}</small></div>
      <div><span>System balance</span><strong>{money(systemBalance, currency)}</strong><small>{balanceUpdatedLabel(account.balanceUpdatedAt)}</small></div>
      <div><span>Available balance</span><strong>{money(account.availableBalance, currency)}</strong><small>{account.holderName} · {currency}</small></div>
      <div><span>Posted adjustments</span><strong>{adjustments.length}</strong><small>Complete audit history below</small></div>
    </section>

    <section className="adjustment-workspace">
      <form className="panel adjustment-form" onSubmit={event => { event.preventDefault(); if (canSubmit) setConfirmOpen(true); }}>
        <div className="panel-head"><div><h2>Match the actual balance</h2><p>Enter the real-world balance; only the discrepancy is posted.</p></div><span className="adjustment-form-icon"><SlidersHorizontal size={19}/></span></div>
        <div className="adjustment-form-fields">
          <label>System balance<input value={systemBalance.toFixed(2)} disabled/><small>Current posted balance before this adjustment.</small></label>
          <label>Actual balance<input type="number" min="0" step="0.01" value={actualBalance} onChange={event => setActualBalance(event.target.value)} required/></label>
          <label>Adjustment reason<select value={adjustmentAccountId} onChange={event => setAdjustmentAccountId(event.target.value)} disabled={chartAccountsLoading || chartAccounts.length === 0} required><option value="">{chartAccountsLoading ? 'Loading adjustment reasons…' : chartAccounts.length ? 'Select why the balance differs' : 'No applicable ledger accounts found'}</option>{chartAccounts.map(item => <option key={item.choiceKey} value={item.choiceKey}>{item.choiceLabel}</option>)}</select><small>{!chartAccountsLoading && chartAccounts.length === 0 ? 'Add an active Owner Equity or General Expense leaf account.' : 'The correct ledger account is selected automatically.'}</small></label>
          <label>Adjustment date<input type="date" value={adjustmentDate} onChange={event => setAdjustmentDate(event.target.value)} required/></label>
          <label>Reference <small>Optional</small><input value={reference} onChange={event => setReference(event.target.value)} placeholder="e.g. BDO-BALANCE-2026-10-13"/></label>
          <label className="adjustment-reason">Reason<textarea rows="3" value={reason} onChange={event => setReason(event.target.value)} placeholder="Explain why the actual balance differs from MDR Accounting" required/></label>
        </div>
        <button className="primary-button wide" disabled={!canSubmit}><ShieldCheck size={15}/>Review balance adjustment</button>
      </form>
      <aside className={`adjustment-preview ${adjustmentAmount > 0 ? 'increase' : adjustmentAmount < 0 ? 'decrease' : ''}`}>
        <span>Balance discrepancy</span><h2>{money(Math.abs(adjustmentAmount), currency)}</h2><strong>{adjustmentDirection}</strong>
        <dl><div><dt>MDR Accounting balance</dt><dd>{money(systemBalance, currency)}</dd></div><div><dt>Actual balance</dt><dd>{money(actualBalance, currency)}</dd></div><div><dt>Difference posted</dt><dd>{adjustmentAmount > 0 ? '+' : adjustmentAmount < 0 ? '−' : ''}{money(Math.abs(adjustmentAmount), currency)}</dd></div></dl>
        <p>{adjustmentAmount > 0 ? 'The account balance will increase.' : adjustmentAmount < 0 ? 'The account balance will decrease.' : 'Enter a different actual balance to create an adjustment.'}</p>
      </aside>
    </section>

    <section className="panel adjustment-history-panel"><div className="panel-head"><div><h2>Balance adjustment history</h2><p>Every posted discrepancy and reversal remains traceable</p></div><span className="transaction-count">{adjustments.length} records</span></div>
      {adjustments.length === 0 ? <div className="transaction-state"><SlidersHorizontal size={21}/><strong>No balance adjustments posted</strong><span>Recorded discrepancies will appear here.</span></div> : <div className="adjustment-history-list">{adjustments.map(adjustment => {
        const isVoided = Boolean(adjustment.voided_at || String(adjustment.status || '').toLowerCase() === 'voided');
        const amount = Number(adjustment.adjustment_amount ?? adjustment.amount ?? 0);
        const before = adjustment.expected_balance_before ?? adjustment.system_balance_before ?? adjustment.balance_before ?? 0;
        return <article className="adjustment-history-row" key={adjustment.id}><div><span className={`history-status ${isVoided ? 'voided' : 'posted'}`}>{isVoided ? 'Voided' : humanize(adjustment.direction || adjustment.status || 'Posted')}</span><strong>{money(Math.abs(amount), currency)}</strong><small>{calendarDate(adjustment.adjustment_date || adjustment.date || adjustment.created_at)}</small></div><div><span>System balance before</span><strong>{money(before, currency)}</strong><small>Before correction</small></div><div><span>Actual balance</span><strong>{money(adjustment.actual_balance, currency)}</strong><small>{adjustment.reference || 'No reference'}</small></div><div><span>Reason</span><strong>{adjustment.reason || '—'}</strong><small>{adjustment.adjustment_account?.name || adjustment.chart_account?.name || `Account ${adjustment.adjustment_account_id || '—'}`}</small></div><div className="adjustment-row-actions"><button type="button" onClick={() => openAudit(adjustment)} disabled={auditLoading}>View audit</button>{!isVoided && <button type="button" className="void-link global-void-button" onClick={() => { setVoidTarget(adjustment); setVoidReason(''); }}><RotateCcw size={13}/>Void</button>}</div></article>;
      })}</div>}
    </section>

    {confirmOpen && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !submitting && setConfirmOpen(false)}><form className="modal adjustment-confirm-modal" onSubmit={submitAdjustment}><div className="modal-head"><div><p className="eyebrow">CONFIRM BALANCE ADJUSTMENT</p><h2>Post {money(Math.abs(adjustmentAmount), currency)}?</h2></div><button type="button" className="icon-button" onClick={() => setConfirmOpen(false)} disabled={submitting}><X size={19}/></button></div><p className="modal-intro">This posts a double-entry journal and updates the account balance. Incorrect entries must be voided, not edited.</p><div className="payment-confirm-summary"><div><span>Direction</span><strong>{adjustmentDirection}</strong></div><div><span>System balance</span><strong>{money(systemBalance, currency)}</strong></div><div><span>Actual balance</span><strong>{money(actualBalance, currency)}</strong></div><div><span>Adjustment account</span><strong>{selectedAdjustmentAccount ? `${selectedAdjustmentAccount.code || ''} ${selectedAdjustmentAccount.name}`.trim() : '—'}</strong></div><div><span>Reference</span><strong>{reference || '—'}</strong></div><div><span>Date</span><strong>{calendarDate(adjustmentDate)}</strong></div></div><div className="modal-actions"><button type="button" className="text-button" onClick={() => setConfirmOpen(false)} disabled={submitting}>Go back</button><button type="submit" className="primary-button" disabled={submitting}>{submitting ? <><RefreshCw className="spin" size={15}/>Posting…</> : <><Check size={15}/>Post adjustment</>}</button></div></form></div>}

    {createdAdjustment && <div className="modal-backdrop"><div className="modal payment-success-modal"><div className="success-icon"><Check size={28}/></div><p className="eyebrow">BALANCE ADJUSTED</p><h2>{money(Math.abs(Number(createdAdjustment.adjustment_amount ?? adjustmentAmount)), currency)}</h2><p>The discrepancy was posted and the account balance now reflects the recorded actual balance.</p><div className="payment-result-breakdown"><span>Previous balance<strong>{money(createdAdjustment.expected_balance_before ?? createdAdjustment.system_balance_before ?? systemBalance, currency)}</strong></span><span>Actual balance<strong>{money(createdAdjustment.actual_balance ?? actualBalance, currency)}</strong></span></div><button className="primary-button wide" onClick={() => setCreatedAdjustment(null)}>Done</button></div></div>}

    {auditAdjustment && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && setAuditAdjustment(null)}><div className="modal adjustment-audit-modal"><div className="modal-head"><div><p className="eyebrow">BALANCE ADJUSTMENT AUDIT</p><h2>{auditAdjustment.reference || `Adjustment ${auditAdjustment.id}`}</h2></div><button className="icon-button" onClick={() => setAuditAdjustment(null)}><X size={19}/></button></div><div className="audit-detail-grid"><span>System balance before<strong>{money(auditAdjustment.expected_balance_before ?? auditAdjustment.system_balance_before ?? auditAdjustment.balance_before, currency)}</strong></span><span>Actual balance<strong>{money(auditAdjustment.actual_balance, currency)}</strong></span><span>Adjustment<strong>{money(Math.abs(Number(auditAdjustment.adjustment_amount ?? auditAdjustment.amount)), currency)}</strong></span><span>Direction<strong>{humanize(auditAdjustment.direction || 'Adjustment')}</strong></span><span>Posting date<strong>{calendarDate(auditAdjustment.adjustment_date || auditAdjustment.created_at)}</strong></span><span>Account<strong>{auditAdjustment.financial_account?.name || account.name}</strong></span><span>Adjustment account<strong>{auditAdjustment.adjustment_account?.name || auditAdjustment.chart_account?.name || auditAdjustment.adjustment_account_id || '—'}</strong></span><span>Journal<strong>{auditAdjustment.journal_entry?.number || auditAdjustment.journal?.number || '—'}</strong></span><span>Created by<strong>{auditAdjustment.creator?.name || auditAdjustment.created_by?.name || '—'}</strong></span><span>Posted by<strong>{auditAdjustment.posted_by?.name || '—'}</strong></span><span>Created at<strong>{calendarDate(auditAdjustment.created_at)}</strong></span><span>Status<strong>{humanize(auditAdjustment.status || (auditAdjustment.voided_at ? 'voided' : 'posted'))}</strong></span></div><div className="audit-reason"><span>Reason</span><p>{auditAdjustment.reason || '—'}</p></div>{(auditAdjustment.journal_entry?.lines || auditAdjustment.journal_lines || []).length > 0 && <div className="journal-lines"><h3>Journal lines</h3>{(auditAdjustment.journal_entry?.lines || auditAdjustment.journal_lines).map((line, index) => <div key={line.id || index}><span>{line.account?.name || line.chart_account?.name || line.account_name || `Line ${index + 1}`}</span><strong>Debit {money(line.debit, currency)}</strong><strong>Credit {money(line.credit, currency)}</strong></div>)}</div>}</div></div>}

    {voidTarget && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !voiding && setVoidTarget(null)}><form className="modal confirmation-modal" onSubmit={voidAdjustment}><div className="modal-head"><div><p className="eyebrow">VOID BALANCE ADJUSTMENT</p><h2>Reverse this discrepancy?</h2></div><button type="button" className="icon-button" onClick={() => setVoidTarget(null)} disabled={voiding}><X size={19}/></button></div><p className="modal-intro">The reversal restores the previous balance while preserving the original adjustment and audit trail.</p><label className="void-reason-field">Reason<textarea rows="3" value={voidReason} onChange={event => setVoidReason(event.target.value)} placeholder="Why is this balance adjustment being voided?" required/></label><div className="modal-actions"><button type="button" className="text-button" onClick={() => setVoidTarget(null)} disabled={voiding}>Cancel</button><button type="submit" className="primary-button danger-button" disabled={voiding || !voidReason.trim()}>{voiding ? <><RefreshCw className="spin" size={15}/>Voiding…</> : 'Void adjustment'}</button></div></form></div>}
  </main>;
}

const dueStatusLabels = {
  OVERDUE: 'Overdue',
  DUE_TODAY: 'Due today',
  DUE_URGENT: 'Due within 7 days',
  DUE_SOON: 'Due in 8-10 days',
  UPCOMING: 'Upcoming',
  NO_AMOUNT_DUE: 'No amount due',
};

const paymentModeLabels = {
  partial: 'Partial payment',
  exact: 'Paid in full',
  overpayment: 'Overpayment',
};

function money(value, currency = 'PHP') {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: currency || 'PHP',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function calendarDate(value, fallback = '—') {
  if (!value) return fallback;
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' });
}

function recordDisplayId(type, recordId, dateValue, branchIds = []) {
  const id = recordId ?? 'NA';
  const compactDate = String(dateValue || '').slice(0, 10).replace(/\D/g, '');
  const branches = [...new Set((Array.isArray(branchIds) ? branchIds : [branchIds]).filter(value => value != null && value !== '').map(String))];
  const branchSuffix = branches.map(branchId => `B${branchId}`).join('-');
  return `${String(type || 'ID').toUpperCase()}-${id}-${compactDate.length === 8 ? compactDate : 'NODATE'}${branchSuffix ? `-${branchSuffix}` : ''}`;
}

function accountBranchId(record = {}) {
  const account = record.financial_account || record.financialAccount || record.account || {};
  return record.branch_id
    ?? record.owner_branch_id
    ?? record.owner_branch?.id
    ?? record.ownerBranch?.id
    ?? account.branch_id
    ?? account.owner_branch_id
    ?? account.owner_branch?.id
    ?? account.ownerBranch?.id
    ?? record.accessible_branches?.[0]?.id
    ?? record.accessibleBranches?.[0]?.id
    ?? account.accessible_branches?.[0]?.id
    ?? account.accessibleBranches?.[0]?.id
    ?? null;
}

function creditCardIdentity(card = {}, institutions = []) {
  const account = card.financial_account || card.financialAccount || card.account || {};
  const institution = card.financial_institution || card.financialInstitution || card.institution || account.financial_institution || account.financialInstitution || account.institution || {};
  const institutionId = card.financial_institution_id || account.financial_institution_id || institution.id;
  const linkedInstitution = institutions.find(item => String(item.id) === String(institutionId)) || {};
  const institutionName = institution.name
    || institution.short_name
    || institution.institution_name
    || card.financial_institution_name
    || card.institution_name
    || card.bank_name
    || linkedInstitution.displayName
    || linkedInstitution.name
    || 'Financial institution not provided';
  const accountNumber = card.account_number_masked
    || card.masked_account_number
    || card.masked_number
    || card.card_number_masked
    || account.account_number_masked
    || account.masked_account_number
    || account.masked_number
    || card.account_number
    || card.card_number
    || account.account_number
    || account.number
    || 'Account number not provided';
  const holderName = getAccountHolderName(card);
  return {
    institutionName,
    accountName: card.account_name || account.account_name || account.name || account.display_name || card.name || 'Credit card',
    accountHolderName: holderName === 'Not provided' ? 'Account holder not provided' : holderName,
    accountNumber,
  };
}

function creditCardHolderInitials(identity) {
  const holderName = identity.accountHolderName;
  if (!holderName || holderName === 'Account holder not provided') return '';
  return holderName.trim().split(/\s+/).map(part => part[0]).join('').slice(0, 4).toUpperCase();
}

function SearchableCreditCardField({ cards, value, onChange, placeholder = 'Search and select a credit card', includeBalance = true, required = false, locked = false }) {
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const editing = useRef(false);
  const [open, setOpen] = useState(false);
  const options = cards.map(card => {
    const identity = creditCardIdentity(card);
    const balance = card.available_credit ?? card.available_balance;
    return {
      id: String(card.id),
      label: `${identity.institutionName} · ${identity.accountName} · ${identity.accountHolderName} · ${identity.accountNumber}${includeBalance ? ` · ${money(balance, card.currency || 'PHP')} available` : ''}`,
      identity,
      balance: includeBalance ? money(balance, card.currency || 'PHP') : null,
    };
  });
  const selected = options.find(option => option.id === String(value || ''));
  const [text, setText] = useState(selected?.label || '');
  const query = selected && text === selected.label ? '' : text.trim().toLowerCase();
  const visibleOptions = options.filter(option => !query || option.label.toLowerCase().includes(query));

  useEffect(() => {
    if (editing.current) return;
    setText(selected?.label || '');
  }, [selected?.label, value]);

  useEffect(() => {
    const close = event => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const changeText = event => {
    if (locked) return;
    const next = event.target.value;
    editing.current = true;
    setText(next);
    setOpen(true);
    onChange('');
  };
  const choose = option => { editing.current = false; setText(option.label); setOpen(false); onChange(option.id); };

  return <div className={`credit-card-combobox ${open ? 'open' : ''} ${locked ? 'locked' : ''}`} ref={rootRef}><Search size={15}/><input ref={inputRef} value={text} onChange={changeText} onFocus={event => { if (!locked) { setOpen(true); event.currentTarget.select(); } }} placeholder={placeholder} autoComplete="off" required={required} readOnly={locked} aria-readonly={locked} aria-expanded={!locked && open} aria-autocomplete="list"/><ChevronDown className="credit-card-combobox-chevron" size={15}/>{!locked && open && <div className="credit-card-combobox-menu" role="listbox">{visibleOptions.length ? visibleOptions.map(option => <button type="button" key={option.id} className={option.id === String(value || '') ? 'selected' : ''} onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}><span><strong>{option.identity.institutionName} · {option.identity.accountName}</strong><small>{option.identity.accountHolderName} · {option.identity.accountNumber}</small></span>{option.balance && <em>{option.balance}<small>available</small></em>}</button>) : <div className="credit-card-combobox-empty">No matching credit cards</div>}</div>}</div>;
}

function emptyCreditCardTransactionForm() {
  return {
    credit_card_id: '', payment_date: localIsoDate(new Date()), due_date: '', amount: '', installment_count: '1',
    reference: '', memo: '',
  };
}

function CreditCardTransactionPage() {
  const [form, setForm] = useState(emptyCreditCardTransactionForm);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [createdTransaction, setCreatedTransaction] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  useEffect(() => {
    let current = true;
    const today = localIsoDate(new Date());
    accountingApi.creditCards(`?as_of=${encodeURIComponent(today)}`).then(cardResponse => {
      if (!current) return;
      const cardRecords = apiRecords(cardResponse)
        .filter(card => card.is_active !== false && card.usable_for_payments !== false)
        .sort((left, right) => {
          const leftIdentity = creditCardIdentity(left);
          const rightIdentity = creditCardIdentity(right);
          const leftHasInstitution = leftIdentity.institutionName !== 'Financial institution not provided';
          const rightHasInstitution = rightIdentity.institutionName !== 'Financial institution not provided';
          if (leftHasInstitution !== rightHasInstitution) return leftHasInstitution ? -1 : 1;
          return leftIdentity.institutionName.localeCompare(rightIdentity.institutionName, 'en', { sensitivity: 'base', numeric: true })
            || leftIdentity.accountName.localeCompare(rightIdentity.accountName, 'en', { sensitivity: 'base', numeric: true })
            || leftIdentity.accountNumber.localeCompare(rightIdentity.accountNumber, 'en', { sensitivity: 'base', numeric: true });
        });
      setCards(cardRecords);
      setForm(value => ({
        ...value,
        credit_card_id: value.credit_card_id || (cardRecords[0] ? String(cardRecords[0].id) : ''),
      }));
    }).catch(loadError => {
      if (current) setError(loadError.message || 'Credit-card transaction options could not be loaded.');
    }).finally(() => current && setLoading(false));
    return () => { current = false; };
  }, []);

  const selectedCard = cards.find(card => String(card.id) === String(form.credit_card_id));
  const cardGroups = cards.reduce((groups, card) => {
    const identity = creditCardIdentity(card);
    const groupName = identity.institutionName === 'Financial institution not provided' ? 'Other / Unassigned' : identity.institutionName;
    const existingGroup = groups.find(group => group.name === groupName);
    if (existingGroup) existingGroup.cards.push(card);
    else groups.push({ name: groupName, cards: [card] });
    return groups;
  }, []);
  const amount = Number(form.amount || 0);
  const installments = Number(form.installment_count || 1);
  const availableCredit = Number(selectedCard?.available_credit ?? selectedCard?.available_balance ?? 0);
  const installmentAmount = installments > 0 ? amount / installments : 0;
  const dueDateValid = !form.due_date || form.due_date >= form.payment_date;
  const canSubmit = Boolean(form.credit_card_id && form.payment_date && dueDateValid && amount > 0
    && installments >= 1 && installments <= 60 && amount <= availableCredit);

  const updateForm = (field, value) => {
    setForm(current => ({ ...current, [field]: value }));
    setFieldErrors(current => ({ ...current, [field]: undefined, ...(field === 'credit_card_id' ? { credit_card: undefined } : {}) }));
    setError('');
  };
  const issue = field => {
    const value = fieldErrors[field];
    if (!value) return null;
    return <small className="account-field-error">{Array.isArray(value) ? value[0] : value}</small>;
  };
  const submitTransaction = async event => {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const payload = {
        payment_date: form.payment_date, amount, installment_count: installments,
        reference: form.reference.trim() || null, memo: form.memo.trim() || null,
        idempotency_key: idempotencyKey,
      };
      if (form.due_date) payload.due_date = form.due_date;
      const result = await accountingApi.createCreditCardTransaction(form.credit_card_id, payload);
      setCreatedTransaction(result?.data || result);
      setIdempotencyKey(crypto.randomUUID());
      setForm(current => ({ ...current, due_date: '', amount: '', installment_count: '1', reference: '', memo: '' }));
    } catch (requestError) {
      const details = requestError.details || {};
      const validationMessage = Object.values(details).flat()[0];
      setError(validationMessage || requestError.message || 'The credit-card transaction could not be posted.');
      setFieldErrors(details);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <main className="content inner-page"><AppLink href={pagePath('credit-cards')} className="back-button"><ArrowLeft size={16}/>Credit cards</AppLink><section className="panel transaction-state"><RefreshCw className="spin" size={22}/><strong>Loading transaction options…</strong><span>Fetching available credit cards.</span></section></main>;

  return <main className="content inner-page credit-transaction-page">
    <AppLink href={pagePath('credit-cards')} className="back-button"><ArrowLeft size={16}/>Credit cards</AppLink>
    <div className="title-row"><div><p className="eyebrow">CREDIT CARDS</p><h1>Add credit card transaction</h1><p>Record a card purchase after the selected card has enough available balance.</p></div><span className="edit-status-pill active">Balance checked before posting</span></div>
    {error && <div className="account-save-message error"><CircleHelp size={18}/><span><strong>Transaction needs attention</strong>{error}</span><button type="button" onClick={() => setError('')}>Dismiss</button></div>}
    {createdTransaction && <div className="account-save-message success"><Check size={18}/><span><strong>Credit card transaction posted</strong>{recordDisplayId('CC', createdTransaction.id, createdTransaction.payment_date || createdTransaction.created_at, createdTransaction.branch_id || selectedCard?.owner_branch_id || selectedCard?.owner_branch?.id)} · {money(createdTransaction.amount, createdTransaction.currency || selectedCard?.currency || 'PHP')}</span><button type="button" onClick={() => setCreatedTransaction(null)}>Dismiss</button></div>}

    <section className="credit-transaction-layout">
      <form className="panel credit-transaction-form" onSubmit={submitTransaction}>
        <div className="transfer-section-head"><span><CreditCard size={20}/></span><div><h2>Transaction details</h2><p>Choose the card and enter the purchase details. Its accounting defaults are applied automatically.</p></div></div>
        {cards.length === 0 && <div className="credit-transaction-empty"><CircleHelp size={18}/><span><strong>No usable credit card is available.</strong>Add an active card that is enabled for payments before posting a transaction.</span></div>}
        <div className="transfer-fields">
          <label className="span-2 credit-card-search-select">Credit card<SearchableCreditCardField cards={cards} value={form.credit_card_id} onChange={value => updateForm('credit_card_id', value)} placeholder="Search bank, card, holder, or last digits" required/>{issue('credit_card_id') || issue('credit_card')}</label>
          <label>Transaction date<input type="date" value={form.payment_date} onChange={event => updateForm('payment_date', event.target.value)} required/>{issue('payment_date') || issue('transaction_date')}</label>
          <label>First due date <small>Optional</small><input type="date" min={form.payment_date} value={form.due_date} onChange={event => updateForm('due_date', event.target.value)}/><small className="account-field-help">Leave blank to calculate it from the card's billing cycle.</small>{!dueDateValid && <small className="account-field-error">Due date cannot be before the transaction date.</small>}{issue('due_date')}</label>
          <label>Amount<input type="number" min="0.01" max={availableCredit || undefined} step="0.01" value={form.amount} onChange={event => updateForm('amount', event.target.value)} placeholder="0.00" required/><small className="account-field-help">Available credit: {money(availableCredit, selectedCard?.currency || 'PHP')}</small>{issue('amount')}</label>
          <label>Installments<input type="number" min="1" max="60" step="1" value={form.installment_count} onChange={event => updateForm('installment_count', event.target.value)} required/><small className="account-field-help">Use 1 for a regular transaction; up to 60 are supported.</small>{issue('installment_count')}</label>
          <label>Reference <small>Optional</small><input value={form.reference} maxLength="100" onChange={event => updateForm('reference', event.target.value)} placeholder="e.g. MERCHANT-1001"/>{issue('reference')}</label>
          <label className="span-2">Memo <small>Optional</small><textarea rows="3" value={form.memo} onChange={event => updateForm('memo', event.target.value)} placeholder="What was this card transaction for?"/>{issue('memo')}</label>
        </div>
        <button className="primary-button credit-transaction-submit" type="submit" disabled={!canSubmit || submitting}>{submitting ? <><RefreshCw className="spin" size={16}/>Posting transaction…</> : <><Check size={16}/>Post transaction</>}</button>
      </form>

      <aside className="panel credit-transaction-preview">
        <p className="eyebrow">POSTING PREVIEW</p><h2>{money(amount, selectedCard?.currency || 'PHP')}</h2>
        <div className="credit-transaction-card"><span><CreditCard size={18}/></span><div><small>CHARGE TO</small><strong>{selectedCard ? creditCardIdentity(selectedCard).accountName : 'Choose a credit card'}</strong><em>{money(availableCredit, selectedCard?.currency || 'PHP')} available</em></div></div>
        <dl className="transfer-preview-list">
          <div><dt>Installments</dt><dd>{installments || 1} × {money(installmentAmount, selectedCard?.currency || 'PHP')}</dd></div>
          <div><dt>Date</dt><dd>{form.payment_date ? calendarDate(form.payment_date) : '—'}</dd></div>
          <div><dt>First due date</dt><dd>{form.due_date ? calendarDate(form.due_date) : 'Calculated automatically'}</dd></div>
        </dl>
        {amount > availableCredit && <div className="credit-transaction-warning"><CircleHelp size={15}/><span>The amount exceeds this card's available credit.</span></div>}
        <p className="transfer-disbursement-note"><ShieldCheck size={15}/><span>The API automatically uses this card's managing branch, credit-card payment method, and dedicated debit ledger.</span></p>
      </aside>
    </section>
  </main>;
}

function CreditCardPaidTransactionsPage() {
  const emptyFilters = { credit_card_id: '', account_holder_id: '', financial_institution_id: '', status: '', date_from: '', date_to: '', search: '' };
  const [filters, setFilters] = useState(emptyFilters);
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);
  const [voidError, setVoidError] = useState('');
  const [voidResult, setVoidResult] = useState(null);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ page: String(page), per_page: '20' });
      Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
      setLoading(true);
      setError('');
      accountingApi.paidCreditCardTransactions(`?${params.toString()}`)
        .then(response => current && setPayload(response))
        .catch(requestError => current && setError(requestError.message || 'Paid credit-card transactions could not be loaded.'))
        .finally(() => current && setLoading(false));
    }, filters.search ? 250 : 0);
    return () => { current = false; window.clearTimeout(timer); };
  }, [filters, page, version]);

  const update = event => {
    const { name, value } = event.target;
    setFilters(current => ({ ...current, [name]: value }));
    setPage(1);
  };
  const reset = () => { setFilters(emptyFilters); setPage(1); };
  const records = payload?.data || [];
  const options = payload?.filters || {};
  const summary = payload?.summary || {};
  const currentPage = Number(payload?.current_page || page);
  const lastPage = Number(payload?.last_page || 1);
  const totalsByCurrency = summary.totals_by_currency || [];
  const totalLabel = totalsByCurrency.length <= 1 ? money(totalsByCurrency[0]?.total_paid || 0, totalsByCurrency[0]?.currency || 'PHP') : `${summary.posted_count || 0} mixed-currency payments`;
  const hasFilters = Object.values(filters).some(Boolean);
  const openVoid = payment => { setVoidTarget(payment); setVoidReason(''); setVoidError(''); };
  const closeVoid = () => { if (!voiding) { setVoidTarget(null); setVoidReason(''); setVoidError(''); } };
  const submitVoid = async event => {
    event.preventDefault();
    const reason = voidReason.trim();
    if (!voidTarget || !reason || voiding) return;
    setVoiding(true);
    setVoidError('');
    try {
      const result = await accountingApi.voidCreditCardPayment(voidTarget.id, reason);
      setVoidResult(result);
      setVoidTarget(null);
      setVoidReason('');
      setVersion(value => value + 1);
    } catch (requestError) {
      setVoidError(requestError.message || 'This credit-card payment could not be voided.');
    } finally {
      setVoiding(false);
    }
  };
  const settlementDetails = payment => {
    const allocations = payment.allocations || [];
    const expenses = allocations.flatMap(allocation => allocation.obligation?.linked_expenses || []);
    return {
      applied: allocations.reduce((total, allocation) => total + Number(allocation.amount || 0), 0),
      expenses,
      expenseTotal: expenses.reduce((total, expense) => total + Number(expense.amount || 0), 0),
    };
  };

  return <main className="content inner-page credit-paid-page"><div className="title-row"><div><p className="eyebrow">CREDIT CARDS</p><h1>Paid credit card transactions</h1><p>Review posted and voided card balance deposits, including their funding accounts.</p></div><button className="secondary-button" onClick={() => setVersion(value => value + 1)} disabled={loading}><RefreshCw className={loading ? 'spin' : ''} size={16}/>Refresh</button></div>
    <section className="credit-paid-summary"><article><span>Total paid</span><strong>{totalLabel}</strong><small>Voided payments are excluded</small></article><article><span>Transactions</span><strong>{summary.transaction_count || 0}</strong><small>{summary.posted_count || 0} posted · {summary.voided_count || 0} voided</small></article></section>
    <section className="panel credit-paid-panel"><div className="credit-paid-filters"><label className="credit-paid-card-filter">Credit card<SearchableCreditCardField cards={options.credit_cards || []} value={filters.credit_card_id} onChange={value => { setFilters(current => ({ ...current, credit_card_id: value })); setPage(1); }} placeholder="All cards — type to search" includeBalance={false}/></label><label>Card holder<select name="account_holder_id" value={filters.account_holder_id} onChange={update}><option value="">All card holders</option>{(options.account_holders || []).map(holder => <option key={holder.id} value={holder.id}>{holder.name}</option>)}</select></label><label>Bank / institution<select name="financial_institution_id" value={filters.financial_institution_id} onChange={update}><option value="">All banks</option>{(options.institutions || []).map(institution => <option key={institution.id} value={institution.id}>{institution.name}</option>)}</select></label><label>Status<select name="status" value={filters.status} onChange={update}><option value="">All statuses</option><option value="posted">Posted</option><option value="voided">Voided</option></select></label><label>Paid from<input name="date_from" type="date" value={filters.date_from} onChange={update}/></label><label>Paid to<input name="date_to" type="date" min={filters.date_from || undefined} value={filters.date_to} onChange={update}/></label><label className="credit-paid-search">Search<div><Search size={15}/><input name="search" value={filters.search} onChange={update} placeholder="Reference, card, holder, or bank"/></div></label>{hasFilters && <button className="secondary-button credit-filter-reset" onClick={reset}>Clear filters</button>}</div>
      {loading && !payload && <div className="transaction-state"><RefreshCw className="spin" size={21}/><strong>Loading paid transactions…</strong></div>}
      {!loading && error && <div className="transaction-state error-state"><CircleHelp size={22}/><strong>Unable to load paid transactions</strong><span>{error}</span></div>}
      {!error && payload && records.length === 0 && <div className="transaction-state"><CheckCircle2 size={22}/><strong>No credit-card payment records found</strong><span>Try another credit card, holder, status, bank, or date range.</span></div>}
      {!error && records.length > 0 && <div className="credit-paid-table"><div className="credit-paid-row head"><span>Payment / reference</span><span>Credit card</span><span>Card holder</span><span>Bank</span><span>Paid from</span><span>Date / status</span><span>Settlement / expense</span><span>Amount</span><span>Action</span></div>{records.map(payment => { const card = payment.offset_account?.financial_account || {}; const source = payment.lines?.[0] || {}; const details = settlementDetails(payment); const isVoided = payment.status === 'voided'; const expenseNames = [...new Set(details.expenses.map(expense => expense.expense_item?.name || 'Card expense'))].join(', '); const expenseNotes = [...new Set(details.expenses.map(expense => expense.description).filter(Boolean))].join(' · '); return <div className={`credit-paid-row ${isVoided ? 'voided-card-payment' : ''}`} key={payment.id}><span><strong>{payment.record_code || recordDisplayId('PAY', payment.id, payment.payment_date || payment.created_at, payment.branch_id || payment.branch?.id)}</strong><small>{source.reference || payment.memo || 'Card balance deposit'}</small>{isVoided && payment.void_reason && <small title={payment.void_reason}>Reason: {payment.void_reason}</small>}</span><span><strong>{card.name || 'Credit card'}</strong><small>{card.masked_account_number || 'No account number'}</small></span><span><strong>{card.user_account?.name || 'No holder'}</strong><small>{card.user_account?.code || 'Unassigned'}</small></span><span><strong>{card.institution?.name || 'No institution'}</strong><small>{card.institution?.code || '—'}</small></span><span><strong>{source.financial_account?.name || 'Funding account'}</strong><small>{source.payment_method?.name || source.financial_account?.institution?.name || '—'}</small></span><span><strong>{calendarDate(payment.payment_date)}</strong><small className={`credit-paid-status ${isVoided ? 'voided' : 'posted'}`}>{isVoided ? 'Voided' : 'Posted'}</small></span><span className={details.expenses.length ? 'credit-paid-expense has-expense' : 'credit-paid-expense'}><strong>{details.applied > 0 ? `${money(details.applied, payment.currency)} ${isVoided ? 'reversed' : 'applied'}` : 'Not yet applied'}</strong>{details.expenses.length > 0 ? <><small>{money(details.expenseTotal, payment.currency)} expense · {expenseNames}</small>{expenseNotes && <small title={expenseNotes}>{expenseNotes}</small>}</> : <small>No linked expense</small>}</span><span className="amount"><strong>{money(payment.amount, payment.currency)}</strong><small>{isVoided ? 'Reversed' : 'Paid'}</small></span><span className="credit-paid-actions">{isVoided ? <small>Already voided</small> : <button type="button" className="global-void-button" onClick={() => openVoid(payment)}><RotateCcw size={13}/>Void</button>}</span></div>; })}</div>}
      {!error && lastPage > 1 && <div className="credit-paid-pagination"><button className="secondary-button" disabled={currentPage <= 1 || loading} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button><span>Page {currentPage} of {lastPage}</span><button className="secondary-button" disabled={currentPage >= lastPage || loading} onClick={() => setPage(value => Math.min(lastPage, value + 1))}>Next</button></div>}
    </section>
    {voidTarget && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && closeVoid()}><form className="modal confirmation-modal credit-payment-void-modal" onSubmit={submitVoid}><div className="modal-head"><div><p className="eyebrow">VOID CREDIT CARD PAYMENT</p><h2>Reverse this card payment?</h2></div><button type="button" className="icon-button" onClick={closeVoid} disabled={voiding}><X size={19}/></button></div><p className="modal-intro">The original payment stays in history. A reversing entry restores the funding and card balances, and any settled statement amount becomes due again.</p><div className="payment-confirm-summary"><div><span>Payment</span><strong>{voidTarget.number}</strong></div><div><span>Amount</span><strong>{money(voidTarget.amount, voidTarget.currency || 'PHP')}</strong></div><div><span>Credit card</span><strong>{voidTarget.offset_account?.financial_account?.name || 'Credit card'}</strong></div><div><span>Paid from</span><strong>{voidTarget.lines?.[0]?.financial_account?.name || 'Funding account'}</strong></div></div><label className="void-reason-field">Reason<textarea rows="3" maxLength="255" value={voidReason} onChange={event => setVoidReason(event.target.value)} placeholder="Example: Duplicate deposit or wrong credit card" required/></label>{voidError && <div className="portal-login-error" role="alert"><CircleHelp size={16}/><span>{voidError}</span></div>}<div className="modal-actions"><button type="button" className="text-button" onClick={closeVoid} disabled={voiding}>Cancel</button><button type="submit" className="primary-button danger-button" disabled={voiding || !voidReason.trim()}>{voiding ? <><RefreshCw className="spin" size={15}/>Voiding…</> : <><RotateCcw size={15}/>Void payment</>}</button></div></form></div>}
    {voidResult && <div className="modal-backdrop transfer-success-backdrop" role="dialog" aria-modal="true" aria-label="Credit-card payment voided"><div className="modal transfer-success-modal transfer-void-success"><div className="success-icon"><Check size={28}/></div><p className="eyebrow">PAYMENT VOIDED</p><h2>{money(voidResult.amount, voidResult.currency || 'PHP')}</h2><span className="transfer-success-number">{recordDisplayId('PAY', voidResult.id, voidResult.payment_date || voidResult.created_at)}</span><p>The reversing entry was posted and the affected balances were restored. The original payment remains visible for audit.</p><button type="button" className="primary-button wide" onClick={() => setVoidResult(null)}>Done</button></div></div>}
  </main>;
}

function CreditCardDepositDialog({ cards, initialCardId = '', initialAmount = '', onClose, onDeposited }) {
  const today = useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const [availableCards, setAvailableCards] = useState(cards);
  const [form, setForm] = useState({ credit_card_id: initialCardId ? String(initialCardId) : '', payment_method_id: '', funding_account_id: '', payment_date: today, amount: initialAmount ? String(initialAmount) : '', reference: '' });
  const [methods, setMethods] = useState([]);
  const [fundingAccounts, setFundingAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fundingLoading, setFundingLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const activeCards = availableCards.filter(card => card.is_active !== false);
  const selectedCard = activeCards.find(card => String(card.id) === String(form.credit_card_id));
  const selectedMethod = methods.find(method => String(method.id) === String(form.payment_method_id));
  const selectedFunding = fundingAccounts.find(account => String(account.id) === String(form.funding_account_id));
  const amount = Number(form.amount || 0);
  const sourceAvailable = Number(selectedFunding?.availableBalance ?? selectedFunding?.available_balance ?? 0);
  const ready = Boolean(selectedCard && selectedMethod && selectedFunding && amount > 0 && amount <= sourceAvailable && form.payment_date);

  useEffect(() => {
    let current = true;
    setLoading(true);
    accountingApi.creditCards('?active=1').then(cardResponse => {
      if (!current) return;
      const cardRecords = (Array.isArray(cardResponse) ? cardResponse : cardResponse?.data || []).filter(card => card.is_active !== false);
      setAvailableCards(cardRecords);
      setForm(value => ({
        ...value,
        credit_card_id: value.credit_card_id || (cardRecords[0] ? String(cardRecords[0].id) : ''),
      }));
    }).catch(requestError => current && setError(requestError.message || 'Deposit options could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (!form.credit_card_id) { setMethods([]); return; }
    let current = true;
    setError('');
    accountingApi.creditCardPaymentMethods(form.credit_card_id)
      .then(response => current && setMethods(Array.isArray(response) ? response : response?.data || []))
      .catch(requestError => current && setError(requestError.message || 'Deposit methods could not be loaded.'));
    return () => { current = false; };
  }, [form.credit_card_id]);

  useEffect(() => {
    if (!form.credit_card_id || !form.payment_method_id) {
      setFundingAccounts([]);
      setForm(value => ({ ...value, funding_account_id: '' }));
      return;
    }
    let current = true;
    setFundingLoading(true);
    setFundingAccounts([]);
    setForm(value => ({ ...value, funding_account_id: '' }));
    accountingApi.creditCardFundingAccounts(form.credit_card_id, form.payment_method_id)
      .then(response => current && setFundingAccounts((Array.isArray(response) ? response : response?.data || []).map(normalizeAccount)))
      .catch(requestError => current && setError(requestError.message || 'Funding accounts could not be loaded.'))
      .finally(() => current && setFundingLoading(false));
    return () => { current = false; };
  }, [form.credit_card_id, form.payment_method_id]);

  const update = event => {
    const { name, value } = event.target;
    setForm(current => ({
      ...current,
      [name]: value,
      ...(name === 'credit_card_id' ? { payment_method_id: '', funding_account_id: '' } : {}),
      ...(name === 'payment_method_id' ? { funding_account_id: '' } : {}),
    }));
    setError('');
  };
  const submit = async event => {
    event.preventDefault();
    if (!ready) return;
    setSubmitting(true);
    setError('');
    try {
      const result = await accountingApi.createCreditCardDeposit({
        credit_card_id: Number(form.credit_card_id),
        payment_method_id: Number(form.payment_method_id),
        funding_account_id: Number(form.funding_account_id),
        payment_date: form.payment_date,
        amount,
        reference: form.reference.trim() || null,
        memo: `Credit card balance deposit for ${selectedCard.name}`,
        idempotency_key: crypto.randomUUID(),
      });
      onDeposited(result?.data || result, selectedCard);
    } catch (requestError) {
      const validationMessage = requestError.details && Object.values(requestError.details).flat()[0];
      setError(validationMessage || requestError.message || 'The card balance deposit could not be posted.');
    } finally {
      setSubmitting(false);
    }
  };

  return <div className="modal-backdrop card-deposit-backdrop" onMouseDown={event => event.target === event.currentTarget && !submitting && onClose()}><form className="modal card-deposit-dialog" onSubmit={submit}><div className="modal-head"><div><p className="eyebrow">CREDIT CARD BALANCE</p><h2>Deposit card balance</h2><p>Add any amount as account-level credit. It is not assigned to one statement.</p></div><button type="button" className="icon-button" onClick={onClose} disabled={submitting}><X size={19}/></button></div>
    {error && <div className="payment-form-error card-deposit-error" role="alert"><CircleHelp size={16}/><span>{error}</span></div>}
    {loading ? <div className="transaction-state"><RefreshCw className="spin" size={20}/><strong>Loading deposit options…</strong></div> : <div className="card-deposit-fields">
      <label className="span-2 credit-card-search-select">Deposit to credit card <b>*</b><SearchableCreditCardField cards={activeCards} value={form.credit_card_id} onChange={value => { setForm(current => ({ ...current, credit_card_id: value, payment_method_id: '', funding_account_id: '' })); setError(''); }} placeholder="Search bank, card, holder, or last digits" required locked={Boolean(initialCardId)}/>{initialCardId && <small className="locked-card-note">Selected automatically from the card row.</small>}</label>
      {selectedCard && <div className="card-deposit-destination span-2"><span className="card-deposit-card-icon"><CreditCard size={21}/></span><div className="card-deposit-balance-summary"><p>{creditCardIdentity(selectedCard).accountName}</p><div className="card-deposit-balance-grid"><span className="current-balance"><small>CURRENT BALANCE</small><strong>{money(selectedCard.outstanding_balance, selectedCard.currency)}</strong><em>Amount currently owed</em></span><span className="deposit-balance"><small>DEPOSIT BALANCE</small><strong>{money(selectedCard.deposit_balance, selectedCard.currency)}</strong><em>Unused deposited funds</em></span><span className="available-credit"><small>AVAILABLE CREDIT</small><strong>{money(selectedCard.available_credit, selectedCard.currency)}</strong><em>Remaining spending capacity</em></span></div></div></div>}
      <label>Deposit method <b>*</b><select name="payment_method_id" value={form.payment_method_id} onChange={update} required><option value="">Select method</option>{methods.map(method => <option key={method.id} value={method.id}>{method.name}</option>)}</select></label>
      <label>Funding account <b>*</b><select name="funding_account_id" value={form.funding_account_id} onChange={update} disabled={!form.payment_method_id || fundingLoading} required><option value="">{fundingLoading ? 'Loading accounts…' : 'Select source account'}</option>{fundingAccounts.map(account => <FundingAccountOption key={account.id} account={account}/>)}</select></label>
      <label>Deposit amount <b>*</b><input name="amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={update} placeholder="Enter any amount" required/>{selectedFunding && amount > sourceAvailable && <small className="account-field-error">Amount exceeds the source balance of {money(sourceAvailable, selectedFunding.currency)}.</small>}</label>
      <label>Deposit date <b>*</b><input name="payment_date" type="date" value={form.payment_date} onChange={update} required/></label>
      <label className="span-2">Reference <small>Optional</small><input name="reference" value={form.reference} onChange={update} placeholder="Deposit or transfer reference"/></label>
    </div>}
    <div className="card-deposit-note"><ShieldCheck size={16}/><span>The deposit becomes general card credit. New card transactions can post only when the selected card has enough available credit.</span></div>
    <div className="modal-actions"><button type="button" className="text-button" onClick={onClose} disabled={submitting}>Cancel</button><button type="submit" className="primary-button" disabled={!ready || submitting}>{submitting ? <><RefreshCw className="spin" size={15}/>Posting…</> : <><Plus size={15}/>Post deposit</>}</button></div>
  </form></div>;
}

function CreditCardTransactionEditDialog({ card, onClose, onUpdated }) {
  const [transactions, setTransactions] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState({ payment_date: '', due_date: '', memo: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    let current = true;
    setLoading(true);
    accountingApi.creditCardTransactions(card.id)
      .then(response => {
        if (!current) return;
        const charges = Array.isArray(response) ? response : response?.data || [];
        setTransactions(charges);
        if (charges[0]) setSelectedId(String(charges[0].id));
      })
      .catch(requestError => current && setError(requestError.message || 'Credit-card transactions could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [card.id]);

  const selected = transactions.find(item => String(item.id) === String(selectedId));
  useEffect(() => {
    if (!selected) return;
    setForm({
      payment_date: selected.payment_date || '',
      due_date: selected.due_date || '',
      memo: selected.memo || '',
    });
    setError('');
    setFieldErrors({});
  }, [selectedId, selected]);

  const valid = Boolean(selected && form.payment_date && (!form.due_date || form.due_date >= form.payment_date));
  const update = event => {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
    setFieldErrors(current => ({ ...current, [name]: undefined }));
    setError('');
  };
  const issue = name => {
    const value = fieldErrors[name];
    return value ? <small className="account-field-error">{Array.isArray(value) ? value[0] : value}</small> : null;
  };
  const submit = async event => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    setError('');
    setFieldErrors({});
    try {
      const result = await accountingApi.updateCreditCardTransaction(card.id, selected.id, {
        payment_date: form.payment_date,
        due_date: form.due_date || null,
        memo: form.memo.trim() || null,
      });
      onUpdated(result?.data || result);
    } catch (requestError) {
      const details = requestError.details || {};
      setFieldErrors(details);
      setError(Object.values(details).flat()[0] || requestError.message || 'The transaction could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !saving && onClose()}><form className="modal credit-transaction-edit-modal" onSubmit={submit}>
    <div className="modal-head"><div><p className="eyebrow">EDIT CREDIT-CARD CHARGE</p><h2>Edit transaction</h2><p>The original posting will be reversed and replaced so the accounting audit trail remains complete.</p></div><button type="button" className="icon-button" onClick={onClose} disabled={saving}><X size={19}/></button></div>
    {error && <div className="payment-form-error card-deposit-error" role="alert"><CircleHelp size={16}/><span>{error}</span></div>}
    {loading ? <div className="credit-edit-state"><RefreshCw className="spin" size={20}/><span>Loading transactions…</span></div> : transactions.length === 0 ? <div className="credit-edit-state"><ReceiptText size={20}/><strong>No editable transactions</strong><span>This card has no active posted charges. Settled or voided charges cannot be edited.</span></div> : <>
      <label className="credit-edit-transaction-select">Transaction<select value={selectedId} onChange={event => setSelectedId(event.target.value)} disabled={saving}>{transactions.map(item => <option key={item.id} value={item.id}>{item.payment_date} · {money(item.amount, item.currency || card.currency)} · {item.reference || item.number}</option>)}</select></label>
      <div className="credit-edit-source-context"><span>PO number<strong>{selected.purchase_order_number || '—'}</strong></span><span>Branch<strong>{selected.branch_name || 'Company-wide'}</strong></span></div>
      <div className="credit-edit-locked-summary"><span>Amount<strong>{money(selected.amount, selected.currency || card.currency)}</strong><small>Locked</small></span><span>Installments<strong>{selected.installment_count || 1}</strong><small>Locked</small></span><span>Reference<strong>{selected.reference || '—'}</strong><small>Locked</small></span></div>
      <div className="credit-edit-fields">
        <label>Transaction date <b>*</b><input name="payment_date" type="date" value={form.payment_date} onChange={update} required/>{issue('payment_date')}</label>
        <label>First due date <small>Optional</small><input name="due_date" type="date" min={form.payment_date} value={form.due_date} onChange={update}/>{form.due_date && form.due_date < form.payment_date && <small className="account-field-error">Due date cannot be before the transaction date.</small>}{issue('due_date')}</label>
        <label className="span-2">Details <small>Optional</small><textarea name="memo" rows="3" value={form.memo} onChange={update} placeholder="What was this card transaction for?"/>{issue('memo')}</label>
      </div>
    </>}
    <div className="modal-actions"><button type="button" className="text-button" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="primary-button" disabled={!valid || saving}>{saving ? <><RefreshCw className="spin" size={15}/>Saving correction…</> : <><Save size={15}/>Save changes</>}</button></div>
  </form></div>;
}

function CreditCardsPage({ view = 'list' }) {
  const today = useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const [duePeriodMode, setDuePeriodMode] = useState('month');
  const [dueWeekAnchor, setDueWeekAnchor] = useState(today);
  const [dueMonth, setDueMonth] = useState(today.slice(0, 7));
  const [cards, setCards] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [institutionId, setInstitutionId] = useState('');
  const [asOf, setAsOf] = useState(today);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [depositOpen, setDepositOpen] = useState(false);
  const [depositCardId, setDepositCardId] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [depositNotice, setDepositNotice] = useState('');
  const [settleTarget, setSettleTarget] = useState(null);
  const [settling, setSettling] = useState(false);
  const [settlementError, setSettlementError] = useState('');
  const [settlementHasExpense, setSettlementHasExpense] = useState(false);
  const [settlementExpenseAmount, setSettlementExpenseAmount] = useState('');
  const [settlementExpenseDetails, setSettlementExpenseDetails] = useState('');
  const [settlementExpenseItemId, setSettlementExpenseItemId] = useState('');
  const [settlementExpenseItems, setSettlementExpenseItems] = useState([]);
  const [settlementExpenseLoading, setSettlementExpenseLoading] = useState(false);
  const [editCard, setEditCard] = useState(null);
  const [dueView, setDueView] = useState('list');

  useEffect(() => {
    let current = true;
    loadFinancialInstitutions()
      .then(records => {
        if (!current) return;
        setInstitutions(records.map(institution => ({ ...institution, displayName: institution.name || institution.institution_name || institution.display_name || `Institution ${institution.id}` })));
      })
      .catch(() => current && setInstitutions([]));
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ as_of: asOf, active: '1' });
    if (institutionId) params.set('financial_institution_id', institutionId);
    accountingApi.creditCards(`?${params.toString()}`)
      .then(response => {
        if (!current) return;
        setCards(Array.isArray(response) ? response : response?.data || []);
      })
      .catch(requestError => current && setError(requestError))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [asOf, institutionId, refreshVersion]);
  useEffect(() => {
    if (!settleTarget) {
      setSettlementHasExpense(false);
      setSettlementExpenseAmount('');
      setSettlementExpenseDetails('');
      setSettlementExpenseItemId('');
      setSettlementExpenseItems([]);
      return;
    }
    let current = true;
    setSettlementHasExpense(false);
    setSettlementExpenseAmount('');
    setSettlementExpenseDetails('');
    setSettlementExpenseItemId('');
    setSettlementExpenseLoading(true);
    accountingApi.expenseItems('?active=1&hidden=0')
      .then(response => {
        if (!current) return;
        const items = (Array.isArray(response) ? response : response?.data || [])
          .filter(item => item.category?.code === 'CREDIT_CARD_FEES');
        setSettlementExpenseItems(items);
        const preferred = items.find(item => item.system_key === 'CREDIT_CARD_INTEREST') || items[0];
        setSettlementExpenseItemId(preferred ? String(preferred.id) : '');
      })
      .catch(() => current && setSettlementExpenseItems([]))
      .finally(() => current && setSettlementExpenseLoading(false));
    return () => { current = false; };
  }, [settleTarget?.id]);
  const upcomingOnly = view === 'upcoming';
  const issuesOnly = view === 'issues';
  const creditDueBounds = duePeriodMode === 'all' ? { start: '2000-01-01', end: '2100-12-31' } : duePeriodMode === 'week' ? payableWeekBounds(dueWeekAnchor) : payableMonthBounds(dueMonth);
  const creditPeriodLabel = duePeriodMode === 'all' ? 'all unpaid due dates' : duePeriodMode === 'week'
    ? `${calendarDate(creditDueBounds.start)} – ${calendarDate(creditDueBounds.end)}`
    : new Date(`${creditDueBounds.start}T00:00:00`).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
  const visibleCards = upcomingOnly
    ? cards.filter(card => {
      const dueDate = normalizePayableDate(card.nearest_payable_due_date ?? card.nearest_due_date);
      const hasAmount = Number(card.amount_due || 0) > 0 || Number(card.nearest_payable_amount ?? card.next_due_amount ?? 0) > 0;
      return hasAmount && (duePeriodMode === 'all' || (dueDate >= creditDueBounds.start && dueDate <= creditDueBounds.end));
    })
    : issuesOnly
      ? cards.filter(card => card.due_status === 'OVERDUE' || (Number(card.credit_limit || 0) > 0 && Number(card.outstanding_balance || 0) > Number(card.credit_limit || 0)))
      : cards;
  const selectedInstitution = institutions.find(institution => String(institution.id) === String(institutionId));
  const currencies = [...new Set(visibleCards.map(card => card.currency || 'PHP'))];
  const summaryCurrency = currencies.length === 1 ? currencies[0] : null;
  const totalOutstanding = visibleCards.reduce((sum, card) => sum + Number(card.outstanding_balance || 0), 0);
  const totalDue = visibleCards.reduce((sum, card) => sum + Number(card.amount_due || 0), 0);
  const totalDepositBalance = visibleCards.reduce((sum, card) => sum + Number(card.deposit_balance || 0), 0);
  const totalAvailable = visibleCards.reduce((sum, card) => sum + Number(card.available_credit || 0), 0);
  const urgentCount = visibleCards.filter(card => ['OVERDUE', 'DUE_TODAY', 'DUE_URGENT', 'DUE_SOON'].includes(card.due_status)).length;
  const summaryMoney = value => summaryCurrency ? money(value, summaryCurrency) : '—';
  const creditDueItems = visibleCards.map(card => {
    const identity = creditCardIdentity(card, institutions);
    const dueDate = card.nearest_payable_due_date ?? card.nearest_due_date;
    return {
      key: `credit-card-${card.id}`,
      dueDate,
      title: identity.accountName,
      amount: card.nearest_payable_amount ?? card.next_due_amount ?? card.amount_due,
      currency: card.currency,
      keyword: 'CC',
      tone: card.due_status === 'OVERDUE' ? 'credit-card overdue' : 'credit-card',
      href: pagePath('credit-cards', card.id, { asOf }),
    };
  }).filter(item => item.dueDate && Number(item.amount || 0) > 0);
  const openDeposit = (cardId, amount = '') => {
    setDepositCardId(cardId ? String(cardId) : '');
    setDepositAmount(amount ? String(amount) : '');
    setDepositOpen(true);
  };
  const settlementAmountDue = Number(settleTarget?.amount_due || 0);
  const settlementAdditionalExpense = settlementHasExpense ? Number(settlementExpenseAmount || 0) : 0;
  const settlementTotal = settlementAmountDue + settlementAdditionalExpense;
  const settlementDepositBalance = Number(settleTarget?.deposit_balance || 0);
  const settlementStatement = settleTarget?.unpaid_statements?.[0];
  const settlementReady = Boolean(settleTarget)
    && settlementTotal > 0
    && settlementDepositBalance + .00001 >= settlementTotal
    && (!settlementHasExpense || (settlementAdditionalExpense > 0 && settlementExpenseItemId && settlementStatement));
  const confirmSettlement = async event => {
    event.preventDefault();
    if (!settlementReady || settling) return;
    setSettling(true);
    setSettlementError('');
    try {
      const result = await accountingApi.settleCreditCardFromBalance(settleTarget.id, {
        payment_date: today,
        statement_id: settlementStatement?.id || null,
        amount: settlementTotal,
        ...(settlementHasExpense ? {
          additional_expense_amount: settlementAdditionalExpense,
          expense_item_id: Number(settlementExpenseItemId),
          expense_reason: settlementExpenseDetails.trim() || 'Interest or penalty included in credit-card payment',
          expense_reference: settlementStatement?.number || null,
        } : {}),
      });
      const settled = result?.data || result;
      setSettleTarget(null);
      setDepositNotice(`${money(settled.amount, settleTarget.currency)} was paid from ${settleTarget.name}'s deposit balance${settlementHasExpense ? `, including ${money(settlementAdditionalExpense, settleTarget.currency)} recorded as an expense` : ''}.`);
      setRefreshVersion(version => version + 1);
    } catch (requestError) {
      const validationMessage = requestError.details && Object.values(requestError.details).flat()[0];
      setSettlementError(validationMessage || requestError.message || 'The card due could not be paid from its deposit balance.');
    } finally {
      setSettling(false);
    }
  };

  return <main className="content inner-page credit-cards-page">
    <div className="title-row credit-title-row"><div><p className="eyebrow">MONEY</p><h1>{issuesOnly ? 'Credit card issues' : upcomingOnly ? 'Credit card upcoming dues' : 'Credit card list'}</h1><p>{issuesOnly ? 'Review overdue and over-limit credit cards separately from upcoming dues and paid transactions.' : upcomingOnly ? 'Review cards with unpaid balances and upcoming payment deadlines.' : 'Track balances, available credit, and upcoming payment deadlines.'}</p></div><div className="credit-title-actions">{upcomingOnly && <><div className="segmented"><button type="button" className={duePeriodMode === 'week' ? 'active' : ''} onClick={() => setDuePeriodMode('week')}>Week</button><button type="button" className={duePeriodMode === 'month' ? 'active' : ''} onClick={() => setDuePeriodMode('month')}>Month</button><button type="button" className={duePeriodMode === 'all' ? 'active' : ''} onClick={() => { setDuePeriodMode('all'); setDueView('list'); }}>All</button></div>{duePeriodMode !== 'all' && <label className="credit-as-of"><span>Payable {duePeriodMode}</span>{duePeriodMode === 'week' ? <input type="week" value={payableWeekValue(dueWeekAnchor)} onChange={event => setDueWeekAnchor(payableWeekAnchor(event.target.value, today))}/> : <input type="month" value={dueMonth} onChange={event => setDueMonth(event.target.value || today.slice(0, 7))}/>}</label>}</>}{issuesOnly && <AppLink href={pagePath('credit-cards', null, { view: 'upcoming' })} className="secondary-button"><CalendarDays size={16}/>View upcoming dues</AppLink>}<button className="secondary-button card-deposit-button" onClick={() => openDeposit('')} disabled={loading || cards.length === 0}><Banknote size={17}/>Deposit balance</button></div></div>

    {depositNotice && <div className="account-save-message success"><Check size={18}/><span><strong>Card balance deposited</strong>{depositNotice}</span><button type="button" onClick={() => setDepositNotice('')}>Dismiss</button></div>}

    {!loading && !error && visibleCards.length > 0 && <section className="credit-summary" aria-label="Credit card summary">
      <div><span>Outstanding balance</span><strong>{summaryMoney(totalOutstanding)}</strong><small>{summaryCurrency ? `Across ${visibleCards.length} card${visibleCards.length === 1 ? '' : 's'}` : 'Multiple currencies'}</small></div>
      <div className={urgentCount ? 'summary-urgent' : ''}><span>Amount due</span><strong>{summaryMoney(totalDue)}</strong><small>{urgentCount ? `${urgentCount} card${urgentCount === 1 ? '' : 's'} need attention` : 'No urgent cards'}</small></div>
      <div className="summary-deposit"><span>Deposit balance</span><strong>{summaryMoney(totalDepositBalance)}</strong><small>Unconsumed funds</small></div>
      <div><span>Available credit</span><strong>{summaryMoney(totalAvailable)}</strong><small>As of {calendarDate(asOf)}</small></div>
      {(() => { const nearest = visibleCards.find(card => Number(card.nearest_payable_amount ?? card.next_due_amount ?? 0) > 0); return <div><span>Nearest payable</span><strong>{nearest ? money(nearest.nearest_payable_amount ?? nearest.next_due_amount, nearest.currency) : summaryMoney(0)}</strong><small>{nearest ? `Due ${calendarDate(nearest.nearest_payable_due_date ?? nearest.nearest_due_date)}` : 'No unpaid statements'}</small></div>; })()}
    </section>}

    <section className="panel credit-list-panel">
      <div className="credit-list-toolbar">
        <div><strong>{issuesOnly ? 'Cards needing attention' : upcomingOnly ? 'Cards with upcoming dues' : 'All credit card accounts'}</strong><small>{visibleCards.length} card{visibleCards.length === 1 ? '' : 's'} {issuesOnly ? 'overdue or over the credit limit' : upcomingOnly ? `within ${creditPeriodLabel}` : `as of ${calendarDate(asOf)}`}</small></div>
        <div className="credit-list-filters">
          <select value={institutionId} onChange={event => setInstitutionId(event.target.value)} aria-label="Financial institution">
            <option value="">All institutions</option>
            {institutions.map(institution => <option key={institution.id} value={institution.id}>{institution.displayName}</option>)}
          </select>
          {!upcomingOnly && <label className="credit-as-of"><span>As of</span><input type="date" value={asOf} onChange={event => setAsOf(event.target.value)}/></label>}
          <button className="icon-button" onClick={() => setRefreshVersion(version => version + 1)} disabled={loading} aria-label="Refresh credit cards"><RefreshCw className={loading ? 'spin' : ''} size={17}/></button>
          {upcomingOnly && duePeriodMode !== 'all' && <DueViewToggle value={dueView} onChange={setDueView}/>}
        </div>
      </div>

      {loading && <div className="credit-list-state"><RefreshCw className="spin" size={22}/><strong>Loading credit cards…</strong><span>Checking balances and upcoming due dates.</span></div>}
      {!loading && error && <div className="credit-list-state error-state"><CircleHelp size={24}/><strong>Credit cards could not be loaded</strong><span>{error.status === 401 ? 'Your session is not authorized to view credit cards. Please sign in again or check the API token.' : error.message || 'The credit-card API did not respond.'}</span><button className="secondary-button" onClick={() => setRefreshVersion(version => version + 1)}><RefreshCw size={16}/>Try again</button></div>}
      {!loading && !error && visibleCards.length === 0 && <div className="credit-list-state"><CreditCard size={25}/><strong>{issuesOnly ? 'No credit card issues' : upcomingOnly ? 'No upcoming credit card dues' : 'No credit cards found'}</strong><span>{issuesOnly ? 'No active cards are overdue or over their credit limit.' : upcomingOnly ? `No cards have a payable balance as of ${calendarDate(asOf)}.` : institutionId ? `No cards from ${selectedInstitution?.displayName || 'this institution'} are available as of ${calendarDate(asOf)}.` : `No credit cards are available as of ${calendarDate(asOf)}.`}</span>{institutionId && <button className="secondary-button" onClick={() => setInstitutionId('')}>Show all institutions</button>}</div>}

      {!loading && !error && visibleCards.length > 0 && (!upcomingOnly || dueView === 'list') && <div className="credit-list" role="table" aria-label="Credit cards">
        <div className="credit-list-row credit-list-head" role="row">
          <span role="columnheader">Card / Institution</span>
          <span role="columnheader">Account holder</span>
          <span role="columnheader">Outstanding balance</span>
          <span role="columnheader">Amount due</span>
          <span role="columnheader">Deposit balance</span>
          <span role="columnheader">Nearest payable</span>
          <span role="columnheader">Available credit</span>
          <span role="columnheader">Status</span>
          <span role="columnheader">Action</span>
          <span aria-hidden="true"/>
        </div>
        {visibleCards.map(card => {
          const isOverLimit = Number(card.credit_limit || 0) > 0 && Number(card.outstanding_balance || 0) > Number(card.credit_limit || 0);
          const status = card.due_status === 'OVERDUE' ? 'OVERDUE' : isOverLimit ? 'OVER_LIMIT' : card.due_status || 'NO_AMOUNT_DUE';
          const identity = creditCardIdentity(card, institutions);
          const utilization = Number(card.credit_limit) > 0 ? Math.min(100, Math.max(0, (Number(card.outstanding_balance || 0) / Number(card.credit_limit)) * 100)) : 0;
          const dayCount = Math.abs(Number(card.days_until_due || 0));
          const dueCopy = status === 'OVERDUE'
            ? `${dayCount} day${dayCount === 1 ? '' : 's'} overdue`
            : status === 'OVER_LIMIT' ? 'Credit limit exceeded'
            : status === 'DUE_TODAY' ? 'Payment is due today'
            : status === 'NO_AMOUNT_DUE' ? 'Nothing currently due'
            : `${Number(card.days_until_due || 0)} day${Number(card.days_until_due || 0) === 1 ? '' : 's'} remaining`;
          const nearestDueDate = card.nearest_payable_due_date ?? card.nearest_due_date;
          const nearestPayable = card.nearest_payable_amount ?? card.next_due_amount ?? 0;
          const amountDue = Number(card.amount_due || 0);
          const actionLabel = amountDue <= 0 ? 'No amount due' : 'Pay due';
          return <AppLink href={pagePath('credit-cards', card.id, { asOf })} className={`credit-list-row status-${status.toLowerCase()}`} key={card.id} role="row" aria-label={`View ${identity.accountName} details`}>
            <span className="credit-list-identity" role="cell"><i><CreditCard size={17}/></i><span><small className="credit-compact-reference">{recordDisplayId('CC', card.id, card.created_at, card.owner_branch_id || card.owner_branch?.id)}</small><strong>{identity.accountName}</strong><small>{identity.institutionName} · {identity.accountNumber} · {card.currency || 'PHP'}</small>{card.source_purchase_order_number && <small className="credit-list-source">{card.source_purchase_order_number} · {card.source_branch_name || 'Company-wide'}</small>}</span></span>
            <span className="credit-list-holder" role="cell"><strong>{identity.accountHolderName}</strong><small>Linked account holder</small></span>
            <span className="credit-list-money" role="cell"><strong>{money(card.outstanding_balance, card.currency)}</strong><small>{utilization.toFixed(0)}% of {money(card.credit_limit, card.currency)} limit</small></span>
            <span className="credit-list-money due" role="cell"><strong>{money(card.amount_due, card.currency)}</strong><small>{(card.unpaid_statements || []).length} open statement{(card.unpaid_statements || []).length === 1 ? '' : 's'}</small></span>
            <span className="credit-list-money deposit-balance" role="cell"><strong>{money(card.deposit_balance, card.currency)}</strong><small>Unconsumed funds</small></span>
            <span className={`credit-list-payable ${status.toLowerCase()}`} role="cell"><strong>{nearestDueDate ? calendarDate(nearestDueDate) : '—'}</strong><small>{Number(nearestPayable) > 0 ? `${money(nearestPayable, card.currency)} · ${dueCopy}` : dueCopy}</small></span>
            <span className="credit-list-money available" role="cell"><strong>{money(card.available_credit, card.currency)}</strong><small>{card.next_closing_date ? `Closes ${calendarDate(card.next_closing_date)}` : 'No closing date'}</small></span>
            <span className="credit-list-status" role="cell"><em className={`due-status ${status.toLowerCase()}`}>{dueStatusLabels[status] || humanize(status)}</em></span>
            <span className="credit-list-settle-action" role="cell"><span role="button" tabIndex="0" className="card-edit-transactions-button" onClick={event => { event.preventDefault(); event.stopPropagation(); setEditCard(card); }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); setEditCard(card); } }}><Pencil size={12}/>Edit transactions</span><span aria-disabled={amountDue <= 0} className={`card-pay-due-button obligation-pay-button ${amountDue > 0 ? 'ready' : 'disabled'}`}>{amountDue > 0 && <ArrowLeftRight size={13}/>} {actionLabel}</span></span>
            <ChevronRight className="credit-list-chevron" size={17} aria-hidden="true"/>
          </AppLink>;
        })}
      </div>}
      {!loading && !error && upcomingOnly && dueView === 'calendar' && <DueCalendar items={creditDueItems} periodMode={duePeriodMode} anchorDate={duePeriodMode === 'week' ? dueWeekAnchor : `${dueMonth}-01`} emptyCopy={`No credit-card dues are scheduled in this ${duePeriodMode}.`}/>} 
    </section>
    {depositOpen && <CreditCardDepositDialog
      cards={cards}
      initialCardId={depositCardId}
      initialAmount={depositAmount}
      onClose={() => setDepositOpen(false)}
      onDeposited={(result, card) => {
        setDepositOpen(false);
        setDepositNotice(`${money(result.amount, card.currency)} was added to ${card.name} as unconsumed deposit balance.`);
        setRefreshVersion(version => version + 1);
      }}
    />}
    {editCard && <CreditCardTransactionEditDialog card={editCard} onClose={() => setEditCard(null)} onUpdated={transaction => { setEditCard(null); setDepositNotice(`${transaction.number || 'The transaction'} was corrected. The old posting was reversed and balances were recalculated.`); setRefreshVersion(version => version + 1); }}/>} 
    {settleTarget && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !settling && setSettleTarget(null)}><form className="modal credit-balance-settlement-modal" onSubmit={confirmSettlement}>
      <div className="modal-head"><div><p className="eyebrow">PAY FROM DEPOSIT BALANCE</p><h2>Pay {money(settlementTotal, settleTarget.currency)}?</h2><p>Record one card payment and optionally allocate an included interest or penalty amount to expense.</p></div><button type="button" className="icon-button" onClick={() => setSettleTarget(null)} disabled={settling}><X size={19}/></button></div>
      {settlementError && <div className="payment-form-error card-deposit-error" role="alert"><CircleHelp size={16}/><span>{settlementError}</span></div>}
      <div className="credit-settlement-summary"><span>Credit card<strong>{settleTarget.name}</strong></span><span>Original amount due<strong>{money(settlementAmountDue, settleTarget.currency)}</strong></span><span>Deposit balance<strong>{money(settlementDepositBalance, settleTarget.currency)}</strong></span><span>Balance after payment<strong className={settlementDepositBalance < settlementTotal ? 'red' : ''}>{money(settlementDepositBalance - settlementTotal, settleTarget.currency)}</strong></span></div>
      <div className="credit-settlement-expense">
        <label className="settlement-expense-toggle"><input type="checkbox" checked={settlementHasExpense} onChange={event => { setSettlementHasExpense(event.target.checked); setSettlementError(''); }}/><span><strong>Payment includes interest or penalty</strong><small>Record the amount above the original due as a linked expense.</small></span></label>
        {settlementHasExpense && <div className="settlement-expense-fields">
          <div className="settlement-expense-category"><span>Expense category</span><strong>Credit Card Interest and Fees</strong><small>Fixed for credit-card settlements</small></div>
          <label>Interest / penalty amount <b>*</b><input type="number" min="0.01" step="0.01" value={settlementExpenseAmount} onChange={event => { setSettlementExpenseAmount(event.target.value); setSettlementError(''); }} placeholder="0.00" required/></label>
          <label>Expense <b>*</b><select value={settlementExpenseItemId} onChange={event => setSettlementExpenseItemId(event.target.value)} disabled={settlementExpenseLoading} required><option value="">{settlementExpenseLoading ? 'Loading expenses…' : 'Select expense'}</option>{settlementExpenseItems.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="settlement-expense-details">Details <small>Optional</small><textarea value={settlementExpenseDetails} onChange={event => setSettlementExpenseDetails(event.target.value)} maxLength="1000" rows="3" placeholder="Describe the interest, penalty, statement period, or supporting reference"/></label>
          <div className="settlement-expense-allocation"><span>Original due<strong>{money(settlementAmountDue, settleTarget.currency)}</strong></span><span>Expense<strong>{money(settlementAdditionalExpense, settleTarget.currency)}</strong></span><span>Total payment<strong>{money(settlementTotal, settleTarget.currency)}</strong></span></div>
        </div>}
        {settlementDepositBalance < settlementTotal && <small className="account-field-error">Deposit {money(settlementTotal - settlementDepositBalance, settleTarget.currency)} more before posting this payment.</small>}
      </div>
      <div className="modal-actions"><button type="button" className="text-button" onClick={() => setSettleTarget(null)} disabled={settling}>Cancel</button><button type="submit" className="primary-button apply-deposit-confirm" disabled={settling || !settlementReady}>{settling ? <><RefreshCw className="spin" size={15}/>Paying…</> : <><ArrowLeftRight size={15}/>Pay {money(settlementTotal, settleTarget.currency)}</>}</button></div>
    </form></div>}
  </main>;
}

function CreditCardAccountDetailPage({ cardId }) {
  const today = useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const asOf = useMemo(() => new URLSearchParams(window.location.search).get('as_of') || today, [today]);
  const [card, setCard] = useState(null);
  const [movements, setMovements] = useState(null);
  const [tab, setTab] = useState('transactions');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [depositOpen, setDepositOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [postTarget, setPostTarget] = useState(null);
  const [postAmount, setPostAmount] = useState('');
  const [postDate, setPostDate] = useState(today);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    Promise.all([
      accountingApi.creditCard(cardId, `?as_of=${encodeURIComponent(asOf)}`),
      accountingApi.accountMovements(cardId, '?sort=latest'),
    ]).then(([cardResponse, movementResponse]) => {
      if (!current) return;
      setCard(cardResponse?.data || cardResponse);
      setMovements(movementResponse);
    }).catch(requestError => current && setError(requestError.message || 'Credit-card account details could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [asOf, cardId, refreshVersion]);

  if (loading) return <main className="content inner-page card-detail-page"><div className="transaction-state"><RefreshCw className="spin" size={22}/><strong>Loading credit-card account…</strong></div></main>;
  if (error || !card) return <main className="content inner-page card-detail-page"><div className="transaction-state error-state"><CircleHelp size={22}/><strong>Unable to load credit-card account</strong><span>{error}</span><AppLink href={pagePath('credit-cards')} className="secondary-button">Back to credit card accounts</AppLink></div></main>;

  const currency = card.currency || 'PHP';
  const identity = creditCardIdentity(card);
  const status = card.due_status || 'NO_AMOUNT_DUE';
  const statements = card.statement_history || [];
  const movementRows = apiRecords(movements);
  const movementSummary = Array.isArray(movements) ? {} : movements?.summary || {};
  const deposited = movementRows.filter(item => item.direction === 'IN_BOUND').reduce((sum, item) => sum + Number(item.amount || item.credit || 0), 0);
  const debited = movementRows.filter(item => item.direction === 'OUT_BOUND').reduce((sum, item) => sum + Number(item.amount || item.debit || 0), 0);
  const paidTransactions = statements.reduce((sum, statement) => sum + (statement.payments || []).length, 0);
  const depositBalance = Number(card.deposit_balance || 0);
  const targetBalance = Number(postTarget?.balance_due || 0);
  const postValue = Number(postAmount || 0);
  const canPost = Boolean(postTarget && postDate && postValue > 0 && postValue <= targetBalance && postValue <= depositBalance);
  const openStatementPost = statement => {
    const balance = Number(statement.balance_due || 0);
    setPostTarget(statement);
    setPostAmount(String(Math.min(balance, depositBalance)));
    setPostDate(today);
    setPostError('');
  };
  const submitStatementPost = async event => {
    event.preventDefault();
    if (!canPost || posting) return;
    setPosting(true);
    setPostError('');
    try {
      const response = await accountingApi.settleCreditCardFromBalance(card.id, {
        statement_id: postTarget.id,
        amount: postValue,
        payment_date: postDate,
      });
      const result = response?.data || response;
      setPostTarget(null);
      setNotice(`${money(result?.amount ?? postValue, currency)} posted to ${recordDisplayId('CCS', postTarget.id, postTarget.statement_date || postTarget.created_at)} from the card deposit balance.`);
      setRefreshVersion(value => value + 1);
    } catch (requestError) {
      const validationMessage = requestError.details && Object.values(requestError.details).flat()[0];
      setPostError(validationMessage || requestError.message || 'The deposit could not be posted to this statement.');
    } finally {
      setPosting(false);
    }
  };

  return <main className="content inner-page cheques-page checking-account-detail credit-card-account-detail">
    <div className="credit-card-detail-toolbar">
      <div className="cheque-detail-back"><AppLink href={pagePath('credit-cards')}><ArrowLeft size={15}/>Back to credit card accounts</AppLink></div>
      <div className="credit-card-detail-actions">
        <button type="button" className="secondary-button" onClick={() => setEditOpen(true)}><Pencil size={15}/>Edit transaction</button>
        <button type="button" className="primary-button" onClick={() => setDepositOpen(true)}><Plus size={15}/>Deposit</button>
      </div>
    </div>
    {notice && <div className="credit-card-detail-notice" role="status"><CheckCircle2 size={16}/><span>{notice}</span><button type="button" onClick={() => setNotice('')}>Dismiss</button></div>}
    <section className="checking-detail-hero">
      <div><span><CreditCard size={25}/></span><div><p className="eyebrow">CREDIT CARD ACCOUNT</p><h1>{identity.institutionName} · {identity.accountName}</h1><small>{identity.accountHolderName} · {identity.accountNumber} · {currency}</small></div></div>
      <div><small>AVAILABLE CREDIT</small><strong>{money(card.available_credit, currency)}</strong><em>{dueStatusLabels[status] || humanize(status)}</em></div>
    </section>
    <section className="checking-detail-stats">
      <article><span>Outstanding balance</span><strong>{money(card.outstanding_balance, currency)}</strong><small>{statements.filter(statement => Number(statement.balance_due || 0) > 0).length} open statement{statements.filter(statement => Number(statement.balance_due || 0) > 0).length === 1 ? '' : 's'}</small></article>
      <article><span>Paid transactions</span><strong>{paidTransactions}</strong><small>Applied card payments</small></article>
      <article className="credit-detail-deposit-balance"><span>Deposit balance</span><strong>{money(depositBalance, currency)}</strong><small>Available to post manually</small></article>
      <article><span>Debited</span><strong>{money(debited, currency)}</strong><small>Outbound in loaded history</small></article>
    </section>
    <section className="panel checking-detail-panel">
      <div className="checking-detail-tabs">
        <button className={tab === 'transactions' ? 'active' : ''} onClick={() => setTab('transactions')}><ReceiptText size={18}/><span><strong>Credit card transactions</strong><small>Statements, payments, and balances</small></span></button>
        <button className={tab === 'movements' ? 'active' : ''} onClick={() => setTab('movements')}><WalletCards size={18}/><span><strong>Deposits &amp; debits</strong><small>Balance movement details</small></span></button>
      </div>
      {tab === 'transactions' ? <div className="checking-transaction-table">
        <div className="checking-transaction-row credit-statement-row head"><span>Statement</span><span>Statement date</span><span>Due date</span><span>Amount</span><span>Status</span><span>Action</span></div>
        {!statements.length && <div className="checking-empty-row">No credit-card transactions recorded for this account.</div>}
        {statements.map(statement => {
          const statementStatus = String(statement.status || (Number(statement.balance_due || 0) > 0 ? 'open' : 'paid')).toLowerCase();
          const payments = statement.payments || [];
          const expenses = statement.linked_expenses || [];
          const balanceDue = Number(statement.balance_due || 0);
          const hasEnoughDeposit = depositBalance + .00001 >= balanceDue;
          return <div className="checking-transaction-row credit-statement-row" key={statement.id}>
            <span><strong>{recordDisplayId('CCS', statement.id, statement.statement_date || statement.created_at)}</strong><small>{payments.length} payment{payments.length === 1 ? '' : 's'}{expenses.length ? ` · ${expenses.length} linked expense${expenses.length === 1 ? '' : 's'}` : ''}</small></span>
            <span><strong>{calendarDate(statement.statement_date)}</strong></span>
            <span><strong>{calendarDate(statement.due_date)}</strong><small>{money(statement.balance_due, currency)} remaining</small></span>
            <span className="amount"><strong>{money(statement.total_amount, currency)}</strong></span>
            <span><em className={`due-status ${statementStatus}`}>{humanize(statementStatus)}</em></span>
            <span className="credit-statement-action">{balanceDue > 0 ? hasEnoughDeposit
              ? <button type="button" className="primary-button" onClick={() => openStatementPost(statement)}><ArrowLeftRight size={13}/>Post payment</button>
              : <span className="credit-statement-deposit-required"><CircleHelp size={14}/>Must deposit first</span>
              : <span className="credit-statement-posted"><CheckCircle2 size={14}/>Posted</span>}</span>
          </div>;
        })}
      </div> : <div className="checking-movement-table">
        <div className="checking-movement-summary"><span>Total debits <strong>{money(movementSummary.total_debit ?? debited, currency)}</strong></span><span>Total credits <strong>{money(movementSummary.total_credit ?? deposited, currency)}</strong></span></div>
        <div className="checking-movement-row head"><span>Date / journal</span><span>Transaction</span><span>Direction</span><span>Debit</span><span>Credit</span><span>Balance effect</span></div>
        {!movementRows.length && <div className="checking-empty-row">No deposits or debits recorded for this credit-card account.</div>}
        {movementRows.map(item => <div className="checking-movement-row" key={item.id}><span><strong>{calendarDate(item.entry_date)}</strong><small>{item.journal_number}</small></span><span><strong>{humanize(item.movement_type)}</strong><small>{item.description || item.transaction?.reference || 'Account movement'}</small></span><span><b className={`movement-direction ${item.direction === 'IN_BOUND' ? 'in' : 'out'}`}>{item.direction === 'IN_BOUND' ? <ArrowDownLeft size={13}/> : <ArrowUpRight size={13}/>} {humanize(item.direction)}</b></span><span>{money(item.debit, currency)}</span><span>{money(item.credit, currency)}</span><span className={Number(item.balance_effect || 0) < 0 ? 'negative-money' : 'positive-money'}><strong>{money(item.balance_effect, currency)}</strong></span></div>)}
      </div>}
    </section>
    {depositOpen && <CreditCardDepositDialog cards={[card]} initialCardId={String(card.id)} onClose={() => setDepositOpen(false)} onDeposited={result => { setDepositOpen(false); setNotice(`${money(result?.amount, result?.currency || currency)} deposited. Select a statement and click Post payment when ready.`); setRefreshVersion(value => value + 1); }}/>} 
    {editOpen && <CreditCardTransactionEditDialog card={card} onClose={() => setEditOpen(false)} onUpdated={() => { setEditOpen(false); setNotice(`Transaction updated for ${identity.accountName}.`); setRefreshVersion(value => value + 1); }}/>} 
    {postTarget && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !posting && setPostTarget(null)}><form className="modal credit-balance-settlement-modal credit-statement-post-modal" onSubmit={submitStatementPost}>
      <div className="modal-head"><div><p className="eyebrow">POST DEPOSIT TO STATEMENT</p><h2>Post statement payment</h2><p>This consumes the card's unallocated deposit balance and applies it only to the selected statement.</p></div><button type="button" className="icon-button" onClick={() => setPostTarget(null)} disabled={posting}><X size={19}/></button></div>
      {postError && <div className="payment-form-error card-deposit-error" role="alert"><CircleHelp size={16}/><span>{postError}</span></div>}
      <div className="credit-settlement-summary"><span>Statement<strong>{recordDisplayId('CCS', postTarget.id, postTarget.statement_date || postTarget.created_at)}</strong></span><span>Statement balance<strong>{money(targetBalance, currency)}</strong></span><span>Deposit balance<strong>{money(depositBalance, currency)}</strong></span><span>Deposit left after posting<strong>{money(Math.max(0, depositBalance - postValue), currency)}</strong></span></div>
      <div className="credit-statement-post-fields"><label>Amount to post <b>*</b><input type="number" min="0.01" max={Math.min(targetBalance, depositBalance)} step="0.01" value={postAmount} onChange={event => { setPostAmount(event.target.value); setPostError(''); }} required/>{postValue > targetBalance && <small className="account-field-error">Amount cannot exceed the statement balance.</small>}{postValue > depositBalance && <small className="account-field-error">Amount cannot exceed the available deposit balance.</small>}</label><label>Posting date <b>*</b><input type="date" value={postDate} onChange={event => setPostDate(event.target.value)} required/></label></div>
      <div className="modal-actions"><button type="button" className="text-button" onClick={() => setPostTarget(null)} disabled={posting}>Cancel</button><button type="submit" className="primary-button apply-deposit-confirm" disabled={!canPost || posting}>{posting ? <><RefreshCw className="spin" size={15}/>Posting…</> : <><ArrowLeftRight size={15}/>Post {money(postValue, currency)}</>}</button></div>
    </form></div>}
  </main>;
}

function CreditCardDetailPage({ cardId, onBack, onAdjust }) {
  const today = useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const initialAsOf = useMemo(() => new URLSearchParams(window.location.search).get('as_of') || today, [today]);
  const [card, setCard] = useState(null);
  const [asOf, setAsOf] = useState(initialAsOf);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [selectedStatementId, setSelectedStatementId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(today);
  const [fundingAccounts, setFundingAccounts] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [branchId, setBranchId] = useState('');
  const [fundingAccountId, setFundingAccountId] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [reference, setReference] = useState('');
  const [memo, setMemo] = useState('Credit-card statement payment');
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [fundingAccountsLoading, setFundingAccountsLoading] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentResult, setPaymentResult] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [detailTab, setDetailTab] = useState('history');

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    accountingApi.creditCard(cardId, `?as_of=${encodeURIComponent(asOf)}`)
      .then(response => {
        if (!current) return;
        const record = response?.data || response;
        setCard(record);
        setBranchId(value => value || String(record?.branch_id || record?.branch?.id || ''));
        setPaymentAmount(value => value || String(record?.amount_due || ''));
      })
      .catch(requestError => current && setError(requestError))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [cardId, asOf, refreshVersion]);

  useEffect(() => {
    let current = true;
    setOptionsLoading(true);
    setPaymentMethodId('');
    setFundingAccountId('');
    setFundingAccounts([]);
    Promise.all([
      accountingApi.branches('?active=1'),
      accountingApi.creditCardPaymentMethods(cardId),
    ]).then(([branchResponse, methodResponse]) => {
      if (!current) return;
      const branchRecords = Array.isArray(branchResponse) ? branchResponse : branchResponse?.data || [];
      const methodRecords = Array.isArray(methodResponse) ? methodResponse : methodResponse?.data || [];
      setPaymentMethods(methodRecords);
      setBranchId(value => value || (branchRecords[0] ? String(branchRecords[0].id) : ''));
    }).catch(requestError => {
      if (current) setPaymentError(requestError.message || 'Payment options could not be loaded.');
    }).finally(() => current && setOptionsLoading(false));
    return () => { current = false; };
  }, [cardId]);

  useEffect(() => {
    if (!paymentMethodId || !branchId) {
      setFundingAccounts([]);
      setFundingAccountId('');
      return;
    }
    let current = true;
    setFundingAccountsLoading(true);
    setFundingAccounts([]);
    setFundingAccountId('');
    setPaymentError('');
    accountingApi.creditCardFundingAccounts(cardId, paymentMethodId, branchId)
      .then(response => {
        if (!current) return;
        const records = Array.isArray(response) ? response : response?.data || [];
        setFundingAccounts(records.map(normalizeAccount));
      })
      .catch(requestError => {
        if (current) setPaymentError(requestError.message || 'Applicable funding accounts could not be loaded.');
      })
      .finally(() => current && setFundingAccountsLoading(false));
    return () => { current = false; };
  }, [branchId, cardId, paymentMethodId]);

  if (loading) return <main className="content inner-page"><AppLink href={pagePath('credit-cards')} className="back-button"><ArrowLeft size={16}/>Credit cards</AppLink><section className="panel account-state"><RefreshCw className="spin" size={22}/><h2>Loading card details…</h2><p>Fetching statements and their applied payments.</p></section></main>;
  if (error || !card) return <main className="content inner-page"><AppLink href={pagePath('credit-cards')} className="back-button"><ArrowLeft size={16}/>Credit cards</AppLink><section className="panel account-state error-state"><CircleHelp size={24}/><h2>{error?.status === 404 ? 'Credit card not found' : 'Card details could not be loaded'}</h2><p>{error?.status === 404 ? 'This account is not a credit card or no longer exists.' : error?.message || 'Please try again.'}</p><button className="secondary-button" onClick={() => setRefreshVersion(version => version + 1)}><RefreshCw size={16}/>Try again</button></section></main>;

  const currency = card.currency || 'PHP';
  const identity = creditCardIdentity(card);
  const status = card.due_status || 'NO_AMOUNT_DUE';
  const statements = card.statement_history || [];
  const selectedStatement = statements.find(statement => String(statement.id) === String(selectedStatementId));
  const paymentBasis = Number(selectedStatement?.balance_due ?? card.amount_due ?? 0);
  const suggestedAmount = Number(paymentAmount || 0);
  const utilization = Number(card.credit_limit) > 0 ? Math.min(100, Math.max(0, (Number(card.outstanding_balance || 0) / Number(card.credit_limit)) * 100)) : 0;
  const totalPayments = statements.reduce((sum, statement) => sum + (statement.payments || []).length, 0);
  const selectedPaymentMethod = paymentMethods.find(method => String(method.id) === String(paymentMethodId));
  const compatibleFundingAccounts = fundingAccounts;
  const paymentMode = Math.abs(suggestedAmount - paymentBasis) < .005 ? 'exact' : suggestedAmount > paymentBasis ? 'overpayment' : 'partial';
  const selectedFundingAccount = compatibleFundingAccounts.find(account => String(account.id) === String(fundingAccountId));
  const paymentReady = Boolean(branchId && selectedFundingAccount && selectedPaymentMethod && paymentDate && suggestedAmount > 0 && !fundingAccountsLoading);

  const submitCreditCardPayment = async event => {
    event.preventDefault();
    if (!paymentReady) return;
    setSubmittingPayment(true);
    setPaymentError('');
    try {
      const payload = {
        branch_id: Number(branchId),
        funding_account_id: Number(fundingAccountId),
        payment_method_id: Number(paymentMethodId),
        payment_date: paymentDate,
        amount: suggestedAmount,
        idempotency_key: idempotencyKey,
        ...(selectedStatementId ? { statement_id: Number(selectedStatementId) } : {}),
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        ...(memo.trim() ? { memo: memo.trim() } : {}),
      };
      const response = await accountingApi.createCreditCardPayment(cardId, payload);
      setPaymentResult(response?.data || response);
      setConfirmationOpen(false);
      setIdempotencyKey(crypto.randomUUID());
      setReference('');
      setPaymentAmount('');
      setSelectedStatementId('');
    } catch (requestError) {
      const validationMessage = requestError.details && Object.values(requestError.details).flat()[0];
      setPaymentError(validationMessage || requestError.message || 'The credit-card payment could not be posted.');
      setConfirmationOpen(false);
    } finally {
      setSubmittingPayment(false);
    }
  };

  const openDetailSection = (tab, elementId) => {
    setDetailTab(tab);
    window.requestAnimationFrame(() => document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return <main className="content inner-page card-detail-page">
    <div className="credit-detail-pagebar"><AppLink href={pagePath('credit-cards')} className="back-button"><ArrowLeft size={16}/>Credit cards</AppLink><strong>Credit card details</strong><label>As of <input type="date" value={asOf} onChange={event => setAsOf(event.target.value)}/></label></div>
    <section className="credit-visual-card">
      <div className="visual-card-top"><div><span>{identity.institutionName}</span><h1>{identity.accountName}</h1><div className="visual-card-holder"><small>Account holder name</small><strong>{identity.accountHolderName}</strong></div><div className="visual-card-account-meta"><small>{identity.accountNumber}</small></div></div><span className="visual-card-currency">{currency}</span></div>
      <div className="visual-card-balances"><span>Outstanding balance<strong>{money(card.outstanding_balance, currency)}</strong></span><span>Total amount due<strong>{money(card.amount_due, currency)}</strong></span><span>Due date<strong>{calendarDate(card.nearest_due_date, 'No due date')}</strong></span></div>
      <div className="visual-card-limit"><div><span>Credit limit</span><strong>{money(card.credit_limit, currency)}</strong></div><div className="visual-limit-track"><span style={{ width: `${utilization}%` }}/></div><div className="visual-card-available"><span>{utilization.toFixed(0)}% used</span><span>{money(card.available_credit, currency)} available</span></div></div>
      <span className={`due-status visual-due-status ${status.toLowerCase()}`}>{dueStatusLabels[status] || humanize(status)}</span>
    </section>
    <nav className="credit-quick-actions" aria-label="Credit card actions">
      <button onClick={() => openDetailSection('history', 'card-tabs')}><span><ReceiptText size={22}/></span><strong>Statements</strong><small>{statements.length} records</small></button>
      <button onClick={() => openDetailSection('history', 'card-tabs')}><span><Activity size={22}/></span><strong>History</strong><small>{totalPayments} payments</small></button>
      <AppLink href={pagePath('accounts', cardId, { view: 'adjustments', asOf, from: 'credit-card' })}><span><SlidersHorizontal size={22}/></span><strong>Adjust</strong><small>Match actual SOA</small></AppLink>
      <button onClick={() => openDetailSection('information', 'card-tabs')}><span><CreditCard size={22}/></span><strong>Information</strong><small>Card details</small></button>
    </nav>

    <div className="credit-detail-tabs" id="card-tabs" role="tablist"><button role="tab" aria-selected={detailTab === 'history'} className={detailTab === 'history' ? 'active' : ''} onClick={() => setDetailTab('history')}>History</button><button role="tab" aria-selected={detailTab === 'information'} className={detailTab === 'information' ? 'active' : ''} onClick={() => setDetailTab('information')}>Information</button><button role="tab" aria-selected={detailTab === 'manage'} className={detailTab === 'manage' ? 'active' : ''} onClick={() => setDetailTab('manage')}>Manage</button></div>

    <section className="card-detail-layout">
      {detailTab === 'history' && <div className="panel statement-history-panel"><div className="panel-head"><div><h2>Statement history</h2><p>Every statement with the payments applied to it</p></div><span className="transaction-count">{statements.length} records</span></div>
        {statements.length === 0 ? <div className="transaction-state"><ReceiptText size={21}/><strong>No statements yet</strong><span>Statement history will appear here when available.</span></div> : <div className="statement-history-list">{statements.map(statement => {
          const payments = statement.payments || [];
          const linkedExpenses = statement.linked_expenses || [];
          const statementStatus = String(statement.status || (Number(statement.balance_due || 0) > 0 ? 'open' : 'paid')).toLowerCase();
          return <article className="history-statement" key={statement.id}>
            <div className="history-statement-head"><div><span className="history-statement-number">{statement.number}</span><small>{calendarDate(statement.statement_date)} statement · due {calendarDate(statement.due_date)}</small></div><span className={`history-status ${statementStatus}`}>{humanize(statementStatus)}</span></div>
            <div className="history-statement-totals"><span>Total<strong>{money(statement.total_amount, currency)}</strong></span><span>Paid<strong className="green">{money(statement.paid_amount, currency)}</strong></span><span>Minimum due<strong>{money(statement.minimum_due, currency)}</strong></span><span>Balance due<strong className={Number(statement.balance_due || 0) > 0 ? 'red' : ''}>{money(statement.balance_due, currency)}</strong></span></div>
            <div className="applied-payments"><div className="applied-payments-title"><span>Applied payments</span><small>{payments.length}</small></div>{payments.length === 0 ? <p>No payments applied to this statement.</p> : payments.map((payment, index) => <div className="applied-payment-row" key={payment.id || index}><span className="payment-check"><Check size={13}/></span><span><strong>{recordDisplayId('PAY', payment.id || index + 1, payment.payment_date || payment.date || payment.paid_at || payment.created_at)}</strong><small>{payment.account?.name || payment.financial_account?.name || payment.payment_method?.name || 'Credit card payment'}</small></span><span><strong>{calendarDate(payment.payment_date || payment.date || payment.paid_at)}</strong><small>{humanize(payment.status || 'Applied')}</small></span><strong>{money(payment.amount || payment.applied_amount, currency)}</strong></div>)}</div>
            {linkedExpenses.length > 0 && <div className="linked-card-expenses"><div className="applied-payments-title"><span>Linked expenses</span><small>{linkedExpenses.length}</small></div>{linkedExpenses.map(expense => <AppLink className="linked-card-expense-row" href={pagePath('expenses', null, { view: 'ledger', expense_id: expense.id, search: expense.number })} key={expense.id}><span><ReceiptText size={14}/></span><span><strong>{expense.expense_item?.name || 'Credit card expense'}</strong><small>{expense.expense_category?.name || 'Credit Card Interest and Fees'} · {expense.number}</small></span><span><strong>{calendarDate(expense.expense_date)}</strong><small>View expense details</small></span><strong>{money(expense.amount, expense.currency || currency)}</strong><ChevronRight size={15}/></AppLink>)}</div>}
          </article>;
        })}</div>}
      </div>}
      {detailTab === 'information' && <section className="panel card-information-panel"><div className="panel-head"><div><h2>Card information</h2><p>Account identity, billing cycle, limits, and current position</p></div></div><div className="card-information-grid"><span>Financial institution<strong>{identity.institutionName}</strong></span><span>Account name<strong>{identity.accountName}</strong></span><span>Account holder name<strong>{identity.accountHolderName}</strong></span><span>Account number<strong>{identity.accountNumber}</strong></span><span>Currency<strong>{currency}</strong></span><span>Credit limit<strong>{money(card.credit_limit, currency)}</strong></span><span>Available credit<strong>{money(card.available_credit, currency)}</strong></span><span>Statement day<strong>Day {card.statement_day ?? '—'}</strong></span><span>Due day<strong>Day {card.due_day ?? '—'}</strong></span><span>Next closing date<strong>{calendarDate(card.next_closing_date)}</strong></span><span>Next due amount<strong>{money(card.next_due_amount, currency)}</strong></span></div></section>}
      {detailTab === 'manage' && <section className="panel card-manage-panel"><div className="panel-head"><div><h2>Manage card</h2><p>Account controls remain protected by the accounting backend</p></div></div><div className="card-manage-list"><div><span className="payment-planner-icon"><CalendarDays size={18}/></span><span><strong>Billing schedule</strong><small>Statement day {card.statement_day ?? '—'} · Due day {card.due_day ?? '—'}</small></span></div><div><span className="payment-planner-icon"><ShieldCheck size={18}/></span><span><strong>Payment protection</strong><small>Payments require confirmation and an idempotency key.</small></span></div></div></section>}

      <aside className="panel payment-planner card-specific-payment-retired" id="card-payment"><div className="payment-planner-head"><span className="payment-planner-icon"><Banknote size={21}/></span><div><p className="eyebrow">CARD PAYMENT</p><h2>Make a payment</h2></div></div><p className="payment-planner-copy">Choose where the money comes from and how it should be applied. Payments post to the ledger immediately.</p>
        {paymentError && <div className="payment-form-error" role="alert"><CircleHelp size={15}/><span>{paymentError}</span><button onClick={() => setPaymentError('')} aria-label="Dismiss"><X size={14}/></button></div>}
        {optionsLoading ? <div className="payment-options-loading"><RefreshCw className="spin" size={16}/>Loading payment options…</div> : <div className="payment-planner-form">
          <label>Apply payment<select value={selectedStatementId} onChange={event => { const nextId = event.target.value; const statement = statements.find(item => String(item.id) === String(nextId)); setSelectedStatementId(nextId); setPaymentAmount(String(statement?.balance_due ?? card.amount_due ?? '')); }}><option value="">Oldest unpaid statements first</option>{statements.filter(statement => Number(statement.balance_due || 0) > 0).map(statement => <option key={statement.id} value={statement.id}>{statement.number} · {money(statement.balance_due, currency)} due</option>)}</select></label>
          <label className="payment-amount-field">Payment amount<input className="payment-amount-input" type="number" min="0.01" step="0.01" value={paymentAmount} onChange={event => setPaymentAmount(event.target.value)} placeholder="0.00" required/><small className="amount-helper">The backend determines partial, paid in full, or overpayment.</small></label>
          <label>Payment method<select value={paymentMethodId} onChange={event => { setPaymentMethodId(event.target.value); setFundingAccountId(''); }} required><option value="">Select payment method first</option>{paymentMethods.map(method => <option key={method.id} value={method.id}>{method.name}</option>)}</select></label>
          <label>Pay from<select value={fundingAccountId} onChange={event => setFundingAccountId(event.target.value)} disabled={!paymentMethodId || fundingAccountsLoading} required><option value="">{!paymentMethodId ? 'Choose payment method first' : fundingAccountsLoading ? 'Loading applicable accounts…' : 'Select financial account'}</option>{compatibleFundingAccounts.map(account => <FundingAccountOption key={account.id} account={account}/>)}</select>{paymentMethodId && !fundingAccountsLoading && compatibleFundingAccounts.length === 0 && <small className="amount-helper">No active financial accounts are available for this method and branch.</small>}</label>
          <label>Payment date<input type="date" value={paymentDate} onChange={event => setPaymentDate(event.target.value)} required/></label>
          <label>Reference <small>Optional</small><input value={reference} onChange={event => setReference(event.target.value)} placeholder="e.g. BANK-SETTLEMENT-1"/></label>
          <label>Memo <small>Optional</small><textarea value={memo} onChange={event => setMemo(event.target.value)} rows="2" placeholder="Credit-card statement payment"/></label>
        </div>}
        <div className="payment-preview"><span>Payment amount</span><strong>{money(suggestedAmount, currency)}</strong><div className={`payment-mode-preview ${paymentMode}`}><b>{paymentModeLabels[paymentMode]}</b><small>{paymentMode === 'partial' ? `${money(Math.max(0, paymentBasis - suggestedAmount), currency)} will remain due` : paymentMode === 'overpayment' ? `${money(Math.max(0, suggestedAmount - paymentBasis), currency)} becomes card credit` : 'This clears the selected balance'}</small></div><small>{selectedStatement ? selectedStatement.number : 'Automatically allocate oldest balance first'}</small></div>
        <button className="primary-button wide" disabled={!paymentReady || optionsLoading || fundingAccountsLoading} onClick={() => { setPaymentError(''); setConfirmationOpen(true); }}><ShieldCheck size={15}/>Review payment</button><p className="payment-api-note">You will confirm before this payment is posted.</p>
      </aside>
    </section>
    {confirmationOpen && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !submittingPayment && setConfirmationOpen(false)}><form className="modal credit-payment-confirm" onSubmit={submitCreditCardPayment}><div className="modal-head"><div><p className="eyebrow">CONFIRM CARD PAYMENT</p><h2>Post {money(suggestedAmount, currency)}?</h2></div><button type="button" className="icon-button" onClick={() => setConfirmationOpen(false)} disabled={submittingPayment}><X size={19}/></button></div><p className="modal-intro">This immediately moves funds, posts the journal entry, and updates the card balance.</p><div className="payment-confirm-summary"><div><span>Payment type</span><strong className={paymentMode}>{paymentModeLabels[paymentMode]}</strong></div><div><span>Card</span><strong>{card.name}</strong></div><div><span>Allocation</span><strong>{selectedStatement?.number || 'Oldest unpaid first'}</strong></div><div><span>From</span><strong>{selectedFundingAccount?.name || '—'}</strong></div><div><span>Method</span><strong>{selectedPaymentMethod?.name || '—'}</strong></div><div><span>Payment date</span><strong>{calendarDate(paymentDate)}</strong></div><div><span>Amount due before</span><strong>{money(paymentBasis, currency)}</strong></div></div>{paymentMode === 'overpayment' && <div className="overpayment-notice"><CircleHelp size={16}/><span><strong>{money(suggestedAmount - paymentBasis, currency)} overpayment</strong> will pay the next open statement first; any remainder becomes card credit.</span></div>}<div className="modal-actions"><button type="button" className="text-button" onClick={() => setConfirmationOpen(false)} disabled={submittingPayment}>Go back</button><button type="submit" className="primary-button" disabled={submittingPayment}>{submittingPayment ? <><RefreshCw className="spin" size={15}/>Posting…</> : <><Check size={15}/>Post payment</>}</button></div></form></div>}
    {paymentResult && <div className="modal-backdrop"><div className="modal payment-success-modal"><div className="success-icon"><Check size={28}/></div><p className="eyebrow">PAYMENT POSTED</p><h2>{money(paymentResult.amount, currency)}</h2><span className={`payment-result-mode ${paymentResult.payment_mode}`}>{paymentModeLabels[paymentResult.payment_mode] || humanize(paymentResult.payment_mode)}</span><p>{paymentResult.payment?.id ? recordDisplayId('PAY', paymentResult.payment.id, paymentResult.payment.payment_date || paymentResult.payment.created_at) : 'The payment'} was posted successfully. The card now has {money(paymentResult.amount_due_after, currency)} remaining due.</p><div className="payment-result-breakdown"><span>Selected statement<strong>{money(paymentResult.allocated_amount, currency)}</strong></span><span>Carried forward<strong>{money(paymentResult.carried_forward_amount, currency)}</strong></span><span>Unapplied credit<strong>{money(paymentResult.unapplied_credit_amount, currency)}</strong></span></div><button className="primary-button wide" onClick={() => { setPaymentResult(null); setRefreshVersion(version => version + 1); }}>Done</button></div></div>}
  </main>;
}

function CreditCardAdjustmentsPage({ cardId, onBack }) {
  const today = useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const asOf = useMemo(() => new URLSearchParams(window.location.search).get('as_of') || today, [today]);
  const [card, setCard] = useState(null);
  const [adjustments, setAdjustments] = useState([]);
  const [chartAccounts, setChartAccounts] = useState([]);
  const [chartAccountsLoading, setChartAccountsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [paymentObligationId, setPaymentObligationId] = useState('');
  const [adjustmentAccountId, setAdjustmentAccountId] = useState('');
  const [actualAmountDue, setActualAmountDue] = useState('');
  const [adjustmentDate, setAdjustmentDate] = useState(today);
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdAdjustment, setCreatedAdjustment] = useState(null);
  const [auditAdjustment, setAuditAdjustment] = useState(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    Promise.all([
      accountingApi.creditCard(cardId, `?as_of=${encodeURIComponent(asOf)}`),
      accountingApi.creditCardAdjustments(cardId),
    ]).then(([cardResponse, adjustmentResponse]) => {
      if (!current) return;
      const cardRecord = cardResponse?.data || cardResponse;
      const adjustmentRecords = Array.isArray(adjustmentResponse) ? adjustmentResponse : adjustmentResponse?.data || adjustmentResponse?.adjustments || [];
      setCard(cardRecord);
      setAdjustments(adjustmentRecords);
    }).catch(requestError => current && setError(requestError.message || 'Credit-card adjustments could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [asOf, cardId, refreshVersion]);

  useEffect(() => {
    if (!card) return;
    let current = true;
    setChartAccountsLoading(true);
    loadActiveChartAccounts()
      .then(records => current && setChartAccounts(adjustmentLedgerAccounts(records.filter(item => String(item.id) !== String(card.chart_account_id)))))
      .catch(requestError => current && setError(requestError.message || 'Adjustment ledger accounts could not be loaded.'))
      .finally(() => current && setChartAccountsLoading(false));
    return () => { current = false; };
  }, [card]);

  const obligationOptions = useMemo(() => {
    if (!card) return [];
    const records = [...(card.unpaid_statements || []), ...(card.statement_history || [])];
    const seen = new Set();
    return records.map(statement => ({
      ...statement,
      obligationId: statement.payment_obligation_id || statement.obligation_id || statement.id,
    })).filter(statement => {
      const key = String(statement.obligationId);
      if (!statement.obligationId || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [card]);

  useEffect(() => {
    if (!card || paymentObligationId) return;
    const first = obligationOptions.find(item => Number(item.balance_due || 0) > 0) || obligationOptions[0];
    if (first) setPaymentObligationId(String(first.obligationId));
  }, [card, obligationOptions, paymentObligationId]);

  const selectedObligation = obligationOptions.find(item => String(item.obligationId) === String(paymentObligationId));
  const expectedAmount = Number(selectedObligation?.balance_due ?? selectedObligation?.amount_due ?? card?.amount_due ?? 0);

  useEffect(() => {
    if (!card) return;
    setActualAmountDue(String(expectedAmount));
  }, [card, expectedAmount, paymentObligationId]);

  const currency = card?.currency || 'PHP';
  const adjustmentAmount = Number(actualAmountDue || 0) - expectedAmount;
  const adjustmentDirection = adjustmentAmount > 0 ? 'Increase liability' : adjustmentAmount < 0 ? 'Reduce liability' : 'No adjustment';
  const selectedAdjustmentAccount = chartAccounts.find(item => item.choiceKey === adjustmentAccountId);
  const canSubmit = Boolean(paymentObligationId && adjustmentAccountId && adjustmentDate && reason.trim() && Number(actualAmountDue) >= 0 && Math.abs(adjustmentAmount) >= .005);

  const submitAdjustment = async event => {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await accountingApi.createCreditCardAdjustment(cardId, {
        payment_obligation_id: Number(paymentObligationId),
        adjustment_account_id: Number(selectedAdjustmentAccount.id),
        actual_amount_due: Number(actualAmountDue),
        adjustment_date: adjustmentDate,
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        reason: reason.trim(),
      });
      setCreatedAdjustment(response?.data || response);
      setConfirmOpen(false);
      setReason('');
      setReference('');
      setAdjustmentAccountId('');
      setRefreshVersion(version => version + 1);
    } catch (requestError) {
      const validationMessage = requestError.details && Object.values(requestError.details).flat()[0];
      setError(validationMessage || requestError.message || 'The adjustment could not be posted.');
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const openAudit = async adjustment => {
    setAuditLoading(true);
    setError('');
    try {
      const response = await accountingApi.creditCardAdjustment(cardId, adjustment.id);
      setAuditAdjustment(response?.data || response);
    } catch (requestError) {
      setError(requestError.message || 'Adjustment details could not be loaded.');
    } finally {
      setAuditLoading(false);
    }
  };

  const voidAdjustment = async event => {
    event.preventDefault();
    if (!voidTarget || !voidReason.trim()) return;
    setVoiding(true);
    setError('');
    try {
      await accountingApi.voidCreditCardAdjustment(cardId, voidTarget.id, voidReason.trim());
      setVoidTarget(null);
      setVoidReason('');
      setAuditAdjustment(null);
      setRefreshVersion(version => version + 1);
    } catch (requestError) {
      const validationMessage = requestError.details && Object.values(requestError.details).flat()[0];
      setError(validationMessage || requestError.message || 'The adjustment could not be voided.');
    } finally {
      setVoiding(false);
    }
  };

  if (loading) return <main className="content inner-page"><AppLink href={pagePath('credit-cards', cardId, { asOf })} className="back-button"><ArrowLeft size={16}/>Credit card details</AppLink><section className="panel account-state"><RefreshCw className="spin" size={22}/><h2>Loading adjustments…</h2><p>Fetching the card balance and adjustment audit trail.</p></section></main>;
  if (!card) return <main className="content inner-page"><AppLink href={pagePath('credit-cards', cardId, { asOf })} className="back-button"><ArrowLeft size={16}/>Credit card details</AppLink><section className="panel account-state error-state"><CircleHelp size={24}/><h2>Adjustment page could not be loaded</h2><p>{error || 'Credit card not found.'}</p></section></main>;

  return <main className="content inner-page credit-adjustments-page">
    <div className="credit-adjustment-pagebar"><AppLink href={pagePath('credit-cards', cardId, { asOf })} className="back-button"><ArrowLeft size={16}/>Credit card details</AppLink><div><p className="eyebrow">CREDIT CARD CONTROL</p><h1>Balance and due adjustments</h1><p>Reconcile the portal with the card issuer's actual statement.</p></div><button className="secondary-button" onClick={() => setRefreshVersion(version => version + 1)}><RefreshCw size={15}/>Refresh</button></div>
    {error && <div className="payment-form-error adjustment-page-error" role="alert"><CircleHelp size={15}/><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss"><X size={14}/></button></div>}
    <section className="adjustment-context panel">
      <div><span>Credit card</span><strong>{card.name}</strong><small>{creditCardIdentity(card).accountNumber}</small></div>
      <div><span>Portal amount due</span><strong>{money(card.amount_due, currency)}</strong><small>As of {calendarDate(asOf)}</small></div>
      <div><span>Outstanding balance</span><strong>{money(card.outstanding_balance, currency)}</strong><small>{money(card.available_credit, currency)} available credit</small></div>
      <div><span>Posted adjustments</span><strong>{adjustments.length}</strong><small>Complete audit history below</small></div>
    </section>

    <section className="adjustment-workspace">
      <form className="panel adjustment-form" onSubmit={event => { event.preventDefault(); if (canSubmit) setConfirmOpen(true); }}>
        <div className="panel-head"><div><h2>Match the actual statement</h2><p>Only the difference is posted to the ledger.</p></div><span className="adjustment-form-icon"><SlidersHorizontal size={19}/></span></div>
        <div className="adjustment-form-fields">
          {obligationOptions.length > 0 ? <label>Statement / obligation<select value={paymentObligationId} onChange={event => setPaymentObligationId(event.target.value)} required><option value="">Select statement</option>{obligationOptions.map(item => <option key={item.obligationId} value={item.obligationId}>{item.number || `Obligation ${item.obligationId}`} · {money(item.balance_due ?? item.amount_due, currency)} expected</option>)}</select></label> : <label>Payment obligation ID<input type="number" min="1" value={paymentObligationId} onChange={event => setPaymentObligationId(event.target.value)} placeholder="Enter the statement obligation ID" required/><small>The card API did not return statement options, so enter the obligation ID directly.</small></label>}
          <label>Adjustment reason<select value={adjustmentAccountId} onChange={event => setAdjustmentAccountId(event.target.value)} disabled={chartAccountsLoading || chartAccounts.length === 0} required><option value="">{chartAccountsLoading ? 'Loading adjustment reasons…' : chartAccounts.length ? 'Select why the amount due differs' : 'No applicable ledger accounts found'}</option>{chartAccounts.map(item => <option key={item.choiceKey} value={item.choiceKey}>{item.choiceLabel}</option>)}</select><small>{!chartAccountsLoading && chartAccounts.length === 0 ? 'Add an active Owner Equity or General Expense leaf account.' : 'The correct ledger account is selected automatically.'}</small></label>
          <label>Actual amount due<input type="number" min="0" step="0.01" value={actualAmountDue} onChange={event => setActualAmountDue(event.target.value)} required/></label>
          <label>Adjustment date<input type="date" value={adjustmentDate} onChange={event => setAdjustmentDate(event.target.value)} required/></label>
          <label>Reference <small>Optional</small><input value={reference} onChange={event => setReference(event.target.value)} placeholder="e.g. BDO-AMEX-SOA-2026-10"/></label>
          <label className="adjustment-reason">Reason<textarea rows="3" value={reason} onChange={event => setReason(event.target.value)} placeholder="Explain why the issuer amount differs from the portal" required/></label>
        </div>
        <button className="primary-button wide" disabled={!canSubmit}><ShieldCheck size={15}/>Review adjustment</button>
      </form>
      <aside className={`adjustment-preview ${adjustmentAmount > 0 ? 'increase' : adjustmentAmount < 0 ? 'decrease' : ''}`}>
        <span>Adjustment preview</span><h2>{money(Math.abs(adjustmentAmount), currency)}</h2><strong>{adjustmentDirection}</strong>
        <dl><div><dt>Portal expects</dt><dd>{money(expectedAmount, currency)}</dd></div><div><dt>Actual statement</dt><dd>{money(actualAmountDue, currency)}</dd></div><div><dt>Difference posted</dt><dd>{adjustmentAmount > 0 ? '+' : adjustmentAmount < 0 ? '−' : ''}{money(Math.abs(adjustmentAmount), currency)}</dd></div></dl>
        <p>{adjustmentAmount > 0 ? 'The card liability will increase.' : adjustmentAmount < 0 ? 'The card liability will decrease.' : 'Enter a different actual amount to create an adjustment.'}</p>
      </aside>
    </section>

    <section className="panel adjustment-history-panel"><div className="panel-head"><div><h2>Adjustment history</h2><p>Posted corrections and their journal audit trail</p></div><span className="transaction-count">{adjustments.length} records</span></div>
      {adjustments.length === 0 ? <div className="transaction-state"><SlidersHorizontal size={21}/><strong>No adjustments posted</strong><span>Corrections will appear here after they are posted.</span></div> : <div className="adjustment-history-list">{adjustments.map(adjustment => {
        const isVoided = Boolean(adjustment.voided_at || String(adjustment.status || '').toLowerCase() === 'voided');
        const amount = Number(adjustment.adjustment_amount ?? adjustment.amount ?? 0);
        return <article className="adjustment-history-row" key={adjustment.id}><div><span className={`history-status ${isVoided ? 'voided' : 'posted'}`}>{isVoided ? 'Voided' : humanize(adjustment.direction || adjustment.status || 'Posted')}</span><strong>{money(Math.abs(amount), currency)}</strong><small>{calendarDate(adjustment.adjustment_date || adjustment.date || adjustment.created_at)}</small></div><div><span>Expected before</span><strong>{money(adjustment.expected_amount_due_before, currency)}</strong><small>{money(adjustment.paid_amount_before, currency)} paid before</small></div><div><span>Actual amount due</span><strong>{money(adjustment.actual_amount_due, currency)}</strong><small>{adjustment.reference || 'No reference'}</small></div><div><span>Reason</span><strong>{adjustment.reason || '—'}</strong><small>{adjustment.adjustment_account?.name || adjustment.chart_account?.name || `Account ${adjustment.adjustment_account_id || '—'}`}</small></div><div className="adjustment-row-actions"><button type="button" onClick={() => openAudit(adjustment)} disabled={auditLoading}>View audit</button>{!isVoided && <button type="button" className="void-link global-void-button" onClick={() => { setVoidTarget(adjustment); setVoidReason(''); }}><RotateCcw size={13}/>Void</button>}</div></article>;
      })}</div>}
    </section>

    {confirmOpen && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !submitting && setConfirmOpen(false)}><form className="modal adjustment-confirm-modal" onSubmit={submitAdjustment}><div className="modal-head"><div><p className="eyebrow">CONFIRM ADJUSTMENT</p><h2>Post {money(Math.abs(adjustmentAmount), currency)}?</h2></div><button type="button" className="icon-button" onClick={() => setConfirmOpen(false)} disabled={submitting}><X size={19}/></button></div><p className="modal-intro">This posts a journal entry and changes the card liability. It cannot be edited after posting; an incorrect entry must be voided.</p><div className="payment-confirm-summary"><div><span>Direction</span><strong>{adjustmentDirection}</strong></div><div><span>Expected due</span><strong>{money(expectedAmount, currency)}</strong></div><div><span>Actual due</span><strong>{money(actualAmountDue, currency)}</strong></div><div><span>Adjustment account</span><strong>{selectedAdjustmentAccount ? `${selectedAdjustmentAccount.code || ''} ${selectedAdjustmentAccount.name}`.trim() : '—'}</strong></div><div><span>Reference</span><strong>{reference || '—'}</strong></div><div><span>Date</span><strong>{calendarDate(adjustmentDate)}</strong></div></div><div className="modal-actions"><button type="button" className="text-button" onClick={() => setConfirmOpen(false)} disabled={submitting}>Go back</button><button type="submit" className="primary-button" disabled={submitting}>{submitting ? <><RefreshCw className="spin" size={15}/>Posting…</> : <><Check size={15}/>Post adjustment</>}</button></div></form></div>}

    {createdAdjustment && <div className="modal-backdrop"><div className="modal payment-success-modal"><div className="success-icon"><Check size={28}/></div><p className="eyebrow">ADJUSTMENT POSTED</p><h2>{money(Math.abs(Number(createdAdjustment.adjustment_amount ?? adjustmentAmount)), currency)}</h2><p>The difference was posted to the card and its journal transaction is now part of the audit trail.</p><div className="payment-result-breakdown"><span>Expected before<strong>{money(createdAdjustment.expected_amount_due_before ?? expectedAmount, currency)}</strong></span><span>Actual due<strong>{money(createdAdjustment.actual_amount_due ?? actualAmountDue, currency)}</strong></span></div><button className="primary-button wide" onClick={() => setCreatedAdjustment(null)}>Done</button></div></div>}

    {auditAdjustment && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && setAuditAdjustment(null)}><div className="modal adjustment-audit-modal"><div className="modal-head"><div><p className="eyebrow">ADJUSTMENT AUDIT</p><h2>{auditAdjustment.reference || `Adjustment ${auditAdjustment.id}`}</h2></div><button className="icon-button" onClick={() => setAuditAdjustment(null)}><X size={19}/></button></div><div className="audit-detail-grid"><span>Expected before<strong>{money(auditAdjustment.expected_amount_due_before, currency)}</strong></span><span>Paid before<strong>{money(auditAdjustment.paid_amount_before, currency)}</strong></span><span>Actual due<strong>{money(auditAdjustment.actual_amount_due, currency)}</strong></span><span>Adjustment<strong>{money(Math.abs(Number(auditAdjustment.adjustment_amount ?? auditAdjustment.amount)), currency)}</strong></span><span>Direction<strong>{humanize(auditAdjustment.direction || 'Adjustment')}</strong></span><span>Posting date<strong>{calendarDate(auditAdjustment.adjustment_date || auditAdjustment.created_at)}</strong></span><span>Statement<strong>{auditAdjustment.payment_obligation?.number || auditAdjustment.statement?.number || auditAdjustment.payment_obligation_id || '—'}</strong></span><span>Adjustment account<strong>{auditAdjustment.adjustment_account?.name || auditAdjustment.chart_account?.name || auditAdjustment.adjustment_account_id || '—'}</strong></span><span>Journal<strong>{auditAdjustment.journal_entry?.number || auditAdjustment.journal?.number || '—'}</strong></span><span>Created by<strong>{auditAdjustment.creator?.name || auditAdjustment.created_by?.name || '—'}</strong></span><span>Posted by<strong>{auditAdjustment.posted_by?.name || '—'}</strong></span><span>Status<strong>{humanize(auditAdjustment.status || (auditAdjustment.voided_at ? 'voided' : 'posted'))}</strong></span></div><div className="audit-reason"><span>Reason</span><p>{auditAdjustment.reason || '—'}</p></div>{(auditAdjustment.journal_entry?.lines || auditAdjustment.journal_lines || []).length > 0 && <div className="journal-lines"><h3>Journal lines</h3>{(auditAdjustment.journal_entry?.lines || auditAdjustment.journal_lines).map((line, index) => <div key={line.id || index}><span>{line.account?.name || line.chart_account?.name || line.account_name || `Line ${index + 1}`}</span><strong>Debit {money(line.debit, currency)}</strong><strong>Credit {money(line.credit, currency)}</strong></div>)}</div>}</div></div>}

    {voidTarget && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !voiding && setVoidTarget(null)}><form className="modal confirmation-modal" onSubmit={voidAdjustment}><div className="modal-head"><div><p className="eyebrow">VOID ADJUSTMENT</p><h2>Reverse this journal entry?</h2></div><button type="button" className="icon-button" onClick={() => setVoidTarget(null)} disabled={voiding}><X size={19}/></button></div><p className="modal-intro">Voiding preserves the original record and posts the appropriate reversal.</p><label className="void-reason-field">Reason<textarea rows="3" value={voidReason} onChange={event => setVoidReason(event.target.value)} placeholder="Why is this adjustment being voided?" required/></label><div className="modal-actions"><button type="button" className="text-button" onClick={() => setVoidTarget(null)} disabled={voiding}>Cancel</button><button type="submit" className="primary-button danger-button" disabled={voiding || !voidReason.trim()}>{voiding ? <><RefreshCw className="spin" size={15}/>Voiding…</> : 'Void adjustment'}</button></div></form></div>}
  </main>;
}

const loanToday = () => localIsoDate(new Date());

function loanDueNotice(dueDate, asOfDate = loanToday()) {
  if (!dueDate) return { className: '', label: 'Schedule complete' };
  const due = new Date(`${dueDate}T00:00:00`);
  const asOf = new Date(`${asOfDate}T00:00:00`);
  const days = Math.round((due.getTime() - asOf.getTime()) / 86400000);
  if (days < 0) return { className: 'overdue', label: `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} overdue` };
  if (days === 0) return { className: 'urgent', label: 'Due today' };
  if (days === 1) return { className: 'urgent', label: 'Due tomorrow' };
  if (days <= 3) return { className: 'urgent', label: `Due in ${days} days` };
  if (days <= 7) return { className: 'due-soon', label: `Due in ${days} days` };
  return { className: '', label: 'Scheduled payment' };
}

function nextMonthDate(value) {
  const date = new Date(`${value || loanToday()}T00:00:00`);
  date.setMonth(date.getMonth() + 1);
  return localIsoDate(date);
}

function loanParty(loan = {}) {
  const account = loan.financial_account || loan.financialAccount || {};
  return loan.borrower_name || loan.user_account?.name || loan.userAccount?.name || account.user_account?.name || account.userAccount?.name || loan.party || loan.counterparty?.name || loan.party_name || 'Unnamed borrower';
}

function loanAccount(loan = {}) {
  const account = loan.financial_account || loan.financialAccount || {};
  const institution = loan.financial_institution || loan.financialInstitution || {};
  return institution.name || loan.financial_institution_name || account.name || account.account_name || (loan.borrower_type === 'company' ? 'External lender' : 'No financial institution');
}

function loanUserAccountName(loan = {}) {
  const account = loan.financial_account || loan.financialAccount || {};
  const userAccount = loan.user_account || loan.userAccount || account.user_account || account.userAccount || {};
  return loan.user_account_name || loan.userAccountName || userAccount.name || userAccount.display_name || userAccount.username || account.user_account_name || '';
}

function loanInstallmentSummary(loan = {}) {
  const installment = loan.next_installment || loan.nextInstallment || loan.upcoming_installment || loan.upcomingInstallment || loan.next_due || loan.nextDue || {};
  const total = Number(
    installment.term_months
    ?? installment.total_installments
    ?? loan.term_months
    ?? loan.installments_count
    ?? loan.total_installments
    ?? loan.schedule_count
    ?? 0,
  );
  let number = Number(
    installment.installment_number
    ?? installment.number
    ?? loan.next_installment_number
    ?? loan.current_installment_number
    ?? loan.installment_number
    ?? 0,
  );
  if (!number && loan.paid_installments_count != null) number = Number(loan.paid_installments_count) + 1;
  if (!number && loan.completed_installments_count != null) number = Number(loan.completed_installments_count) + 1;
  if (!number && loan.first_due_date && loan.next_due_date) {
    const first = new Date(`${loan.first_due_date}T00:00:00`);
    const next = new Date(`${loan.next_due_date}T00:00:00`);
    number = ((next.getFullYear() - first.getFullYear()) * 12) + next.getMonth() - first.getMonth() + 1;
  }
  if (['paid', 'settled', 'completed'].includes(String(loan.status || '').toLowerCase()) && total) number = total;
  if (total) number = Math.min(total, Math.max(1, number || 1));

  return {
    number: number || null,
    total: total || null,
    complete: ['paid', 'settled', 'completed'].includes(String(loan.status || '').toLowerCase()),
  };
}

function loanErrorMessage(error, fallback) {
  const details = error?.details;
  const first = details && Object.values(details).flat()[0];
  return first || error?.message || fallback;
}

const fallbackLoanBorrowerOptions = [
  { value: 'company', label: 'External person / company', accounts: [] },
  { value: 'bank', label: 'Bank', accounts: [] },
  { value: 'credit_card', label: 'Credit card', accounts: [] },
];

function isLoanFinancialAccount(account) {
  const type = String(account.kind || account.account_type || account.category || account.type || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  return ['cash', 'bank', 'bank_account', 'checking', 'checking_account', 'credit_card'].includes(type);
}

function loanAccountUserId(account = {}) {
  return account.user_account?.id || account.userAccount?.id || account.account_holder || account.user_account_id || null;
}

function NewLoanModal({ close, onCreated }) {
  const today = loanToday();
  const [form, setForm] = useState({
    borrower_type: 'company', financial_institution_id: '', user_account_choice_id: '', direction: 'borrowed', party_name: '', financial_account_id: '',
    first_due_date: nextMonthDate(today), currency: 'PHP', principal_amount: '',
    total_interest_amount: '', term_months: '12', notes: '',
  });
  const [financialInstitutions, setFinancialInstitutions] = useState([]);
  const [userAccounts, setUserAccounts] = useState([]);
  const [borrowerOptions, setBorrowerOptions] = useState(fallbackLoanBorrowerOptions);
  const [loadingChoices, setLoadingChoices] = useState(true);
  const [loadingUserAccounts, setLoadingUserAccounts] = useState(true);
  const [loadingBorrowers, setLoadingBorrowers] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    Promise.allSettled([
      loadFinancialInstitutions('?type=bank&active=1'),
      accountingApi.userAccountList().then(apiRecords),
    ]).then(([institutionResult, userAccountResult]) => {
      if (!current) return;
      if (institutionResult.status === 'fulfilled') setFinancialInstitutions(institutionResult.value);
      if (userAccountResult.status === 'fulfilled') setUserAccounts(userAccountResult.value);
      const failedRequest = [institutionResult, userAccountResult].find(result => result.status === 'rejected');
      if (failedRequest) setError(loanErrorMessage(failedRequest.reason, 'Loan choices could not be loaded. Please try again.'));
    }).finally(() => {
      if (!current) return;
      setLoadingChoices(false);
      setLoadingUserAccounts(false);
    });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (form.currency.length !== 3) return;
    let current = true;
    setLoadingBorrowers(true);
    accountingApi.loanCreationOptions(form.currency)
      .then(response => {
        if (!current) return;
        const returnedOptions = (response?.borrower_types || [])
          .filter(option => ['company', 'bank', 'credit_card'].includes(option.value));
        const options = fallbackLoanBorrowerOptions.map(fallback => {
          const returned = returnedOptions.find(option => option.value === fallback.value);
          return returned ? { ...fallback, ...returned, label: fallback.label } : fallback;
        });
        setBorrowerOptions(options);
        setForm(existing => {
          const selectedType = options.find(option => option.value === existing.borrower_type);
          const needsFinancialAccount = selectedType?.requires_financial_account
            ?? existing.borrower_type === 'credit_card';
          const accountIsValid = !needsFinancialAccount || selectedType?.accounts?.some(account => String(account.id) === String(existing.financial_account_id));
          return accountIsValid ? existing : { ...existing, user_account_choice_id: '', financial_account_id: '' };
        });
      })
      .catch(requestError => {
        if (!current) return;
        setBorrowerOptions(fallbackLoanBorrowerOptions);
        setError(loanErrorMessage(requestError, 'Borrower choices could not be loaded. Please try again.'));
      })
      .finally(() => current && setLoadingBorrowers(false));
    return () => { current = false; };
  }, [form.currency]);

  const update = (name, value) => setForm(current => ({ ...current, [name]: value }));
  const principal = Number(form.principal_amount || 0);
  const interest = Number(form.total_interest_amount || 0);
  const months = Math.max(1, Number(form.term_months || 1));
  const firstDueDay = form.first_due_date ? Number(form.first_due_date.slice(-2)) : null;
  const total = principal + interest;
  const monthly = total / months;
  const selectedBorrowerOption = borrowerOptions.find(option => option.value === form.borrower_type);
  const borrowerAccounts = selectedBorrowerOption?.accounts || [];
  const isBankLoan = form.borrower_type === 'bank';
  const usesFinancialInstitution = isBankLoan
    ? (selectedBorrowerOption?.requires_financial_institution ?? true)
    : form.borrower_type === 'credit_card';
  const usesUserAccount = isBankLoan
    ? (selectedBorrowerOption?.requires_user_account ?? true)
    : form.borrower_type === 'credit_card';
  const requiresFinancialAccount = selectedBorrowerOption?.requires_financial_account
    ?? form.borrower_type === 'credit_card';
  const userAccountChoices = userAccounts;
  const selectedUserAccount = userAccountChoices.find(account => String(account.id) === String(form.user_account_choice_id));
  const chooseBorrowerType = value => setForm(current => ({
    ...current,
    borrower_type: value,
    financial_institution_id: '',
    user_account_choice_id: '',
    financial_account_id: '',
    ...(value === 'company' ? {} : { party_name: '' }),
  }));
  const chooseUserAccount = value => {
    const account = requiresFinancialAccount
      ? borrowerAccounts.find(item => String(loanAccountUserId(item)) === String(value))
      : null;
    setForm(current => ({ ...current, user_account_choice_id: value, financial_account_id: account?.id || '', currency: account?.currency || current.currency }));
  };
  const chooseFinancialInstitution = value => setForm(current => ({ ...current, financial_institution_id: value, user_account_choice_id: '', financial_account_id: '' }));
  const lenderDescription = form.borrower_type === 'company'
    ? 'Enter the external person or company lending money to the business.'
    : isBankLoan
      ? 'Select the lending institution and the user account taking the loan.'
      : 'Select the card issuer and its linked financial account.';

  const submit = async event => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    if (requiresFinancialAccount && !form.financial_account_id) {
      setError('The selected user account does not have an associated financial account for this loan type.');
      setSubmitting(false);
      return;
    }
    const payload = {
      borrower_type: form.borrower_type,
      direction: form.direction,
      start_date: today,
      first_due_date: form.first_due_date,
      currency: form.currency,
      principal_amount: Number(form.principal_amount),
      total_interest: Number(form.total_interest_amount || 0),
      term_months: Number(form.term_months),
      notes: form.notes || null,
    };
    if (form.borrower_type === 'company') payload.party_name = form.party_name.trim();
    if (isBankLoan) {
      payload.financial_institution_id = Number(form.financial_institution_id);
      payload.user_account_id = Number(form.user_account_choice_id);
    }
    if (requiresFinancialAccount) payload.financial_account_id = Number(form.financial_account_id);
    try {
      const created = await accountingApi.createLoan(payload);
      onCreated(created);
    } catch (requestError) {
      setError(loanErrorMessage(requestError, 'The loan could not be created.'));
    } finally { setSubmitting(false); }
  };

  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && close()}>
    <section className="modal loan-modal" role="dialog" aria-modal="true" aria-labelledby="new-loan-title">
      <div className="modal-head"><div><p className="eyebrow">NEW BORROWING</p><h2 id="new-loan-title">Create a loan</h2><p>Record money borrowed, its lender, interest, and repayment term.</p></div><button className="icon-button" onClick={close} aria-label="Close"><X size={18}/></button></div>
      <form onSubmit={submit}>
        <div className="loan-borrower-selector"><label>Lender type<select value={form.borrower_type} onChange={event => chooseBorrowerType(event.target.value)} disabled={loadingBorrowers}>{borrowerOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><p>{lenderDescription}</p></div>
        <div className="loan-form-grid">
          {form.borrower_type === 'company' && <label className="span-2">Lender — person or company
            <input value={form.party_name} onChange={event => update('party_name', event.target.value)} placeholder="Enter the lender's name" required/>
          </label>}
          {usesFinancialInstitution && <label className="span-2">Financial institution<select value={form.financial_institution_id} onChange={event => chooseFinancialInstitution(event.target.value)} required disabled={loadingChoices}><option value="">{loadingChoices ? 'Loading financial institutions…' : 'Select a financial institution'}</option>{financialInstitutions.map(institution => <option key={institution.id} value={institution.id}>{institution.name}</option>)}</select><small className="account-field-help">Select the institution lending the money.</small></label>}
          {usesUserAccount && form.financial_institution_id && <label className="span-2">User account<select value={form.user_account_choice_id} onChange={event => chooseUserAccount(event.target.value)} required disabled={loadingUserAccounts}><option value="">{loadingUserAccounts ? 'Loading user accounts…' : userAccountChoices.length ? 'Select a user account' : 'No user accounts available'}</option>{userAccountChoices.map(account => <option key={account.id} value={account.id}>{account.name || account.display_name || `User account ${account.id}`}</option>)}</select><small className="account-field-help">{selectedUserAccount ? `Selected user account: ${selectedUserAccount.name || selectedUserAccount.display_name || `User account ${selectedUserAccount.id}`}` : 'All user accounts are loaded from the user-account list.'}</small></label>}
          <label>Principal amount<input type="number" min="0.01" step="0.0001" value={form.principal_amount} onChange={event => update('principal_amount', event.target.value)} placeholder="e.g. 1,000,000" required/></label>
          <label>Total fixed interest<input type="number" min="0" step="0.0001" value={form.total_interest_amount} onChange={event => update('total_interest_amount', event.target.value)} placeholder="e.g. 200,000"/></label>
          <label className="span-2">First due date<input type="date" min={today} value={form.first_due_date} onChange={event => update('first_due_date', event.target.value)} required/><small className="account-field-help">{firstDueDay ? `Following installments will use day ${firstDueDay} of each month.` : 'This date sets the monthly payment day.'}</small></label>
          <label>Term in months<input type="number" min="1" max="600" value={form.term_months} onChange={event => update('term_months', event.target.value)} required/></label>
          <label>Currency<input value={form.currency} maxLength="3" onChange={event => update('currency', event.target.value.toUpperCase())} required/></label>
          <label className="span-2">Notes<textarea rows="3" value={form.notes} onChange={event => update('notes', event.target.value)} placeholder="Optional agreement details"/></label>
        </div>
        <div className="loan-preview"><div><span>Total repayable</span><strong>{money(total, form.currency)}</strong></div><div><span>Estimated monthly installment</span><strong>{money(monthly, form.currency)}</strong><small>{months} monthly payments</small></div></div>
        {error && <div className="loan-message error" role="alert"><CircleHelp size={16}/><span>{error}</span></div>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={close}>Cancel</button><button className="primary-button" disabled={submitting || loadingChoices || loadingBorrowers}>{submitting ? <><RefreshCw className="spin" size={16}/>Creating…</> : <><HandCoins size={16}/>Create loan</>}</button></div>
      </form>
    </section>
  </div>;
}

function LoanPaymentModal({ loan, installment, close, onPaid }) {
  const scheduledRemaining = installment
    ? Number(installment.outstanding_amount ?? Math.max(0, Number(installment.total_due || 0) - Number(installment.paid_amount || 0)))
    : 0;
  const installmentAmount = scheduledRemaining + Number(installment?.overdue_interest_due || 0);
  const [form, setForm] = useState({
    payment_method_id: '',
    financial_account_id: '',
    excess_treatment: '',
    payment_date: loanToday(),
    amount: installmentAmount > 0 ? String(Math.min(installmentAmount, Number(loan.balance_due || installmentAmount))) : '',
    reference: '',
    notes: '',
  });
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [excessTreatments, setExcessTreatments] = useState([]);
  const [paymentAccounts, setPaymentAccounts] = useState([]);
  const [methodsLoading, setMethodsLoading] = useState(true);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setMethodsLoading(true);
    accountingApi.loanPaymentMethods(loan.id)
      .then(response => {
        if (!current) return;
        const root = response?.data && !Array.isArray(response.data) ? response.data : response || {};
        const methods = Array.isArray(response)
          ? response
          : Array.isArray(response?.data)
            ? response.data
            : root.payment_methods || root.methods || [];
        const treatmentRecords = root.excess_treatments || root.excess_treatment_options || root.excess_options || [];
        setPaymentMethods(methods);
        setExcessTreatments(treatmentRecords.map(option => typeof option === 'string'
          ? { value: option, label: humanize(option) }
          : { ...option, value: option.value || option.code, label: option.label || option.name || humanize(option.value || option.code) }));
      })
      .catch(requestError => current && setError(loanErrorMessage(requestError, 'Payment methods could not be loaded.')))
      .finally(() => current && setMethodsLoading(false));
    return () => { current = false; };
  }, [loan.id]);

  useEffect(() => {
    if (!form.payment_method_id) {
      setPaymentAccounts([]);
      return;
    }
    let current = true;
    setAccountsLoading(true);
    setPaymentAccounts([]);
    setError('');
    accountingApi.loanPaymentAccounts(loan.id, form.payment_method_id)
      .then(response => {
        if (!current) return;
        const root = response?.data && !Array.isArray(response.data) ? response.data : response || {};
        const accounts = Array.isArray(root)
          ? root
          : root.accounts || root.financial_accounts || (Array.isArray(response?.data) ? response.data : []);
        setPaymentAccounts(accounts);
      })
      .catch(requestError => current && setError(loanErrorMessage(requestError, 'Compatible payment accounts could not be loaded.')))
      .finally(() => current && setAccountsLoading(false));
    return () => { current = false; };
  }, [form.payment_method_id, loan.id]);
  const treatmentOptions = excessTreatments.length ? excessTreatments : [
    { value: 'overdue_interest', label: 'Overdue interest' },
    { value: 'overpayment', label: 'Overpayment' },
  ];
  const excessAmount = Math.max(0, Number(form.amount || 0) - scheduledRemaining);
  const hasExcess = excessAmount > .00005;
  const selectedTreatment = treatmentOptions.find(option => option.value === form.excess_treatment);
  const createsAutomaticExpense = loan.direction === 'borrowed' && hasExcess && form.excess_treatment === 'overdue_interest';
  const automaticExpense = selectedTreatment?.automatic_expense || selectedTreatment?.expense || {};
  const automaticExpenseType = selectedTreatment?.expense_type_name || selectedTreatment?.expense_type?.name || automaticExpense.type_name || automaticExpense.type?.name || 'Financial expense';
  const automaticExpenseCategory = selectedTreatment?.expense_category_name || selectedTreatment?.expense_category?.name || automaticExpense.category_name || automaticExpense.category?.name || 'Loan interest';
  const automaticExpenseItem = selectedTreatment?.expense_item_name || selectedTreatment?.expense_item?.name || automaticExpense.item_name || automaticExpense.item?.name || 'Borrowed-loan overdue interest';
  const automaticChartAccount = selectedTreatment?.chart_account_name || selectedTreatment?.chart_account?.name || automaticExpense.chart_account_name || automaticExpense.chart_account?.name || 'Selected automatically from expense item';
  const automaticExpenseReference = form.reference || `${recordDisplayId('LOAN', loan.id, loan.start_date || loan.created_at)}${installment ? ` · Installment ${installment.installment_number}` : ''}`;
  const selectedPaymentMethod = paymentMethods.find(method => String(method.id) === String(form.payment_method_id));
  const paymentMethodKey = String(selectedPaymentMethod?.code || selectedPaymentMethod?.slug || selectedPaymentMethod?.type || selectedPaymentMethod?.name || '').toLowerCase();
  const isChequePayment = paymentMethodKey.includes('cheque') || paymentMethodKey.includes('check');
  const paymentAccountLabel = account => {
    const currentBalance = account.current_balance ?? account.currentBalance ?? account.balance;
    return financialAccountOptionLabel(account, {
      includeBalance: !isChequePayment && currentBalance != null,
      balance: 'current',
    });
  };
  const choosePaymentMethod = value => {
    setPaymentAccounts([]);
    setForm(current => ({ ...current, payment_method_id: value, financial_account_id: '' }));
  };
  const submit = async event => {
    event.preventDefault(); setSubmitting(true); setError('');
    if (hasExcess && !form.excess_treatment) {
      setError('Choose how the amount above this installment should be treated.');
      setSubmitting(false);
      return;
    }
    try {
      await accountingApi.createLoanPayment(loan.id, {
        payment_method_id: Number(form.payment_method_id),
        financial_account_id: Number(form.financial_account_id),
        payment_date: form.payment_date,
        amount: Number(form.amount),
        ...(hasExcess ? { excess_treatment: form.excess_treatment } : {}),
        reference: form.reference || null,
        notes: form.notes || null,
      });
      onPaid();
    } catch (requestError) { setError(loanErrorMessage(requestError, 'Payment could not be recorded.')); }
    finally { setSubmitting(false); }
  };
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && close()}>
<section className="modal loan-payment-modal" role="dialog" aria-modal="true">
<div className="modal-head">
<div>
<p className="eyebrow">RECORD PAYMENT</p>
<h2>{loan.direction === 'lent' ? 'Payment received' : 'Payment made'}</h2>
<p>{recordDisplayId('LOAN', loan.id, loan.start_date || loan.created_at)}{installment ? ` · Installment ${installment.installment_number} due ${calendarDate(installment.due_date)}` : ''}</p>
</div>
<button className="icon-button" onClick={close} aria-label="Close">
<X size={18}/>
</button>
</div>
<form onSubmit={submit}>
<div className="loan-payment-scroll">
<div className="loan-form-grid">
<label className="span-2">Payment method<select value={form.payment_method_id} onChange={event => choosePaymentMethod(event.target.value)} required disabled={methodsLoading}>
<option value="">{methodsLoading ? 'Loading payment methods…' : 'Select payment method first'}</option>{paymentMethods.map(method => <option key={method.id} value={method.id}>{method.name}</option>)}</select>
</label><label className="span-2">Financial account<select value={form.financial_account_id} onChange={event => setForm(current => ({ ...current, financial_account_id: event.target.value }))} required disabled={!form.payment_method_id || accountsLoading}>
<option value="">{!form.payment_method_id ? 'Choose payment method first' : accountsLoading ? 'Loading compatible accounts…' : paymentAccounts.length ? 'Select a financial account' : 'No compatible accounts available'}</option>{paymentAccounts.map(account => <FundingAccountOption key={account.id} account={account} outgoing={loan.direction === 'borrowed'}>{paymentAccountLabel(account)}</FundingAccountOption>)}</select>
</label>
<label>Payment date<input type="date" min={String(loan.start_date || '').slice(0, 10)} value={form.payment_date} onChange={event => setForm(current => ({ ...current, payment_date: event.target.value }))} required/>
</label>
<label>Amount<input type="number" min="0.0001" max={Number(loan.balance_due || 0)} step="0.0001" value={form.amount} onChange={event => setForm(current => ({ ...current, amount: event.target.value, ...(Number(event.target.value || 0) <= scheduledRemaining ? { excess_treatment: '' } : {}) }))} placeholder="0.00" required/>
</label>{hasExcess && <label className="span-2">Treat the extra {money(excessAmount, loan.currency)} as<select value={form.excess_treatment} onChange={event => setForm(current => ({ ...current, excess_treatment: event.target.value }))} required>
<option value="">Choose excess treatment</option>{treatmentOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
<small className="account-field-help">{selectedTreatment?.description || (form.excess_treatment === 'overdue_interest' ? `Record the extra amount as ${loan.direction === 'lent' ? 'interest income' : 'an interest expense'}.` : form.excess_treatment === 'overpayment' ? 'Apply the extra amount against the next installment.' : 'Choose whether the extra amount is interest or an advance payment.')}</small>
</label>}<label>Reference<input value={form.reference} onChange={event => setForm(current => ({ ...current, reference: event.target.value }))} placeholder="Receipt or transfer number"/>
</label>
<label>Notes<input value={form.notes} onChange={event => setForm(current => ({ ...current, notes: event.target.value }))} placeholder="Optional note"/>
</label>
</div>{createsAutomaticExpense && <fieldset className="loan-auto-expense" disabled aria-label="Automatic expense entry">
<div className="loan-auto-expense-head">
<span className="loan-auto-expense-icon"><ReceiptText size={16}/></span>
<div><strong>Automatic expense entry</strong><small>Created once when this borrowed-loan payment is recorded.</small></div>
<em>Locked</em>
</div>
<div className="loan-auto-expense-grid">
<label>Expense type<input value={automaticExpenseType} readOnly/></label>
<label>Expense category<input value={automaticExpenseCategory} readOnly/></label>
<label>Expense<input value={automaticExpenseItem} readOnly/></label>
<label>Chart account<input value={automaticChartAccount} readOnly/></label>
<label>Expense date<input value={form.payment_date} readOnly/></label>
<label>Expense amount<input value={money(excessAmount, loan.currency)} readOnly/></label>
<label className="span-2">Reference<input value={automaticExpenseReference} readOnly/></label>
</div>
<p>The fields are managed by accounting and cannot be edited here. Recording the payment posts this as a system-generated expense; no separate expense submission is sent.</p>
</fieldset>}{error && <div className="loan-message error">
<CircleHelp size={16}/>
<span>{error}</span>
</div>}
</div>
<div className="modal-actions">
<button type="button" className="secondary-button" onClick={close}>Cancel</button>
<button className="primary-button" disabled={submitting || methodsLoading || accountsLoading || !form.payment_method_id || !form.financial_account_id || (hasExcess && !form.excess_treatment)}>{submitting ? 'Recording…' : createsAutomaticExpense ? 'Record payment & expense' : 'Record payment'}</button>
</div>
</form>
</section>
</div>;
}

function LoanDetailPage({ loanId, onBack }) {
  const [asOf, setAsOf] = useState(loanToday());
  const [loan, setLoan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paymentInstallment, setPaymentInstallment] = useState(null);
  const [dueDateEdit, setDueDateEdit] = useState(null);
  const [dueDateSaving, setDueDateSaving] = useState(false);
  const [dueDateError, setDueDateError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  useEffect(() => {
    let current = true; setLoading(true); setError('');
    accountingApi.loan(loanId, `?as_of_date=${encodeURIComponent(asOf)}`)
      .then(record => { if (current) setLoan(record); })
      .catch(requestError => current && setError(loanErrorMessage(requestError, 'Loan details could not be loaded.')))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [loanId, asOf, refreshVersion]);
  const cancel = async () => {
    if (!window.confirm('Cancel this loan? This is only allowed before any payments are recorded.')) return;
    try { await accountingApi.cancelLoan(loanId); setRefreshVersion(value => value + 1); } catch (requestError) { setError(loanErrorMessage(requestError, 'Loan could not be cancelled.')); }
  };
  const openDueDateEdit = installment => {
    setDueDateEdit({ ...installment, new_due_date: String(installment.due_date || '').slice(0, 10), reason: '' });
    setDueDateError('');
  };
  const saveDueDate = async event => {
    event.preventDefault();
    if (!dueDateEdit?.new_due_date || !dueDateEdit.reason.trim() || dueDateSaving) return;
    setDueDateSaving(true);
    setDueDateError('');
    try {
      const response = await accountingApi.updateLoanInstallment(loanId, dueDateEdit.id, {
        due_date: dueDateEdit.new_due_date,
        reason: dueDateEdit.reason.trim(),
        as_of_date: asOf,
      });
      setLoan(response.loan || response?.data?.loan);
      setDueDateEdit(null);
    } catch (requestError) {
      const validationMessage = requestError.details && Object.values(requestError.details).flat()[0];
      setDueDateError(validationMessage || requestError.message || 'The due date could not be updated.');
    } finally {
      setDueDateSaving(false);
    }
  };
  if (loading) return <main className="content inner-page"><AppLink href={pagePath('loans')} className="back-button"><ArrowLeft size={16}/>Back to loans</AppLink><section className="panel transaction-state"><RefreshCw className="spin" size={22}/><strong>Loading loan…</strong></section></main>;
  if (error && !loan) return <main className="content inner-page"><AppLink href={pagePath('loans')} className="back-button"><ArrowLeft size={16}/>Back to loans</AppLink><section className="panel transaction-state error-state"><CircleHelp size={22}/><strong>Unable to load loan</strong><span>{error}</span></section></main>;
  const installments = loan?.installments || [];
  const loanPaymentEntries = Array.isArray(loan?.payment_entries) ? loan.payment_entries : (loan?.payments || []);
  const paidTotal = loan?.amount_paid != null
    ? Number(loan.amount_paid)
    : loanPaymentEntries.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const paymentMethodName = entry => entry?.payment_method?.name || entry?.payment_method_name || 'Payment method not specified';
  const paymentAccountName = entry => [entry?.financial_institution?.name, entry?.financial_account?.name || entry?.financial_account_name].filter(Boolean).join(' · ') || 'Account not specified';
  const paymentOrigin = entry => {
    const source = entry?.allocation_source || entry?.payment_source || entry?.source_type || entry?.origin;
    if (source) return humanize(source);
    if (entry?.is_overpayment === true || entry?.is_overpayment === 1 || entry?.is_overpayment === '1' || entry?.is_direct_payment === false || entry?.is_direct === false || entry?.source_installment_id) return 'Applied overpayment';
    return 'Direct payment';
  };
  return <main className="content inner-page loan-detail-page">
<div className="loan-detail-top">
<AppLink href={pagePath('loans')} className="back-button">
<ArrowLeft size={16}/>Back to loans</AppLink>
<label>Balance as of<input type="date" value={asOf} onChange={event => setAsOf(event.target.value)}/>
</label>
</div>{error && <div className="loan-message error">
<CircleHelp size={16}/>
<span>{error}</span>
</div>}<section className={`loan-hero ${loan.direction}`}>
<div>
<span className="loan-direction-label">{loan.direction === 'lent' ? 'LOAN RECEIVABLE' : 'LOAN PAYABLE'}</span>
<h1>{loanParty(loan)}</h1>
<p>{recordDisplayId('LOAN', loan.id, loan.start_date || loan.created_at)} · {loanAccount(loan)}</p>
</div>
<span className={`loan-state ${loan.status}`}>{humanize(loan.status)}</span>
<div className="loan-hero-balance">
<span>Balance due</span>
<strong>{money(loan.balance_due, loan.currency)}</strong>
<small>as of {calendarDate(loan.as_of_date)}</small>
</div>
<div className="loan-hero-actions">{loan.status === 'active' && (!loan.payments || loan.payments.length === 0) && <button className="loan-quiet-button" onClick={cancel}>Cancel loan</button>}</div>
</section>
<section className="loan-stat-grid">
<article>
<span>Original principal</span>
<strong>{money(loan.principal_amount, loan.currency)}</strong>
</article>
<article>
<span>Fixed interest</span>
<strong>{money(loan.total_interest_amount, loan.currency)}</strong>
</article>
<article>
<span>Paid to date</span>
<strong>{money(paidTotal, loan.currency)}</strong>
</article>
<article>
<span>Remaining balance</span>
<strong>{money(loan.balance_due, loan.currency)}</strong>
<small>Amount still payable</small>
</article>
<article className={Number(loan.overdue_interest_balance) > 0 ? 'late' : ''}>
<span>Outstanding overdue interest</span>
<strong>{money(loan.overdue_interest_balance, loan.currency)}</strong>
<small>Accrued but not yet paid</small>
</article>
</section>
<section className="loan-payment-breakdown" aria-label="Loan payment allocation">
<article><span>Scheduled interest paid</span><strong>{money(loan.interest_paid_amount, loan.currency)}</strong></article>
<article className="overdue"><span>Overdue interest paid (expense)</span><strong>{money(loan.overdue_interest_paid_amount, loan.currency)}</strong></article>
<article className="overpayment"><span>Overpayment</span><strong>{money(loan.overpayment_amount, loan.currency)}</strong></article>
<article><span>Total interest paid</span><strong>{money(loan.total_interest_paid_amount, loan.currency)}</strong></article>
<p>Outstanding overdue interest is still unpaid. Overdue interest paid is the cumulative amount already settled and recorded as an expense; it does not reduce future installment balances.</p>
</section>
<section className="loan-detail-grid">
<article className="panel loan-schedule">
<div className="panel-head">
<div>
<h2>Repayment schedule</h2>
<p>{installments.length} monthly installments · first due {calendarDate(loan.first_due_date)}</p>
</div>
<span className="loan-rate">
<Percent size={14}/>{Number(loan.overdue_interest_rate || 0)}% {loan.overdue_interest_period || 'annual'} overdue</span>
</div>
<div className="loan-schedule-table">
<div className="loan-installment-row loan-installment-head">
<span>#</span>
<span>Due date</span>
<span>Principal</span>
<span>Interest</span>
<span>Payment breakdown</span>
<span>Payment entries</span>
<span>Now due</span>
<span>Status</span>
<span>Action</span>
</div>{installments.map(item => { const isPaid = ['paid', 'settled'].includes(String(item.status || '').toLowerCase()) || Number(item.outstanding_amount) === 0; const hasPayment = Number(item.paid_amount || 0) !== 0 || Number(item.interest_paid_amount || 0) !== 0 || Number(item.overdue_interest_paid_amount || 0) !== 0 || Number(item.overpayment_amount || 0) !== 0 || Number(item.total_interest_paid_amount || 0) !== 0; const paymentEntries = Array.isArray(item.payment_entries) ? item.payment_entries : []; return <div className="loan-installment-row" key={item.id}>
<span>{item.installment_number}</span>
<span className="loan-installment-due"><span>{calendarDate(item.due_date)}</span>{loan.status === 'active' && !isPaid && <button type="button" onClick={() => openDueDateEdit(item)} aria-label={`Edit installment ${item.installment_number} due date`} title="Edit due date"><Pencil size={12}/></button>}</span>
<span>{money(item.principal_due, loan.currency)}</span>
<span>{money(item.interest_due, loan.currency)}</span>
<div className="loan-installment-payment"><strong>{money(item.paid_amount, loan.currency)}</strong>{hasPayment && <dl><div><dt>Scheduled interest</dt><dd>{money(item.interest_paid_amount, loan.currency)}</dd></div><div className="overdue"><dt>Overdue expense</dt><dd>{money(item.overdue_interest_paid_amount, loan.currency)}</dd></div><div className="overpayment"><dt>Overpayment</dt><dd>{money(item.overpayment_amount, loan.currency)}</dd></div><div className="total"><dt>Total interest</dt><dd>{money(item.total_interest_paid_amount, loan.currency)}</dd></div></dl>}</div>
<div className="loan-installment-entries">{paymentEntries.length ? paymentEntries.map((entry, index) => <article key={entry.payment_id || entry.id || `${item.id}-${index}`} title={entry.notes || ''}><div><strong>{paymentMethodName(entry)}</strong><b>{money(entry.allocated_amount ?? entry.amount, loan.currency)}</b></div><small>{calendarDate(entry.payment_date)} · {paymentOrigin(entry)}</small><small>{paymentAccountName(entry)}</small>{entry.reference && <small>Ref: {entry.reference}</small>}</article>) : <span>—</span>}</div>
<span>
<strong>{money(item.total_due, loan.currency)}</strong>{Number(item.overdue_interest_due) > 0 && <small>+ {money(item.overdue_interest_due, loan.currency)} late interest</small>}</span>
<span>
<em className={`installment-status ${item.status}`}>{humanize(item.status)}</em>
</span>
<span>{loan.status === 'active' && !isPaid ? <button type="button" className="loan-installment-action obligation-pay-button" onClick={() => setPaymentInstallment(item)}><ArrowLeftRight size={13}/>Pay due</button> : '—'}</span>
</div>; })}</div>
</article>
<aside className="panel loan-side-panel">
<div className="panel-head">
<div>
<h2>Agreement</h2>
<p>Loan terms and activity</p>
</div>
</div>
<dl>
<div>
<dt>Direction</dt>
<dd>{loan.direction === 'lent' ? 'Business lent money' : 'Business borrowed money'}</dd>
</div>
<div>
<dt>Start date</dt>
<dd>{calendarDate(loan.start_date)}</dd>
</div>
<div>
<dt>Term</dt>
<dd>{loan.term_months} months</dd>
</div>
<div>
<dt>Total repayable</dt>
<dd>{money(loan.total_amount, loan.currency)}</dd>
</div>
<div>
<dt>Account</dt>
<dd>{loanAccount(loan)}</dd>
</div>
</dl>{loan.notes && <div className="loan-notes">
<span>Notes</span>
<p>{loan.notes}</p>
</div>}<div className="loan-payment-history">
<h3>Payment history</h3>{loanPaymentEntries.length === 0 ? <p>No payments recorded yet.</p> : [...loanPaymentEntries].reverse().map((payment, index) => <div key={payment.payment_id || payment.id || index}>
<span>
<strong>{money(payment.amount, loan.currency)}</strong>
<small>{calendarDate(payment.payment_date)} · {paymentMethodName(payment)}</small>
<small>{paymentAccountName(payment)}{payment.reference ? ` · Ref: ${payment.reference}` : ''}</small>
</span>
<span className="loan-payment-origin"><Check size={13}/>{paymentOrigin(payment)}</span>
</div>)}</div>
</aside>
</section>{dueDateEdit && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && !dueDateSaving && setDueDateEdit(null)}><form className="modal confirmation-modal loan-due-date-modal" onSubmit={saveDueDate}><div className="modal-head"><div><p className="eyebrow">EDIT LOAN SCHEDULE</p><h2>Edit installment due date</h2><p>Only the due date will change. Principal and interest remain locked.</p></div><button type="button" className="icon-button" onClick={() => setDueDateEdit(null)} disabled={dueDateSaving}><X size={19}/></button></div><div className="loan-due-date-summary"><span>Installment<strong>#{dueDateEdit.installment_number}</strong></span><span>Current due date<strong>{calendarDate(dueDateEdit.due_date)}</strong></span></div><div className="loan-due-date-fields"><label>New due date <b>*</b><input type="date" value={dueDateEdit.new_due_date} onChange={event => { setDueDateEdit(current => ({ ...current, new_due_date: event.target.value })); setDueDateError(''); }} required/></label><label>Reason <b>*</b><textarea rows="3" maxLength="1000" value={dueDateEdit.reason} onChange={event => { setDueDateEdit(current => ({ ...current, reason: event.target.value })); setDueDateError(''); }} placeholder="Example: Lender approved a revised payment date" required/></label></div>{dueDateError && <div className="payment-form-error card-deposit-error" role="alert"><CircleHelp size={16}/><span>{dueDateError}</span></div>}<div className="modal-actions"><button type="button" className="text-button" onClick={() => setDueDateEdit(null)} disabled={dueDateSaving}>Cancel</button><button type="submit" className="primary-button" disabled={dueDateSaving || !dueDateEdit.new_due_date || !dueDateEdit.reason.trim()}>{dueDateSaving ? <><RefreshCw className="spin" size={15}/>Saving…</> : <><Save size={15}/>Save due date</>}</button></div></form></div>}{paymentInstallment && <LoanPaymentModal loan={loan} installment={paymentInstallment} close={() => setPaymentInstallment(null)} onPaid={() => { setPaymentInstallment(null); setRefreshVersion(value => value + 1); }}/>}</main>;
}

function LoanListPage({ onSelectLoan, createInitially = false, onExitCreate, issuesOnly = false }) {
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('active');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [financialInstitutionId, setFinancialInstitutionId] = useState('');
  const [userAccountId, setUserAccountId] = useState('');
  const [institutionChoices, setInstitutionChoices] = useState([]);
  const [userAccountChoices, setUserAccountChoices] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loanTotals, setLoanTotals] = useState({});
  const [monthlyDues, setMonthlyDues] = useState({ amount: null, count: 0, overdueCount: 0, error: '' });
  const [createOpen, setCreateOpen] = useState(createInitially);
  const [refreshVersion, setRefreshVersion] = useState(0);
  useEffect(() => {
    setCreateOpen(createInitially);
  }, [createInitially]);
  useEffect(() => {
    if (issuesOnly) {
      setStatus('active');
      setPage(1);
    }
  }, [issuesOnly]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    let current = true;
    Promise.allSettled([
      loadFinancialInstitutions('?type=bank&active=1'),
      accountingApi.userAccountList().then(apiRecords),
    ]).then(([institutionResult, userAccountResult]) => {
      if (!current) return;
      if (institutionResult.status === 'fulfilled') setInstitutionChoices(institutionResult.value);
      if (userAccountResult.status === 'fulfilled') setUserAccountChoices(userAccountResult.value);
    });
    return () => { current = false; };
  }, []);
  useEffect(() => {
    let current = true;
    const asOfDate = loanToday();
    const monthStart = `${asOfDate.slice(0, 7)}-01`;
    const monthEndDate = new Date(`${monthStart}T00:00:00`);
    monthEndDate.setMonth(monthEndDate.getMonth() + 1);
    monthEndDate.setDate(0);
    const params = new URLSearchParams({ day_from: monthStart, day_to: localIsoDate(monthEndDate), as_of_date: asOfDate, include_overdue: '1' });
    setMonthlyDues(currentValue => ({ ...currentValue, amount: null, error: '' }));
    accountingApi.loanInstallmentUpcomingDues(`?${params.toString()}`).then(response => {
      if (!current) return;
      const payload = response?.data && !Array.isArray(response.data) ? response.data : response || {};
      const summary = response?.summary || payload?.summary || payload;
      setMonthlyDues({
        amount: Number(summary.total_amount_due ?? 0),
        count: Number(summary.total_installments ?? payload.total ?? 0),
        overdueCount: Number(summary.overdue_count ?? 0),
        error: '',
      });
    }).catch(requestError => {
      if (current) setMonthlyDues({ amount: null, count: 0, overdueCount: 0, error: loanErrorMessage(requestError, 'Monthly dues could not be loaded.') });
    });
    return () => { current = false; };
  }, [refreshVersion]);
  useEffect(() => {
    let current = true; setLoading(true); setError('');
    const params = new URLSearchParams({ direction: 'borrowed', page: String(page), per_page: issuesOnly ? '100' : '15' });
    const effectiveStatus = issuesOnly ? 'active' : status;
    if (effectiveStatus !== 'all') params.set('status', effectiveStatus);
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (financialInstitutionId) params.set('financial_institution_id', financialInstitutionId);
    if (userAccountId) params.set('user_account_id', userAccountId);
    accountingApi.loanList(`?${params.toString()}`).then(response => {
      if (!current) return;
      const records = apiRecords(response).map(loan => {
        const principalAmount = Number(loan.principal_amount || 0);
        const interestAmount = Number(loan.interest_amount ?? loan.total_interest_amount ?? loan.total_interest ?? 0);
        const totalLoanAmount = Number(loan.total_loan_amount ?? loan.total_amount ?? loan.total_repayable ?? (principalAmount + interestAmount));
        const balanceAmount = Number(loan.balance_amount ?? loan.balance_due ?? loan.balance ?? 0);
        return {
          ...loan,
          number: recordDisplayId('LOAN', loan.id, loan.start_date || loan.created_at),
          funding_type: loan.funding_type || loan.borrower_type,
          total_interest_amount: interestAmount,
          total_amount: totalLoanAmount,
          balance_due: balanceAmount,
          amount_paid: Number(loan.amount_paid ?? loan.paid_amount ?? Math.max(0, totalLoanAmount - balanceAmount)),
          interest_expense_amount: Number(loan.interest_expense_amount || 0),
          overdue_interest_expense_amount: Number(loan.overdue_interest_expense_amount || 0),
          overdue_installment_count: loan.overdue_installment_count ?? loan.overdue_count,
        };
      });
      const responseTotals = response?.totals || response?.data?.totals || response?.meta?.totals || {};
      setLoans(records);
      setLoanTotals(responseTotals);
      setTotalCount(Number(response?.total ?? response?.data?.total ?? responseTotals.loan_count ?? records.length));
      setLastPage(Number(response?.last_page ?? response?.data?.last_page ?? 1));
    })
      .catch(requestError => current && setError(loanErrorMessage(requestError, 'Loans could not be loaded.')))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [status, debouncedSearch, financialInstitutionId, userAccountId, page, refreshVersion, issuesOnly]);
  const visible = loans.filter(loan => !issuesOnly || Number(loan.overdue_interest_balance || 0) > 0 || Number(loan.overdue_installment_count || 0) > 0).sort((first, second) => {
    const firstDue = first.next_due_date ? new Date(`${first.next_due_date}T00:00:00`).getTime() : Number.POSITIVE_INFINITY;
    const secondDue = second.next_due_date ? new Date(`${second.next_due_date}T00:00:00`).getTime() : Number.POSITIVE_INFINITY;
    return firstDue - secondDue || Number(first.id || 0) - Number(second.id || 0);
  });
  const totalPrincipal = issuesOnly ? visible.reduce((sum, loan) => sum + Number(loan.principal_amount || 0), 0) : Number(loanTotals.principal_amount ?? loans.reduce((sum, loan) => sum + Number(loan.principal_amount || 0), 0));
  const totalLoan = issuesOnly ? visible.reduce((sum, loan) => sum + Number(loan.total_amount || 0), 0) : Number(loanTotals.total_loan_amount ?? loans.reduce((sum, loan) => sum + Number(loan.total_amount || 0), 0));
  const totalInterest = issuesOnly ? visible.reduce((sum, loan) => sum + Number(loan.total_interest_amount || 0), 0) : Number(loanTotals.interest_amount ?? loans.reduce((sum, loan) => sum + Number(loan.total_interest_amount || 0), 0));
  const totalBalance = issuesOnly ? visible.reduce((sum, loan) => sum + Number(loan.balance_due || 0), 0) : Number(loanTotals.balance_amount ?? loans.reduce((sum, loan) => sum + Number(loan.balance_due || 0), 0));
  const totalPaid = Number(loanTotals.paid_amount ?? Math.max(0, totalLoan - totalBalance));
  const totalInterestExpense = issuesOnly ? visible.reduce((sum, loan) => sum + Number(loan.interest_expense_amount || 0), 0) : Number(loanTotals.interest_expense_amount ?? loans.reduce((sum, loan) => sum + Number(loan.interest_expense_amount || 0), 0));
  const totalOverdueInterestExpense = issuesOnly ? visible.reduce((sum, loan) => sum + Number(loan.overdue_interest_expense_amount || 0), 0) : Number(loanTotals.overdue_interest_expense_amount ?? loans.reduce((sum, loan) => sum + Number(loan.overdue_interest_expense_amount || 0), 0));
  const displayedLoanCount = issuesOnly ? visible.length : Number(loanTotals.loan_count ?? totalCount);
  const closeCreate = () => { setCreateOpen(false); onExitCreate?.(); };
  return <main className="content inner-page loans-page">
<div className="title-row">
<div>
<p className="eyebrow">MONEY</p>
<h1>{issuesOnly ? 'Loan issues' : 'Loan list'}</h1>
<p>{issuesOnly ? 'Review loans with overdue installments or overdue-interest balances, separate from upcoming dues and paid loans.' : 'Manage borrowed loans, installment schedules, and upcoming payments.'}</p>
</div>
{issuesOnly ? <AppLink href={pagePath('loans', null, { view: 'upcoming' })} className="secondary-button"><CalendarDays size={16}/>View upcoming dues</AppLink> : <AppLink href={pagePath('loans', null, { view: 'new' })} className="primary-button"><Plus size={17}/>Add loan</AppLink>}
</div>
<section className="loan-overview">
<article className="loan-overview-feature">
<span>
<HandCoins size={18}/>Outstanding balance</span>
<strong>{money(totalBalance, loans[0]?.currency || 'PHP')}</strong>
<small>{issuesOnly ? `${displayedLoanCount} loan${displayedLoanCount === 1 ? '' : 's'} needing attention` : `Current page · ${displayedLoanCount} ${status === 'all' ? '' : status} loan${displayedLoanCount === 1 ? '' : 's'}`}</small>
</article>
<article className="loan-principal-summary">
<span>Total loan principal</span>
<strong>{money(totalPrincipal, loans[0]?.currency || 'PHP')}</strong>
<small>Original amount borrowed</small>
</article>
<article className="loan-total-interest-summary">
<span>Total interest</span>
<strong>{money(totalInterest, loans[0]?.currency || 'PHP')}</strong>
<small>Interest over the full loan terms</small>
</article>
<article className="loan-total-repayable-summary">
<span>Total with interest</span>
<strong>{money(totalLoan, loans[0]?.currency || 'PHP')}</strong>
<small>Principal plus total interest</small>
</article>
<article>
<span>Paid amount</span>
<strong>{money(totalPaid, loans[0]?.currency || 'PHP')}</strong>
<small>Applied toward loan balances</small>
</article>
<article>
<span>Interest expense</span>
<strong>{money(totalInterestExpense, loans[0]?.currency || 'PHP')}</strong>
<small>Borrowed loans only</small>
</article>
<article>
<span>Overdue-interest expense</span>
<strong className={totalOverdueInterestExpense ? 'red' : ''}>{money(totalOverdueInterestExpense, loans[0]?.currency || 'PHP')}</strong>
<small>Borrowed loans only</small>
</article>
<article className="loan-monthly-due-summary" title={monthlyDues.error || undefined}>
<span>Payable this month</span>
<strong className={monthlyDues.overdueCount ? 'red' : ''}>{monthlyDues.error ? 'Unavailable' : monthlyDues.amount == null ? 'Loading…' : money(monthlyDues.amount, loans[0]?.currency || 'PHP')}</strong>
<small>{monthlyDues.error ? 'Could not load upcoming dues' : monthlyDues.amount == null ? 'Checking unpaid installments' : `${monthlyDues.count} unpaid installment${monthlyDues.count === 1 ? '' : 's'} · ${monthlyDues.overdueCount} overdue`}</small>
</article>
</section>
<section className="panel loan-list-panel">
<div className="loan-toolbar loan-list-toolbar">
<div className="loan-toolbar-right">
<label className="small-search">
<Search size={16}/>
<input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search loan, institution, or user"/>
</label>
{!issuesOnly && <select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>
<option value="all">All statuses</option>
<option value="active">Active</option>
<option value="paid">Paid</option>
<option value="cancelled">Cancelled</option>
</select>}
<select value={financialInstitutionId} onChange={event => { setFinancialInstitutionId(event.target.value); setPage(1); }}>
<option value="">All institutions</option>{institutionChoices.map(institution => <option key={institution.id} value={institution.id}>{institution.name}</option>)}</select>
<select value={userAccountId} onChange={event => { setUserAccountId(event.target.value); setPage(1); }}>
<option value="">All user accounts</option>{userAccountChoices.map(account => <option key={account.id} value={account.id}>{account.name || account.display_name || `User account ${account.id}`}</option>)}</select>
<button className="icon-button" onClick={() => setRefreshVersion(value => value + 1)} aria-label="Refresh loans">
<RefreshCw className={loading ? 'spin' : ''} size={17}/>
</button>
</div>
</div>{loading && <div className="transaction-state">
<RefreshCw className="spin" size={21}/>
<strong>Loading loans…</strong>
</div>}{!loading && error && <div className="transaction-state error-state">
<CircleHelp size={21}/>
<strong>Unable to load loans</strong>
<span>{error}</span>
</div>}{!loading && !error && visible.length === 0 && <div className="loan-empty">
<span>
<HandCoins size={23}/>
</span>
<h2>{issuesOnly ? 'No loan issues' : debouncedSearch || financialInstitutionId || userAccountId ? 'No loans match your filters' : 'No loans here yet'}</h2>
<p>{issuesOnly ? 'No active loans have overdue installments or overdue-interest balances.' : debouncedSearch || financialInstitutionId || userAccountId ? 'Try another loan number, institution, user account, or status.' : 'Create a borrowed loan and its payment schedule will appear here.'}</p>{!issuesOnly && !debouncedSearch && !financialInstitutionId && !userAccountId && <button className="primary-button" onClick={() => setCreateOpen(true)}>
<Plus size={16}/>Create first loan</button>}</div>}{!loading && !error && visible.length > 0 && <div className="loan-list">
<div className="loan-list-row loan-list-head">
<span>Loan / Funding</span>
<span>User account</span>
<span>Installment</span>
<span>Principal amount</span>
<span>Total interest</span>
<span>Next due date</span>
<span>Due amount</span>
<span>Remaining balance</span>
<span>Status</span>
<span/>
</div>{visible.map(loan => { const hasLate = Number(loan.overdue_interest_balance || 0) > 0 || Number(loan.overdue_installment_count || 0) > 0; const userAccountName = loanUserAccountName(loan); const installment = loanInstallmentSummary(loan); const partyName = loanParty(loan); const fundingName = loanAccount(loan); const showFundingName = fundingName && fundingName.toLowerCase() !== partyName.toLowerCase(); const dueNotice = loanDueNotice(loan.next_due_date); return <AppLink href={pagePath('loans', loan.id)} className="loan-list-row" key={loan.id}>
<span className="loan-person">
<i>
<UserRound size={16}/>
</i>
<span className="loan-person-details">
<span className="loan-title-line"><small className="loan-compact-reference" title={recordDisplayId('LOAN', loan.id, loan.start_date || loan.created_at)}>{recordDisplayId('LOAN', loan.id, loan.start_date || loan.created_at)}</small><strong>{partyName}</strong></span>
<span className="loan-meta-line"><small className="loan-funding-summary">{humanize(loan.funding_type || loan.financial_account?.kind || 'Account')}{showFundingName ? ` · ${fundingName}` : ''}</small><em className={`direction-badge ${loan.direction}`}>{loan.direction === 'lent' ? <ArrowUpRight size={11}/> : <ArrowDownLeft size={11}/>} {humanize(loan.direction)}</em></span>
</span>
</span>
<span className="loan-user-account-cell">
{userAccountName ? <><span><UserRound size={12}/><strong>{userAccountName}</strong></span><small>Linked user account</small></> : <small>Not applicable</small>}
</span>
<span className={`loan-installment-cell ${installment.complete ? 'complete' : ''}`}>
<strong>{installment.number ? `#${installment.number}${installment.total ? ` of ${installment.total}` : ''}` : '—'}</strong>
</span>
<span className="loan-total-cell">
<strong>{money(loan.principal_amount, loan.currency)}</strong>
<small>{money(loan.total_amount, loan.currency)} total repayable</small>
</span>
<span className="loan-interest-total-cell">
<strong>{money(loan.total_interest_amount, loan.currency)}</strong>
<small>Interest over loan term</small>
</span>
<span className={`loan-next-due ${dueNotice.className}`}>
<strong>{loan.next_due_date ? calendarDate(loan.next_due_date) : '—'}</strong>
<small>{dueNotice.label}</small>
</span>
<span className="loan-due-amount">
<strong>{loan.next_due_date ? money(loan.next_due_amount ?? loan.installment_amount, loan.currency) : '—'}</strong>
<small>{loan.next_due_date ? 'Amount currently due' : 'No amount due'}</small>
</span>
<span className="loan-balance-cell">
<strong>{money(loan.balance_due, loan.currency)}</strong>
<small>{money(loan.amount_paid, loan.currency)} paid to date</small>
{(Number(loan.interest_expense_amount) > 0 || Number(loan.overdue_interest_expense_amount) > 0) && <span className="loan-expense-tags">{Number(loan.interest_expense_amount) > 0 && <small className="loan-interest-expense">{money(loan.interest_expense_amount, loan.currency)} interest</small>}{Number(loan.overdue_interest_expense_amount) > 0 && <small className="loan-overdue-expense">{money(loan.overdue_interest_expense_amount, loan.currency)} overdue</small>}</span>}
</span>
<span className="loan-status-cell">
<em className={`loan-state ${hasLate && loan.status === 'active' ? 'overdue' : loan.status}`}>{hasLate && loan.status === 'active' ? `${loan.overdue_installment_count || ''} Overdue`.trim() : humanize(loan.status)}</em>
</span>
<ChevronRight className="loan-list-chevron" size={17}/>
</AppLink>; })}</div>}{!loading && !error && lastPage > 1 && <div className="transfer-pagination">
<button type="button" className="secondary-button" onClick={() => setPage(current => Math.max(1, current - 1))} disabled={page === 1}>
<ArrowLeft size={15}/>Previous</button>
<span>Page {page} of {lastPage}</span>
<button type="button" className="secondary-button" onClick={() => setPage(current => Math.min(lastPage, current + 1))} disabled={page === lastPage}>Next<ChevronRight size={15}/>
</button>
</div>}</section>{createOpen && <NewLoanModal close={closeCreate} onCreated={created => { setCreateOpen(false); onSelectLoan(created.id); }}/>}</main>;
}

function LoanUpcomingDuesPage({ onSelectLoan, onAddLoan }) {
  const today = loanToday();
  const initialMonth = payableMonthBounds(today.slice(0, 7));
  const [duePeriodMode, setDuePeriodMode] = useState('month');
  const [dueWeekAnchor, setDueWeekAnchor] = useState(today);
  const [dueMonth, setDueMonth] = useState(today.slice(0, 7));
  const [filters, setFilters] = useState({ day_from: initialMonth.start, day_to: initialMonth.end, as_of_date: today, include_overdue: true, direction: '', financial_account_id: '' });
  const [result, setResult] = useState({ data: [], total_installments: 0, total_amount_due: 0, overdue_count: 0, overdue_amount: 0, due_within_7_days_count: 0, due_within_7_days_amount: 0 });
  const [accountChoices, setAccountChoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [dueView, setDueView] = useState('list');
  useEffect(() => {
    const bounds = duePeriodMode === 'all' ? { start: '2000-01-01', end: '2100-12-31' } : duePeriodMode === 'week' ? payableWeekBounds(dueWeekAnchor) : payableMonthBounds(dueMonth);
    setFilters(current => ({ ...current, day_from: bounds.start, day_to: bounds.end }));
  }, [duePeriodMode, dueWeekAnchor, dueMonth]);
  useEffect(() => {
    let current = true;
    accountingApi.financialAccounts('?active=1').then(response => {
      if (current) setAccountChoices(apiRecords(response).map(normalizeAccount));
    }).catch(() => { /* Due records remain available without optional account choices. */ });
    return () => { current = false; };
  }, []);
  useEffect(() => {
    let current = true; setLoading(true); setError('');
    const params = new URLSearchParams({ day_from: filters.day_from, day_to: filters.day_to, as_of_date: filters.as_of_date, include_overdue: filters.include_overdue ? '1' : '0' });
    accountingApi.loanInstallmentUpcomingDues(`?${params.toString()}`)
      .then(response => {
        if (!current) return;
        const payload = response?.data && !Array.isArray(response.data) ? response.data : response || {};
        const summary = response?.summary || payload?.summary || payload;
        const records = Array.isArray(response) ? response : Array.isArray(response?.data) ? response.data : Array.isArray(payload?.data) ? payload.data : Array.isArray(payload?.installments) ? payload.installments : [];
        const data = records.map(item => {
          const loan = item.loan || {};
          const financialAccount = item.financial_account || loan.financial_account || {};
          const institution = item.financial_institution || loan.financial_institution || financialAccount.financial_institution || {};
          const userAccount = item.user_account || loan.user_account || financialAccount.user_account || {};
          const direction = item.direction || loan.direction || 'borrowed';
          const dueDate = item.due_date || item.installment_due_date;
          const isOverdue = item.is_overdue ?? (Boolean(dueDate) && dueDate < filters.as_of_date && Number(item.outstanding_amount ?? item.amount_due ?? 0) > 0);
          const paymentEntries = Array.isArray(item.payment_entries) ? item.payment_entries : [];
          return {
            ...item,
            loan,
            id: item.id || item.installment_id,
            loan_id: item.loan_id || loan.id,
            loan_number: recordDisplayId('LOAN', item.loan_id || loan.id, loan.start_date || item.start_date || loan.created_at || item.created_at),
            installment_number: item.installment_number ?? item.number,
            term_months: item.term_months || loan.term_months,
            due_date: dueDate,
            direction,
            payment_direction: item.payment_direction || (direction === 'lent' ? 'inflow' : 'outflow'),
            party: item.party || item.borrower_name || loanParty({ ...loan, user_account: userAccount }),
            user_account_name: item.user_account_name || userAccount.name || userAccount.display_name || userAccount.username || '',
            funding_type: item.funding_type || loan.funding_type || loan.borrower_type,
            financial_account_id: item.financial_account_id || financialAccount.id,
            financial_account: financialAccount.name || financialAccount.account_name || institution.name || '',
            financial_institution: institution.name || item.financial_institution_name || '',
            currency: item.currency || loan.currency || 'PHP',
            principal_due: item.principal_due ?? item.principal_amount ?? item.principal ?? 0,
            interest_due: item.interest_due ?? item.interest_amount ?? item.interest ?? 0,
            paid_amount: item.paid_amount ?? item.amount_paid ?? 0,
            outstanding_amount: item.outstanding_amount ?? item.balance_amount ?? item.amount_due ?? 0,
            overdue_interest_due: item.overdue_interest_due ?? item.overdue_interest_amount ?? 0,
            overpayment_amount: item.overpayment_amount ?? item.overpayment ?? 0,
            total_loan_amount: item.total_loan_amount ?? loan.total_loan_amount ?? loan.total_amount ?? 0,
            loan_paid_amount: item.loan_paid_amount ?? loan.amount_paid ?? loan.paid_amount ?? 0,
            loan_balance_amount: item.loan_balance_amount ?? loan.balance_amount ?? loan.balance_due ?? 0,
            amount_due: item.amount_due ?? item.total_amount_due ?? (Number(item.outstanding_amount || 0) + Number(item.overdue_interest_due || item.overdue_interest_amount || 0)),
            status: item.status || (isOverdue ? 'overdue' : 'pending'),
            is_overdue: Boolean(isOverdue),
            urgency: item.urgency || (isOverdue ? 'Overdue' : 'Upcoming'),
            payment_entries: paymentEntries,
          };
        });
        setResult({
          ...payload,
          ...summary,
          data,
          total_installments: Number(summary.total_installments ?? payload.total ?? data.length),
          total_amount_due: Number(summary.total_amount_due ?? 0),
          overdue_count: Number(summary.overdue_count ?? 0),
          overdue_amount: Number(summary.overdue_amount ?? 0),
          due_within_7_days_count: Number(summary.due_within_7_days_count ?? 0),
          due_within_7_days_amount: Number(summary.due_within_7_days_amount ?? 0),
        });
      })
      .catch(requestError => current && setError(loanErrorMessage(requestError, 'Upcoming loan dues could not be loaded.')))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [filters.day_from, filters.day_to, filters.as_of_date, filters.include_overdue, refreshVersion]);
  const dues = (result.data || []).filter(item => (!filters.direction || item.direction === filters.direction) && (!filters.financial_account_id || String(item.financial_account_id) === String(filters.financial_account_id))).sort((first, second) => String(first.due_date || '').localeCompare(String(second.due_date || '')) || Number(first.id || 0) - Number(second.id || 0));
  const loanDueItems = dues.map(item => ({
    key: `loan-${item.id}`,
    dueDate: item.due_date,
    title: item.party || item.loan_number,
    amount: item.amount_due,
    currency: item.currency,
    keyword: 'LOAN',
    tone: item.is_overdue ? 'loan overdue' : 'loan',
    href: pagePath('loans', item.loan_id),
  }));
  const currency = dues[0]?.currency || 'PHP';
  const recordedPayments = dues.reduce((sum, item) => sum + Number(item.paid_amount || 0), 0);
  const paymentEntryCount = dues.reduce((sum, item) => sum + (item.payment_entries || []).length, 0);
  const totalOverpayments = dues.reduce((sum, item) => sum + Number(item.overpayment_amount || 0), 0);
  const updateFilter = event => {
    const { name, value } = event.target;
    setFilters(current => {
      const next = { ...current, [name]: value };
      if (name === 'day_from' && value > current.day_to) next.day_to = value;
      if (name === 'day_to' && value < current.day_from) next.day_from = value;
      return next;
    });
  };
  return <main className="content inner-page loans-page loan-dues-page">
    <div className="title-row"><div><p className="eyebrow">LOANS</p><h1>Upcoming dues</h1><p>Review overdue installments and payments coming due across every active loan.</p></div><div className="payables-title-actions"><div className="segmented"><button type="button" className={duePeriodMode === 'week' ? 'active' : ''} onClick={() => setDuePeriodMode('week')}>Week</button><button type="button" className={duePeriodMode === 'month' ? 'active' : ''} onClick={() => setDuePeriodMode('month')}>Month</button><button type="button" className={duePeriodMode === 'all' ? 'active' : ''} onClick={() => { setDuePeriodMode('all'); setDueView('list'); }}>All</button></div>{duePeriodMode !== 'all' && <label>Payable {duePeriodMode}{duePeriodMode === 'week' ? <input type="week" value={payableWeekValue(dueWeekAnchor)} onChange={event => setDueWeekAnchor(payableWeekAnchor(event.target.value, today))}/> : <input type="month" value={dueMonth} onChange={event => setDueMonth(event.target.value || today.slice(0, 7))}/>}</label>}</div></div>
    <section className="loan-overview loan-due-overview">
      <article className="loan-overview-feature"><span><CalendarDays size={18}/>{calendarDate(result.day_from || filters.day_from)} – {calendarDate(result.day_to || filters.day_to)}</span><strong>{money(result.total_amount_due, currency)}</strong><small>{result.total_installments || 0} unpaid installment{Number(result.total_installments) === 1 ? '' : 's'}</small></article>
      <article className="loan-due-overdue-card"><span>Overdue</span><strong className={Number(result.overdue_count) ? 'red' : ''}>{money(result.overdue_amount, currency)}</strong><small>{result.overdue_count || 0} overdue installment{Number(result.overdue_count) === 1 ? '' : 's'}</small></article>
      <article className="loan-due-soon-card"><span>Due within 7 days</span><strong className={Number(result.due_within_7_days_count) ? 'amber' : ''}>{money(result.due_within_7_days_amount, currency)}</strong><small>{result.due_within_7_days_count || 0} installment{Number(result.due_within_7_days_count) === 1 ? '' : 's'} due soon</small></article>
      <article><span>Payments recorded</span><strong>{money(recordedPayments, currency)}</strong><small>{paymentEntryCount} payment entr{paymentEntryCount === 1 ? 'y' : 'ies'}{totalOverpayments > 0 ? ` · ${money(totalOverpayments, currency)} overpaid` : ''}</small></article>
    </section>
    <section className="panel loan-due-panel">
      <div className="loan-due-filters"><label>As of<input name="as_of_date" type="date" value={filters.as_of_date} onChange={updateFilter}/></label><label>Direction<select name="direction" value={filters.direction} onChange={updateFilter}><option value="">All directions</option><option value="lent">Incoming</option><option value="borrowed">Outgoing</option></select></label><label>Financial account<select name="financial_account_id" value={filters.financial_account_id} onChange={updateFilter}><option value="">All accounts</option>{accountChoices.map(account => <option key={account.id} value={account.id}>{financialAccountOptionLabel(account)}</option>)}</select></label><label className="loan-overdue-toggle"><input name="include_overdue" type="checkbox" checked={filters.include_overdue} onChange={event => setFilters(current => ({ ...current, include_overdue: event.target.checked }))}/><span>Include older overdue</span></label><button className="icon-button" onClick={() => setRefreshVersion(value => value + 1)} aria-label="Refresh upcoming dues"><RefreshCw className={loading ? 'spin' : ''} size={17}/></button>{duePeriodMode !== 'all' && <DueViewToggle value={dueView} onChange={setDueView}/>}</div>
      {loading && <div className="transaction-state"><RefreshCw className="spin" size={21}/><strong>Loading upcoming dues…</strong></div>}
      {!loading && error && <div className="transaction-state error-state"><CircleHelp size={21}/><strong>Unable to load upcoming dues</strong><span>{error}</span></div>}
      {!loading && !error && dues.length === 0 && <div className="loan-empty"><span><CalendarDays size={23}/></span><h2>No loan payments due</h2><p>There are no unpaid installments from {calendarDate(filters.day_from)} through {calendarDate(filters.day_to)}.</p></div>}
      {!loading && !error && dues.length > 0 && dueView === 'list' && <div className="loan-due-list">
        <div className="loan-due-row loan-due-head"><span>Due</span><span>Loan / funding</span><span>User account</span><span>Installment</span><span>Payment progress</span><span>Late charges</span><span>Total due</span><span/></div>
        {dues.map(item => {
          const methods = [...new Set((item.payment_entries || []).map(entry => entry.payment_method?.name || entry.payment_method_name).filter(Boolean))];
          const dueNotice = loanDueNotice(item.due_date, filters.as_of_date);
          const funding = [...new Set([item.financial_institution, item.financial_account].filter(Boolean))].join(' · ') || humanize(item.funding_type || 'Account');
          return <AppLink href={pagePath('loans', item.loan_id)} key={item.id} className={`loan-due-row ${item.is_overdue ? 'overdue' : dueNotice.className}`}>
            <span className="loan-due-date"><strong>{new Date(`${item.due_date}T00:00:00`).toLocaleDateString('en-PH', { day: '2-digit' })}</strong><small>{new Date(`${item.due_date}T00:00:00`).toLocaleDateString('en-PH', { month: 'short' }).toUpperCase()}</small><em>{dueNotice.label}</em></span>
            <span className="loan-due-identity" title={item.loan_number}><strong><b>{recordDisplayId('LOAN', item.loan_id, item.loan?.start_date || item.created_at)}</b>{item.party}</strong><small>{funding}</small><small>{money(item.total_loan_amount, item.currency)} total · {money(item.loan_paid_amount, item.currency)} paid · {money(item.loan_balance_amount, item.currency)} balance</small></span>
            <span className="loan-due-user">{item.user_account_name ? <><strong><UserRound size={11}/>{item.user_account_name}</strong><small>Linked user account</small></> : <><strong>Not applicable</strong><small>No linked user</small></>}</span>
            <span className="loan-due-installment"><strong>#{item.installment_number} of {item.term_months}</strong></span>
            <span className="loan-due-progress"><strong>{money(item.outstanding_amount, item.currency)} outstanding</strong><small>{money(item.paid_amount, item.currency)} paid</small>{methods.length > 0 && <small>{item.payment_entries.length} payment{item.payment_entries.length === 1 ? '' : 's'} · {methods.join(', ')}</small>}</span>
            <span className={Number(item.overdue_interest_due) > 0 ? 'loan-due-charges red' : 'loan-due-charges'}><strong>{money(item.overdue_interest_due, item.currency)}</strong><small>Overdue interest</small>{Number(item.overpayment_amount) > 0 && <small>{money(item.overpayment_amount, item.currency)} overpayment</small>}</span>
            <span className="loan-due-total"><strong>{money(item.amount_due, item.currency)}</strong><small><em className={`installment-status ${item.status}`}>{humanize(item.status)}</em></small></span>
            <ChevronRight size={16}/>
          </AppLink>;
        })}
      </div>}
      {!loading && !error && dueView === 'calendar' && <DueCalendar items={loanDueItems} periodMode={duePeriodMode} anchorDate={duePeriodMode === 'week' ? dueWeekAnchor : `${dueMonth}-01`} emptyCopy={`No loan installments are scheduled in this ${duePeriodMode}.`}/>} 
    </section>
  </main>;
}

function LoanPaidPaymentsPage({ onSelectLoan }) {
  const emptyFilters = { loan_id: '', payment_method_id: '', financial_account_id: '', status: '', date_from: '', date_to: '', search: '' };
  const [filters, setFilters] = useState(emptyFilters);
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);
  const [voidError, setVoidError] = useState('');
  const [voidResult, setVoidResult] = useState(null);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError('');
      const params = new URLSearchParams({ page: String(page), per_page: '20' });
      Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
      accountingApi.paidLoanPayments(`?${params.toString()}`)
        .then(result => current && setResponse(result))
        .catch(requestError => current && setError(loanErrorMessage(requestError, 'Paid loan transactions could not be loaded.')))
        .finally(() => current && setLoading(false));
    }, filters.search ? 250 : 0);
    return () => { current = false; window.clearTimeout(timer); };
  }, [filters, page, refreshKey]);

  const update = event => {
    const { name, value } = event.target;
    setFilters(current => ({ ...current, [name]: value }));
    setPage(1);
  };
  const closeVoid = () => {
    if (voiding) return;
    setVoidTarget(null); setVoidReason(''); setVoidError('');
  };
  const submitVoid = async event => {
    event.preventDefault();
    if (!voidTarget || !voidReason.trim()) return;
    setVoiding(true); setVoidError('');
    try {
      const result = await accountingApi.voidLoanPayment(voidTarget.loan_id, voidTarget.id, voidReason.trim());
      setVoidResult(result); setVoidTarget(null); setVoidReason(''); setRefreshKey(value => value + 1);
    } catch (requestError) {
      setVoidError(loanErrorMessage(requestError, 'This loan payment could not be voided.'));
    } finally {
      setVoiding(false);
    }
  };

  const records = response?.data || [];
  const summary = response?.summary || {};
  const options = response?.options || {};
  const hasFilters = Object.values(filters).some(Boolean);
  const partyName = loan => loan?.borrower_name || loan?.user_account?.name || loan?.counterparty?.name || loan?.party_name || loan?.financial_institution?.name || 'Loan account';

  return <main className="content inner-page loan-paid-page">
    <div className="title-row"><div><p className="eyebrow">LOANS</p><h1>Paid loans</h1><p>Review posted and voided loan payments, their funding accounts, and reversal history.</p></div><button type="button" className="secondary-button" onClick={() => setRefreshKey(value => value + 1)} disabled={loading}><RefreshCw className={loading ? 'spin' : ''} size={16}/>Refresh</button></div>
    <section className="loan-paid-summary"><article><span>Total paid</span><strong>{money(summary.total_paid || 0, 'PHP')}</strong><small>Voided payments are excluded</small></article><article><span>Transactions</span><strong>{summary.transaction_count || 0}</strong><small>{summary.posted_count || 0} posted · {summary.voided_count || 0} voided</small></article></section>
    <section className="panel loan-paid-panel">
      <div className="loan-paid-filters">
        <label>Loan<select name="loan_id" value={filters.loan_id} onChange={update}><option value="">All loans</option>{(options.loans || []).map(loan => <option key={loan.id} value={loan.id}>{recordDisplayId('LOAN', loan.id, loan.start_date || loan.created_at)} · {partyName(loan)}</option>)}</select></label>
        <label>Payment method<select name="payment_method_id" value={filters.payment_method_id} onChange={update}><option value="">All methods</option>{(options.payment_methods || []).map(method => <option key={method.id} value={method.id}>{method.name}</option>)}</select></label>
        <label>Financial account<select name="financial_account_id" value={filters.financial_account_id} onChange={update}><option value="">All accounts</option>{(options.financial_accounts || []).map(account => <option key={account.id} value={account.id}>{financialAccountOptionLabel(account)}</option>)}</select></label>
        <label>Status<select name="status" value={filters.status} onChange={update}><option value="">All statuses</option><option value="posted">Posted</option><option value="voided">Voided</option></select></label>
        <label>Paid from<input name="date_from" type="date" value={filters.date_from} onChange={update}/></label>
        <label>Paid to<input name="date_to" type="date" min={filters.date_from || undefined} value={filters.date_to} onChange={update}/></label>
        <label className="loan-paid-search">Search<div><Search size={15}/><input name="search" value={filters.search} onChange={update} placeholder="Loan, party, account, or reference"/></div></label>
        {hasFilters && <button type="button" className="secondary-button" onClick={() => { setFilters(emptyFilters); setPage(1); }}>Clear filters</button>}
      </div>
      {loading && <div className="loan-paid-state"><RefreshCw className="spin" size={22}/><span>Loading loan payments…</span></div>}
      {!loading && error && <div className="portal-login-error" role="alert"><CircleHelp size={16}/><span>{error}</span></div>}
      {!loading && !error && records.length === 0 && <div className="loan-paid-state"><CheckCircle2 size={24}/><strong>No paid loan transactions found</strong><span>Posted loan payments will appear here.</span></div>}
      {!loading && !error && records.length > 0 && <div className="loan-paid-table"><div className="loan-paid-row head"><span>Payment / reference</span><span>Loan / party</span><span>Method / account</span><span>Date / status</span><span>Allocation</span><span>Amount</span><span>Action</span></div>{records.map(payment => { const loan = payment.loan || {}; const isVoided = payment.status === 'voided'; const allocated = (payment.allocations || []).reduce((total, allocation) => total + Number(allocation.principal_amount || 0) + Number(allocation.interest_amount || 0) + Number(allocation.overdue_interest_amount || 0), 0); return <div className={`loan-paid-row ${isVoided ? 'voided-loan-payment' : ''}`} key={payment.id}><span><strong>{recordDisplayId('PAY', payment.id, payment.payment_date || payment.created_at)}</strong><small>{payment.notes || 'Loan payment'}</small>{isVoided && <small>Reason: {payment.void_reason || 'Not provided'}</small>}</span><span><button type="button" className="loan-payment-link" onClick={() => onSelectLoan(loan.id)}>{recordDisplayId('LOAN', loan.id, loan.start_date || loan.created_at)}</button><small>{partyName(loan)}</small><small>{humanize(loan.direction || 'loan')}</small></span><span><strong>{payment.payment_method?.name || 'Payment method'}</strong><small>{payment.financial_account?.name || 'Financial account'}</small><small>{payment.financial_account?.institution?.name || ''}</small></span><span><strong>{calendarDate(payment.payment_date)}</strong><small className={`loan-payment-status ${isVoided ? 'voided' : 'posted'}`}>{isVoided ? 'Voided' : 'Posted'}</small>{isVoided && payment.voided_at && <small>Reversed {calendarDate(payment.voided_at)}</small>}</span><span><strong>{money(allocated, loan.currency || 'PHP')}</strong><small>{payment.allocations?.length || 0} installment allocation{payment.allocations?.length === 1 ? '' : 's'}</small></span><span className="amount"><strong>{money(payment.amount, loan.currency || 'PHP')}</strong><small>{isVoided ? 'Reversed' : 'Paid'}</small></span><span className="loan-paid-actions">{isVoided ? <small>Already voided</small> : <button type="button" className="global-void-button" onClick={() => { setVoidTarget(payment); setVoidReason(''); setVoidError(''); }}><RotateCcw size={13}/>Void</button>}</span></div>; })}</div>}
      {!loading && !error && response?.last_page > 1 && <div className="loan-paid-pagination"><button type="button" className="secondary-button" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {response.current_page} of {response.last_page}</span><button type="button" className="secondary-button" disabled={page >= response.last_page} onClick={() => setPage(value => value + 1)}>Next</button></div>}
    </section>
    {voidTarget && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && closeVoid()}><form className="modal confirmation-modal loan-payment-void-modal" onSubmit={submitVoid}><div className="modal-head"><div><p className="eyebrow">VOID LOAN PAYMENT</p><h2>Reverse this loan payment?</h2></div><button type="button" className="icon-button" onClick={closeVoid} disabled={voiding}><X size={19}/></button></div><p className="modal-intro">The original payment remains in history. A reversing journal restores the funding-account balance and reopens the affected loan installment.</p><div className="payment-confirm-summary"><div><span>Loan</span><strong>{voidTarget.loan?.number}</strong></div><div><span>Party</span><strong>{partyName(voidTarget.loan)}</strong></div><div><span>Amount</span><strong>{money(voidTarget.amount, voidTarget.loan?.currency || 'PHP')}</strong></div><div><span>Paid from</span><strong>{voidTarget.financial_account?.name || 'Financial account'}</strong></div></div><label className="void-reason-field">Reason<textarea rows="3" maxLength="255" value={voidReason} onChange={event => setVoidReason(event.target.value)} placeholder="Example: Duplicate payment or wrong loan account" required/></label>{voidError && <div className="portal-login-error" role="alert"><CircleHelp size={16}/><span>{voidError}</span></div>}<div className="modal-actions"><button type="button" className="text-button" onClick={closeVoid} disabled={voiding}>Cancel</button><button type="submit" className="primary-button danger-button" disabled={voiding || !voidReason.trim()}>{voiding ? <><RefreshCw className="spin" size={15}/>Voiding…</> : <><RotateCcw size={15}/>Void payment</>}</button></div></form></div>}
    {voidResult && <div className="modal-backdrop transfer-success-backdrop" role="dialog" aria-modal="true" aria-label="Loan payment voided"><div className="modal transfer-success-modal transfer-void-success"><div className="success-icon"><Check size={28}/></div><p className="eyebrow">LOAN PAYMENT VOIDED</p><h2>{money(voidResult.amount, voidResult.loan?.currency || 'PHP')}</h2><span className="transfer-success-number">{voidResult.loan?.number}</span><p>The reversal was posted, the funding-account balance was restored, and the loan due was recalculated.</p><button type="button" className="primary-button wide" onClick={() => setVoidResult(null)}>Done</button></div></div>}
  </main>;
}

function LoansPage({ view = 'list', selectedLoanId, onSelectLoan, onBack, onAddLoan }) {
  if (selectedLoanId) return <LoanDetailPage loanId={selectedLoanId} onBack={onBack}/>;
  if (view === 'upcoming') return <LoanUpcomingDuesPage onSelectLoan={onSelectLoan} onAddLoan={onAddLoan}/>;
  if (view === 'paid') return <LoanPaidPaymentsPage onSelectLoan={onSelectLoan}/>;
  return <LoanListPage onSelectLoan={onSelectLoan} createInitially={view === 'new'} onExitCreate={onBack} issuesOnly={view === 'issues'}/>;
}

function PlaceholderPage({ active }) {
  const meta = navGroups.flatMap(g=>g.items).find(i=>i.id===active) || {
    label: standalonePageTitles[active] || 'Accounting',
    icon: active === 'help' ? CircleHelp : active === 'settings' ? Settings : FileBarChart,
  };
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
      authSession.save(response.token, user);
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
        <div className="auth-tabs"><AppLink href="/login" className={!isRegister ? 'active' : ''}>Sign in</AppLink><AppLink href="/register" className={isRegister ? 'active' : ''}>Create account</AppLink></div>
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
          <button className="login-submit" disabled={submitting}>{submitting ? <><RefreshCw className="spin" size={17}/>{isRegister ? 'Creating account…' : 'Signing in…'}</> : <>{isRegister ? 'Create viewer account' : 'Sign in to MDR Accounting'}<ChevronRight size={17}/></>}</button>
        </form>
        <div className="login-security"><ShieldCheck size={15}/><span>Protected by Laravel Sanctum</span></div>
      </div>
      <p className="login-copyright">© 2026 MDR Accounting · Internal use only</p>
    </section>
  </main>;
}

function App() {
  const [session, setSession] = useState(() => authSession.user());
  const [sessionReady, setSessionReady] = useState(() => Boolean(authSession.token() && authSession.user()));
  const authTabBridge = useRef(null);
  const [authMode, setAuthMode] = useState(() => window.location.pathname === '/register' ? 'register' : 'login');
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [active, setActive] = useState(() => pageFromPath(window.location.pathname));
  const [menuOpen, setMenuOpen] = useState(false);
  const [chequeDepositOpen, setChequeDepositOpen] = useState(false);
  const [chequeRefreshVersion, setChequeRefreshVersion] = useState(0);
  const navigate = (page, resourceId = null, options = {}) => {
    visitPath(pagePath(page, resourceId, options));
  };

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
      setActive(pageFromPath(window.location.pathname));
      if (window.location.pathname === '/login' || window.location.pathname === '/register') {
        setAuthMode(window.location.pathname === '/register' ? 'register' : 'login');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const clearExpiredSession = () => {
      authSession.clear();
      setSession(null);
      setSessionReady(true);
      authTabBridge.current?.announceClear();
    };
    authTabBridge.current = createAuthTabBridge({
      onSession: user => setSession(user),
      onClear: () => setSession(null),
      onReady: () => setSessionReady(true),
    });
    window.addEventListener('accounting:unauthorized', clearExpiredSession);
    return () => {
      window.removeEventListener('accounting:unauthorized', clearExpiredSession);
      authTabBridge.current?.close();
      authTabBridge.current = null;
    };
  }, []);

  const logout = async () => {
    try { await authApi.logout(); } catch { /* Clear the local session even if the token already expired. */ }
    authSession.clear();
    authTabBridge.current?.announceClear();
    setSession(null);
  };

  const page = useMemo(() => {
    if (active === 'dashboard') return <Dashboard onNavigate={navigate}/>;
    if (active === 'cash-balance') return <CashBalancePage onOpenAccount={id => navigate('accounts', id)}/>;
    if (active === 'payables') return <PayablesPage/>;
    if (active === 'forecast') return <ForecastPage/>;
    if (active === 'delivery-payables') return <DeliveryPayablesPage key="delivery-payables-open" initialStatus="open"/>;
    if (active === 'delivery-payables-list') return <DeliveryPayablesPage key="delivery-payables-list" initialStatus="all"/>;
    if (active === 'collections') return <CollectionsPage/>;
    if (active === 'user-accounts') {
      const creatingAccount = currentPath === '/user-accounts/new';
      const editAccountId = currentPath.match(/^\/user-accounts\/([^/]+)\/edit$/)?.[1];
      const accountId = currentPath.match(/^\/user-accounts\/([^/]+)$/)?.[1];
      const selectedId = decodeURIComponent(editAccountId || accountId || '');
      const view = creatingAccount ? 'new' : editAccountId ? 'edit' : accountId ? 'detail' : 'list';
      return <UserAccountsWorkspace
        view={view}
        accountId={selectedId || null}
        onList={() => navigate('user-accounts')}
        onCreate={() => navigate('user-accounts', null, { view: 'new' })}
        onView={id => navigate('user-accounts', id)}
        onEdit={id => navigate('user-accounts', id, { view: 'edit' })}
        onSaved={id => navigate('user-accounts', id)}
      />;
    }
    if (active === 'accounts') {
      if (currentPath === pagePath('accounts', null, { view: 'disabled' })) {
        return <AccountsPage key="disabled" enabled={false}/>;
      }
      const returnToAccounts = (_id, enabled) => navigate('accounts', null, { view: enabled ? undefined : 'disabled' });
      const creatingAccount = currentPath === '/financial-accounts/new';
      const adjustmentAccountId = currentPath.match(/^\/financial-accounts\/([^/]+)\/adjustments$/)?.[1];
      const editAccountId = currentPath.match(/^\/financial-accounts\/([^/]+)\/edit$/)?.[1];
      const accountId = currentPath.match(/^\/financial-accounts\/([^/]+)$/)?.[1];
      if (adjustmentAccountId) {
        const decodedId = decodeURIComponent(adjustmentAccountId);
        const params = new URLSearchParams(window.location.search);
        const asOf = params.get('as_of');
        const from = params.get('from');
        const onBack = from === 'credit-card' ? () => navigate('credit-cards', decodedId, { asOf }) : () => navigate('accounts', decodedId);
        return <FinancialAccountAdjustmentsPage accountId={decodedId} onBack={onBack}/>;
      }
      if (editAccountId) {
        const decodedId = decodeURIComponent(editAccountId);
        return <FinancialAccountEditPage accountId={decodedId} onBack={() => navigate('accounts', decodedId)} onSaved={returnToAccounts}/>;
      }
      if (creatingAccount) {
        return <FinancialAccountEditPage onBack={() => navigate('accounts')} onSaved={returnToAccounts}/>;
      }
      return accountId
        ? <AccountTransactionsPage accountId={decodeURIComponent(accountId)} onBack={() => navigate('accounts')} onEdit={() => navigate('accounts', decodeURIComponent(accountId), { view: 'edit' })} onAdjust={() => navigate('accounts', decodeURIComponent(accountId), { view: 'adjustments' })}/>
        : <AccountsPage key="enabled"/>;
    }
    if (active === 'payments') return <PaymentsPage direction="out"/>;
    if (active === 'voided-payments') return <VoidedPaymentsPage/>;
    if (active === 'customer-credit') return <CustomerCreditPage/>;
    if (active === 'customer-credit-history') return <CustomerCreditHistoryPage key={window.location.search}/>;
    if (active === 'customer-credit-payment-methods') return <CustomerCreditPaymentMethodsPage/>;
    if (active === 'customer-credit-payment-method-history') return <CustomerCreditPaymentMethodHistoryPage key={window.location.search}/>;
    if (active === 'customer-credit-movements') return <CustomerCreditMovementsPage key={window.location.search}/>;
    if (active === 'refunds') return <CustomerRefundsPage onViewList={() => navigate('refund-list')}/>;
    if (active === 'refund-list') return <CustomerRefundListPage onNewRefund={() => navigate('refunds')}/>;
    if (active === 'upcoming-dues') return <UpcomingDuesPage/>;
    if (active === 'reconciliation') return <ReconciliationPage/>;
    if (active === 'transfers') return <TransfersPage onViewHistory={() => navigate('transfer-history')}/>;
    if (active === 'transfer-history') return <TransferHistoryPage onNewTransfer={() => navigate('transfers')}/>;
    if (active === 'credit-cards') {
      const creatingCard = currentPath === '/credit-cards/new';
      const upcomingCards = currentPath === '/credit-cards/upcoming';
      const issueCards = currentPath === '/credit-cards/issues';
      const paidCards = currentPath === '/credit-cards/paid';
      const adjustmentCardId = currentPath.match(/^\/credit-cards\/([^/]+)\/adjustments$/)?.[1];
      const cardId = !creatingCard && !upcomingCards && !issueCards && !paidCards ? currentPath.match(/^\/credit-cards\/([^/]+)$/)?.[1] : null;
      if (creatingCard) {
        return <CreditCardTransactionPage/>;
      }
      if (paidCards) {
        return <CreditCardPaidTransactionsPage/>;
      }
      if (adjustmentCardId) {
        const decodedId = decodeURIComponent(adjustmentCardId);
        const asOf = new URLSearchParams(window.location.search).get('as_of');
        return <CreditCardAdjustmentsPage cardId={decodedId} onBack={() => navigate('credit-cards', decodedId, { asOf })}/>;
      }
      return cardId
        ? <CreditCardAccountDetailPage cardId={decodeURIComponent(cardId)}/>
        : <CreditCardsPage view={upcomingCards ? 'upcoming' : issueCards ? 'issues' : 'list'}/>;
    }
    if (active === 'loans') {
      const loanView = currentPath === '/loans/new' ? 'new' : currentPath === '/loans/upcoming' ? 'upcoming' : currentPath === '/loans/issues' ? 'issues' : currentPath === '/loans/paid' ? 'paid' : 'list';
      const loanId = loanView === 'list' ? currentPath.match(/^\/loans\/([^/]+)$/)?.[1] : null;
      return <LoansPage view={loanView} selectedLoanId={loanId ? decodeURIComponent(loanId) : null} onSelectLoan={id => navigate('loans', id)} onBack={() => navigate('loans')} onAddLoan={() => navigate('loans', null, { view: 'new' })}/>;
    }
    if (active === 'cheques') {
      const bankAccountId = currentPath.match(/^\/cheques\/banks\/([^/]+)\/dues$/)?.[1];
      const paidChequeId = currentPath.match(/^\/cheques\/paid\/([^/]+)$/)?.[1];
      const checkingAccountId = currentPath.match(/^\/cheques\/checking-accounts\/([^/]+)$/)?.[1];
      const chequeView = currentPath === '/cheques/new' ? 'new' : bankAccountId ? 'bank-dues' : currentPath === '/cheques/due' ? 'due' : currentPath === '/cheques/issues' ? 'issues' : paidChequeId ? 'paid-detail' : currentPath === '/cheques/paid' ? 'paid' : checkingAccountId ? 'checking-account-detail' : currentPath === '/cheques/checking-accounts' ? 'checking-accounts' : 'list';
      return <ChequesWorkspace view={chequeView} bankAccountId={bankAccountId ? decodeURIComponent(bankAccountId) : null} chequeId={paidChequeId ? decodeURIComponent(paidChequeId) : null} checkingAccountId={checkingAccountId ? decodeURIComponent(checkingAccountId) : null} refreshVersion={chequeRefreshVersion} onNavigate={(view, id = null) => navigate('cheques', id, { view })}/>;
    }
    if (active === 'expenses') {
      const expenseView = currentPath.match(/^\/expenses\/([^/]+)$/)?.[1] || 'ledger';
      return <ExpensesWorkspace view={expenseView} onNavigate={view => navigate('expenses', null, { view })} user={session}/>;
    }
    if (active === 'ledger') return <GeneralLedgerPage/>;
    if (active === 'reports') return <ReportsPage/>;
    if (active === 'interbranch') return <InterbranchPage/>;
    return <PlaceholderPage active={active}/>;
  }, [active, currentPath, session, chequeRefreshVersion]);
  const changeAuthMode = nextMode => {
    const nextPath = nextMode === 'register' ? '/register' : '/login';
    visitPath(nextPath, { replace: true });
    setAuthMode(nextMode);
  };
  const completeAuthentication = user => {
    setSession(user);
    setSessionReady(true);
    const token = authSession.token();
    if (token) authTabBridge.current?.announce(token, user);
    navigate('dashboard');
  };
  if (!sessionReady) return <main className="login-page auth-session-loading" aria-label="Restoring accounting session"><RefreshCw className="spin" size={24}/><span>Restoring your session…</span></main>;
  if (!session) return <LoginPage mode={authMode} onModeChange={changeAuthMode} onAuthenticated={completeAuthentication}/>;
  return <div className="app-shell"><Sidebar active={active} currentPath={currentPath} setActive={navigate} open={menuOpen} close={()=>setMenuOpen(false)} user={session} onLogout={logout}/><div className="main-shell"><Header active={active} onMenu={()=>setMenuOpen(true)} onChequeDeposit={()=>setChequeDepositOpen(true)} isCheckingAccounts={currentPath === '/cheques/checking-accounts'}/><Suspense fallback={<main className="content inner-page"><section className="panel transaction-state"><RefreshCw className="spin" size={22}/><strong>Loading workspace…</strong></section></main>}>{page}</Suspense></div><Suspense fallback={null}>{chequeDepositOpen && <ChequeDepositDialog onClose={()=>setChequeDepositOpen(false)} onDeposited={()=>{ setChequeDepositOpen(false); setChequeRefreshVersion(value => value + 1); }}/>}</Suspense></div>;
}

createRoot(document.getElementById('root')).render(<App />);
