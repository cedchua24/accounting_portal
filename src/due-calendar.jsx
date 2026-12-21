import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, List } from 'lucide-react';
import { AppLink } from './navigation.jsx';
import './due-calendar.css';
import './due-calendar-weekly.css';

const localDate = value => {
  const match = String(value || '').match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : '';
};

const monthKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
const isoDate = date => `${monthKey(date)}-${String(date.getDate()).padStart(2, '0')}`;
const startOfWeek = value => {
  const date = new Date(value.getFullYear(), value.getMonth(), value.getDate());
  date.setDate(date.getDate() + (date.getDay() === 0 ? -6 : 1 - date.getDay()));
  return date;
};
const money = (amount, currency = 'PHP') => new Intl.NumberFormat('en-PH', {
  style: 'currency', currency: currency || 'PHP', maximumFractionDigits: 2,
}).format(Number(amount || 0));

export function DueViewToggle({ value, onChange }) {
  return <div className="due-view-toggle" aria-label="Due view">
    <button type="button" className={value === 'list' ? 'active' : ''} onClick={() => onChange('list')}><List size={15}/>List</button>
    <button type="button" className={value === 'calendar' ? 'active' : ''} onClick={() => onChange('calendar')}><CalendarDays size={15}/>Calendar</button>
  </div>;
}

export function DueCalendar({ items = [], emptyCopy = 'No dues are scheduled in this month.', periodMode: fixedPeriodMode = '', anchorDate: fixedAnchorDate = '' }) {
  const [localPeriodMode, setLocalPeriodMode] = useState('week');
  const [localAnchorDate, setLocalAnchorDate] = useState(() => new Date());
  const periodMode = fixedPeriodMode || localPeriodMode;
  const anchorDate = fixedAnchorDate ? new Date(`${fixedAnchorDate}T00:00:00`) : localAnchorDate;
  const cells = useMemo(() => {
    const start = periodMode === 'week'
      ? startOfWeek(anchorDate)
      : new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    if (periodMode === 'month') start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: periodMode === 'week' ? 7 : 42 }, (_, index) => {
      const date = new Date(start); date.setDate(start.getDate() + index); return date;
    });
  }, [anchorDate, periodMode]);
  const byDate = useMemo(() => items.reduce((map, item) => {
    const key = localDate(item.dueDate);
    if (key) (map[key] ||= []).push(item);
    return map;
  }, {}), [items]);
  const rangeStart = isoDate(cells[0]);
  const rangeEnd = isoDate(cells[cells.length - 1]);
  const rangeItems = items.filter(item => { const date = localDate(item.dueDate); return date >= rangeStart && date <= rangeEnd; });
  const move = amount => setLocalAnchorDate(current => {
    const date = new Date(current);
    if (periodMode === 'week') date.setDate(date.getDate() + amount * 7);
    else date.setMonth(date.getMonth() + amount, 1);
    return date;
  });
  const goToday = () => setLocalAnchorDate(new Date());
  const switchPeriod = value => { setLocalPeriodMode(value); setLocalAnchorDate(new Date()); };
  const today = isoDate(new Date());
  const periodLabel = periodMode === 'week'
    ? `${cells[0].toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })} – ${cells[6].toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}`
    : anchorDate.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
  const weekdays = periodMode === 'week'
    ? cells.map(date => date.toLocaleDateString('en-PH', { weekday: 'long' }))
    : ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  return <div className="due-calendar-wrap">
    <div className="due-calendar-toolbar">
      <div><strong>{periodLabel}</strong><small>{rangeItems.length} due item{rangeItems.length === 1 ? '' : 's'} this {periodMode}</small></div>
      {!fixedPeriodMode && <div><div className="due-view-toggle"><button type="button" className={periodMode === 'week' ? 'active' : ''} onClick={() => switchPeriod('week')}>Week</button><button type="button" className={periodMode === 'month' ? 'active' : ''} onClick={() => switchPeriod('month')}>Month</button></div><div><button type="button" onClick={() => move(-1)} aria-label={`Previous ${periodMode}`}><ChevronLeft size={17}/></button><button type="button" className="today" onClick={goToday}>Today</button><button type="button" onClick={() => move(1)} aria-label={`Next ${periodMode}`}><ChevronRight size={17}/></button></div></div>}
    </div>
    <div className="due-calendar-weekdays">{weekdays.map(day => <span key={day}>{day}</span>)}</div>
    <div className={`due-calendar-grid ${periodMode === 'week' ? 'weekly' : ''}`}>
      {cells.map(date => {
        const key = isoDate(date); const events = byDate[key] || []; const outside = periodMode === 'month' && date.getMonth() !== anchorDate.getMonth();
        return <div key={key} className={`due-calendar-day${outside ? ' outside' : ''}${key === today ? ' current' : ''}`}>
          <span className="due-calendar-day-number">{date.getDate()}</span>
          <div className="due-calendar-events">{events.slice(0, 3).map(item => {
            const content = <><span><b>{item.keyword || 'DUE'}</b>{item.title}</span><strong>{money(item.amount, item.currency)}</strong></>;
            return item.href ? <AppLink key={item.key} href={item.href} className={`due-calendar-event ${item.tone || ''}`} title={`${item.keyword || 'Due'}: ${item.title}`}>{content}</AppLink> : <div key={item.key} className={`due-calendar-event ${item.tone || ''}`}>{content}</div>;
          })}{events.length > 3 && <small className="due-calendar-more">+{events.length - 3} more</small>}</div>
        </div>;
      })}
    </div>
    {!rangeItems.length && <div className="due-calendar-empty"><CalendarDays size={22}/><span>{emptyCopy.replace('this month', `this ${periodMode}`)}</span></div>}
  </div>;
}
