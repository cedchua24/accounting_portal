import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarDays, CircleHelp, RefreshCw, TrendingUp, WalletCards } from 'lucide-react';
import { accountingApi } from './api.js';
import './forecast.css';
import './forecast-summary.css';

const money = value => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 }).format(Number(value || 0));
const percentValue = value => Math.max(0, Number(value || 0)) / 100;

export default function ForecastPage() {
  const defaultMonth = useMemo(() => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }, []);
  const [periodScope, setPeriodScope] = useState('week');
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const granularity = periodScope === 'week' ? 'weekly' : 'monthly';
  const [scenario, setScenario] = useState('expected');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [customized, setCustomized] = useState(false);
  const [assumptions, setAssumptions] = useState({ monthlySales: '0', collectionRate: '100', paymentRate: '0', reserve: '0' });

  useEffect(() => {
    let current = true;
    setLoading(true); setError('');
    const params = new URLSearchParams({ granularity, scope: periodScope });
    if (periodScope === 'month') params.set('month', selectedMonth);
    accountingApi.cashForecast(`?${params.toString()}`)
      .then(result => {
        if (!current) return;
        setData(result);
        if (!customized) {
          setAssumptions({
            monthlySales: String(Number(result.history?.monthly_sales_average || 0).toFixed(2)),
            collectionRate: String((Number(result.history?.collection_rate ?? 1) * 100).toFixed(1)),
            paymentRate: String((Number(result.history?.sales_linked_payment_rate || 0) * 100).toFixed(1)),
            reserve: '0',
          });
        }
      })
      .catch(requestError => current && setError(requestError.message || 'Forecast data could not be loaded.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [granularity, periodScope, selectedMonth, refreshVersion]);

  const scenarioFactor = Number(data?.scenario_factors?.[scenario] ?? 1);
  const forecast = useMemo(() => {
    let opening = Number(data?.current_available_money || 0);
    const monthlySales = Math.max(0, Number(assumptions.monthlySales || 0));
    const collectionRate = percentValue(assumptions.collectionRate);
    const paymentRate = percentValue(assumptions.paymentRate);
    const reserve = Math.max(0, Number(assumptions.reserve || 0));
    return (data?.periods || []).map(period => {
      const predictedSales = monthlySales * (Number(period.days || 0) / 30.4375) * scenarioFactor;
      const predictedCollections = predictedSales * collectionRate;
      const salesLinkedPayments = predictedSales * paymentRate;
      const knownPayables = Number(period.known_payables || 0);
      const requiredPayments = knownPayables + salesLinkedPayments;
      const calculatedEnding = opening + predictedCollections - requiredPayments;
      const fundingGap = Math.max(0, reserve - calculatedEnding);
      const ending = Math.max(0, calculatedEnding);
      const row = { ...period, opening, predictedSales, predictedCollections, salesLinkedPayments, knownPayables, requiredPayments, ending, fundingGap };
      opening = ending;
      return row;
    });
  }, [data, assumptions, scenarioFactor]);

  const totals = forecast.reduce((sum, row) => ({
    sales: sum.sales + row.predictedSales,
    collections: sum.collections + row.predictedCollections,
    payments: sum.payments + row.requiredPayments,
    known: sum.known + row.knownPayables,
  }), { sales: 0, collections: 0, payments: 0, known: 0 });
  const endingBalance = forecast.at(-1)?.ending ?? Number(data?.current_available_money || 0);
  const lowestBalance = forecast.length ? Math.min(...forecast.map(row => row.ending)) : endingBalance;
  const totalGap = Math.max(0, ...forecast.map(row => row.fundingGap), 0);
  const chartMax = Math.max(1, ...forecast.map(row => Math.abs(row.ending)));
  const currentPeriod = forecast[0] || null;
  const paymentPlan = useMemo(() => {
    if (!currentPeriod) return { allocations: [], collectionUse: 0, gap: 0, coverage: 0 };
    let remaining = currentPeriod.requiredPayments;
    const allocations = (data?.available_accounts || []).map(account => {
      const amount = Math.min(remaining, Number(account.available_balance || 0));
      remaining = Math.max(0, remaining - amount);
      return { ...account, amount };
    }).filter(account => account.amount > 0);
    const collectionUse = Math.min(remaining, currentPeriod.predictedCollections);
    remaining = Math.max(0, remaining - collectionUse);
    const covered = Math.max(0, currentPeriod.requiredPayments - remaining);
    return {
      allocations,
      collectionUse,
      gap: remaining,
      coverage: currentPeriod.requiredPayments > 0 ? Math.min(100, covered / currentPeriod.requiredPayments * 100) : 100,
    };
  }, [currentPeriod, data]);
  const changeAssumption = event => {
    setCustomized(true);
    setAssumptions(current => ({ ...current, [event.target.name]: event.target.value }));
  };
  const periodDescription = periodScope === 'week' ? 'this week' : periodScope === 'month' ? 'through the selected month' : 'through all recorded due dates';
  const duePeriodLabel = periodScope === 'week' ? 'this week' : periodScope === 'month' ? 'through this month' : 'overall';
  const endingPeriodLabel = periodScope === 'week' ? 'Money left at week-end' : periodScope === 'month' ? 'Money left at month-end' : 'Money left after all recorded dues';
  const resultsTitle = periodScope === 'week' ? 'This week' : periodScope === 'month' ? 'Selected month' : 'Overall';

  return <main className="content inner-page forecast-page">
    <div className="title-row forecast-title-row"><div><p className="eyebrow">PLANNING</p><h1>Cash forecasting</h1><p>Prepare for every payment due {periodDescription} and see exactly how available money can cover it.</p></div><div className="forecast-title-actions"><div className="forecast-period-switch"><button className={periodScope === 'week' ? 'active' : ''} onClick={() => setPeriodScope('week')}>This week</button><button className={periodScope === 'month' ? 'active' : ''} onClick={() => setPeriodScope('month')}>Month</button><button className={periodScope === 'overall' ? 'active' : ''} onClick={() => setPeriodScope('overall')}>Overall</button></div>{periodScope === 'month' && <label className="forecast-month-choice"><span>Forecast month</span><input type="month" min={defaultMonth} value={selectedMonth} onChange={event => setSelectedMonth(event.target.value || defaultMonth)}/></label>}<button className="secondary-button" onClick={() => setRefreshVersion(value => value + 1)} disabled={loading}><RefreshCw className={loading ? 'spin' : ''} size={16}/>Refresh</button></div></div>

    {loading && <section className="panel forecast-state"><RefreshCw className="spin" size={23}/><h2>Building cash forecast…</h2><p>Combining balances, sales history, and all recorded payables.</p></section>}
    {!loading && error && <section className="panel forecast-state error-state"><CircleHelp size={23}/><h2>Forecast unavailable</h2><p>{error}</p><button className="secondary-button" onClick={() => setRefreshVersion(value => value + 1)}>Try again</button></section>}
    {!loading && !error && data && <>
      <section className={`forecast-money-overview ${paymentPlan.gap > 0 ? 'needs-funds' : 'fully-funded'}`}>
        <div className="forecast-money-focus">
          <article className="money-ready"><span>Money available now</span><strong>{money(data.current_available_money)}</strong><small>Cash, bank, and e-wallet across {data.liquid_account_count} active account{Number(data.liquid_account_count) === 1 ? '' : 's'}</small></article>
          <article className="money-due"><span>Total payments due {duePeriodLabel}</span><strong>{money(totals.payments)}</strong><small>{money(totals.known)} is already committed</small></article>
          <article className="money-needed"><span>Still need to prepare</span><strong>{money(paymentPlan.gap)}</strong><small>{paymentPlan.gap > 0 ? 'Additional money required to cover every payment' : 'All recorded payments are covered'}</small></article>
        </div>
        <div className="forecast-funding-status">
          <div><span><b>{paymentPlan.coverage.toFixed(0)}% funded</b><small>{money(Math.max(0, Number(currentPeriod?.requiredPayments || 0) - paymentPlan.gap))} of {money(currentPeriod?.requiredPayments)} is ready</small></span><strong>{paymentPlan.gap > 0 ? `${money(paymentPlan.gap)} missing` : 'Fully covered'}</strong></div>
          <div className="forecast-funding-track"><i style={{width: `${paymentPlan.coverage}%`}}/></div>
        </div>
        <div className="forecast-money-support">
          <article><span>Expected collections</span><strong>{money(totals.collections)}</strong><small>{scenario} sales scenario</small></article>
          <article><span>{endingPeriodLabel}</span><strong>{money(endingBalance)}</strong><small>After all forecast payments</small></article>
        </div>
      </section>

      {totalGap > 0 && <div className="forecast-warning"><AlertTriangle size={18}/><span><strong>Funding attention needed</strong>Your minimum reserve is short by as much as {money(totalGap)} during this forecast.</span></div>}

      {currentPeriod && <section className={`panel forecast-readiness ${paymentPlan.gap > 0 ? 'needs-funds' : 'ready'}`}>
        <div className="forecast-readiness-head"><div><span className="readiness-icon">{paymentPlan.gap > 0 ? <AlertTriangle size={21}/> : <WalletCards size={21}/>}</span><div><p>PAYMENT READINESS · {currentPeriod.label}</p><h2>{currentPeriod.requiredPayments <= 0 ? 'No payments need funding yet' : paymentPlan.gap > 0 ? `Prepare ${money(paymentPlan.gap)} more` : 'You can cover the upcoming payments'}</h2><span>{currentPeriod.requiredPayments <= 0 ? 'No recorded dues fall inside this period.' : `${money(currentPeriod.requiredPayments)} must be ready before the period ends.`}</span></div></div><strong>{paymentPlan.coverage.toFixed(0)}% covered</strong></div>
        <div className="forecast-coverage"><i style={{width: `${paymentPlan.coverage}%`}}/></div>
        <div className="forecast-readiness-grid">
          <div className="forecast-funding-plan"><h3>How to fund the payments</h3>{currentPeriod.requiredPayments <= 0 && <p className="forecast-plan-empty">There is nothing to allocate for this period.</p>}{paymentPlan.allocations.map(account => <div className="forecast-funding-row" key={account.id}><span><b>{account.name}</b><small>{[account.institution, account.masked_account_number].filter(Boolean).join(' · ') || account.type.replaceAll('_', ' ')}</small></span><strong>{money(account.amount)}</strong></div>)}{paymentPlan.collectionUse > 0 && <div className="forecast-funding-row expected"><span><b>Expected collections</b><small>Predicted cash received during this period</small></span><strong>{money(paymentPlan.collectionUse)}</strong></div>}{paymentPlan.gap > 0 && <div className="forecast-funding-row gap"><span><b>Still needed</b><small>Increase collections, reduce costs, or add funds</small></span><strong>{money(paymentPlan.gap)}</strong></div>}</div>
          <div className="forecast-due-plan"><h3>Upcoming payments to prepare</h3>{!(currentPeriod.payable_items || []).length && <p className="forecast-plan-empty">No credit-card, loan, cheque, or delivery dues are recorded for this period.</p>}{(currentPeriod.payable_items || []).map((item, index) => <div className="forecast-due-row" key={`${item.type}-${item.due_date}-${index}`}><span><em>{String(item.type).replaceAll('_', ' ')}</em><b>{item.title}</b><small>{item.due_date < data.as_of ? `Overdue · ${item.due_date}` : `Due ${item.due_date}`}</small></span><strong>{money(item.amount)}</strong></div>)}{currentPeriod.salesLinkedPayments > 0 && <div className="forecast-due-row variable"><span><em>sales-linked</em><b>Additional cost for predicted sales</b><small>{assumptions.paymentRate}% of predicted sales</small></span><strong>{money(currentPeriod.salesLinkedPayments)}</strong></div>}</div>
        </div>
      </section>}

      <section className="panel forecast-controls">
        <div className="forecast-controls-head"><div><h2>Forecast assumptions</h2><p>Historical data fills these values automatically. Adjust them to test a different sales plan.</p></div><div className="forecast-scenarios">{[['conservative','Conservative'],['expected','Expected'],['optimistic','Optimistic']].map(([value,label]) => <button key={value} className={scenario === value ? 'active' : ''} onClick={() => setScenario(value)}>{label}<small>{Math.round(Number(data.scenario_factors?.[value] || 1) * 100)}%</small></button>)}</div></div>
        <div className="forecast-assumptions">
          <label>Predicted monthly sales<div><span>₱</span><input name="monthlySales" type="number" min="0" step="100" value={assumptions.monthlySales} onChange={changeAssumption}/></div><small>Based on the last six completed months</small></label>
          <label>Expected collection rate<div><input name="collectionRate" type="number" min="0" max="120" step="0.1" value={assumptions.collectionRate} onChange={changeAssumption}/><span>%</span></div><small>How much predicted sales becomes cash</small></label>
          <label>Sales-linked payment rate<div><input name="paymentRate" type="number" min="0" max="200" step="0.1" value={assumptions.paymentRate} onChange={changeAssumption}/><span>%</span></div><small>Additional costs needed to support sales</small></label>
          <label>Minimum cash reserve<div><span>₱</span><input name="reserve" type="number" min="0" step="100" value={assumptions.reserve} onChange={changeAssumption}/></div><small>Warn when projected money falls below this</small></label>
        </div>
        <div className="forecast-history-note"><CalendarDays size={16}/><span>Historical basis: {data.history.day_from} to {data.history.day_to} · Sales {money(data.history.sales)} · Collections {money(data.history.collections)} · Payments {money(data.history.payments)}</span></div>
      </section>

      <section className="panel forecast-results">
        <div className="forecast-results-head"><div><TrendingUp size={19}/><span><h2>{resultsTitle} projected position</h2><p>Current money plus expected collections, less all payment needs.</p></span></div><div className="forecast-legend"><span><i className="collection"/>Collections</span><span><i className="payment"/>Payments</span><span><i className="ending"/>Ending money</span></div></div>
        <div className="forecast-mini-chart">{forecast.map(row => <div className="forecast-chart-column" key={row.key}><div className="forecast-chart-value">{money(row.ending)}</div><div className="forecast-chart-track"><i className={row.ending < 0 ? 'negative' : ''} style={{height: `${Math.max(4, Math.abs(row.ending) / chartMax * 100)}%`}}/></div><small>{periodScope === 'overall' ? 'Overall' : granularity === 'weekly' ? row.label.split(' – ')[0] : row.label.replace(/ \d{4}/, '')}</small></div>)}</div>
        <div className="forecast-table"><div className="forecast-row head"><span>Period</span><span>Predicted sales</span><span>Cash collections</span><span>Known payables</span><span>Sales-linked payments</span><span>Total payment needed</span><span>Ending money</span></div>{forecast.map(row => <div className={`forecast-row ${row.ending < 0 || row.fundingGap > 0 ? 'at-risk' : ''}`} key={row.key}><span><strong>{row.label}</strong><small>{row.days} forecast day{row.days === 1 ? '' : 's'} · {row.payable_count} committed due{row.payable_count === 1 ? '' : 's'}</small></span><span><strong>{money(row.predictedSales)}</strong><small>{scenario}</small></span><span className="positive"><strong>{money(row.predictedCollections)}</strong><small>{assumptions.collectionRate}% collected</small></span><span><strong>{money(row.knownPayables)}</strong><small>CC {money(row.payables_by_type.credit_cards)} · Loan {money(row.payables_by_type.loans)} · Cheque {money(row.payables_by_type.cheques)} · Delivery {money(row.payables_by_type.delivery_fees)}</small></span><span><strong>{money(row.salesLinkedPayments)}</strong><small>{assumptions.paymentRate}% of predicted sales</small></span><span className="negative"><strong>{money(row.requiredPayments)}</strong><small>Known + sales-linked</small></span><span className={row.ending < 0 ? 'negative' : 'ending'}><strong>{money(row.ending)}</strong>{row.fundingGap > 0 ? <small>Needs {money(row.fundingGap)}</small> : <small>After all payments</small>}</span></div>)}</div>
        {!forecast.length && <div className="forecast-state"><WalletCards size={22}/><h2>No forecast periods</h2></div>}
      </section>
    </>}
  </main>;
}
