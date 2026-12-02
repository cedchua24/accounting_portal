import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, List } from 'lucide-react';
import { AppLink } from './navigation.jsx';
import './due-calendar.css';

const localDate = value => {
  const match = String(value || '').match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : '';
};

const monthKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
const isoDate = date => `${monthKey(date)}-${String(date.getDate()).padStart(2, '0')}`;
const money = (amount, currency = 'PHP') => new Intl.NumberFormat('en-PH', {
  style: 'currency', currency: currency || 'PHP', maximumFractionDigits: 2,
}).format(Number(amount || 0));

export function DueViewToggle({ value, onChange }) {
  return <div className="due-view-toggle" aria-label="Due view">
    <button type="button" className={value === 'list' ? 'active' : ''} onClick={() => onChange('list')}><List size={15}/>List</button>
    <button type="button" className={value === 'calendar' ? 'active' : ''} onClick={() => onChange('calendar')}><CalendarDays size={15}/>Calendar</button>
  </div>;
}

export function DueCalendar({ items = [], emptyCopy = 'No dues are scheduled in this month.' }) {
  const firstDue = items.map(item => localDate(item.dueDate)).find(Boolean);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    if (firstDue && !items.some(item => localDate(item.dueDate).startsWith(monthKey(now)))) return new Date(`${firstDue.slice(0, 7)}-01T00:00:00`);
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const cells = useMemo(() => {
    const start = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start); date.setDate(start.getDate() + index); return date;
    });
  }, [visibleMonth]);
  const byDate = useMemo(() => items.reduce((map, item) => {
    const key = localDate(item.dueDate);
    if (key) (map[key] ||= []).push(item);
    return map;
  }, {}), [items]);
  const monthItems = items.filter(item => localDate(item.dueDate).startsWith(monthKey(visibleMonth)));
  const move = amount => setVisibleMonth(current => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  const goToday = () => { const date = new Date(); setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1)); };
  const today = isoDate(new Date());
  return <div className="due-calendar-wrap">
    <div className="due-calendar-toolbar">
      <div><strong>{visibleMonth.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}</strong><small>{monthItems.length} due item{monthItems.length === 1 ? '' : 's'} this month</small></div>
      <div><button type="button" onClick={() => move(-1)} aria-label="Previous month"><ChevronLeft size={17}/></button><button type="button" className="today" onClick={goToday}>Today</button><button type="button" onClick={() => move(1)} aria-label="Next month"><ChevronRight size={17}/></button></div>
    </div>
    <div className="due-calendar-weekdays">{['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(day => <span key={day}>{day}</span>)}</div>
    <div className="due-calendar-grid">
      {cells.map(date => {
        const key = isoDate(date); const events = byDate[key] || []; const outside = date.getMonth() !== visibleMonth.getMonth();
        return <div key={key} className={`due-calendar-day${outside ? ' outside' : ''}${key === today ? ' current' : ''}`}>
          <span className="due-calendar-day-number">{date.getDate()}</span>
          <div className="due-calendar-events">{events.slice(0, 3).map(item => {
            const content = <><span><b>{item.keyword || 'DUE'}</b>{item.title}</span><strong>{money(item.amount, item.currency)}</strong></>;
            return item.href ? <AppLink key={item.key} href={item.href} className={`due-calendar-event ${item.tone || ''}`} title={`${item.keyword || 'Due'}: ${item.title}`}>{content}</AppLink> : <div key={item.key} className={`due-calendar-event ${item.tone || ''}`}>{content}</div>;
          })}{events.length > 3 && <small className="due-calendar-more">+{events.length - 3} more</small>}</div>
        </div>;
      })}
    </div>
    {!monthItems.length && <div className="due-calendar-empty"><CalendarDays size={22}/><span>{emptyCopy}</span></div>}
  </div>;
}
