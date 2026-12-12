// Repeating tasks: what a rule looks like, what it means, and when the next one is due.
// A rule is plain text so it travels through the database and sync unchanged:
//   daily | yearly | weekly:1,3,5 (days of the week, 0 = Sunday) | every:3 (every 3 days)
//   monthly:31 (that day of every month; the last day in shorter months) | monthly (older form, no day)
//   nth:-1,0 (the last Sunday of each month; nth:1,1 is the first Monday)
// daily and every:N count from the day you FINISH (or from the due date if you finish early).
// The calendar rules (weekly, monthly, yearly, nth) stay on their dates: the next date after today, from the due date.
import { ymd } from './dates.js';

const RULE = /^(daily|monthly(:([1-9]|[12]\d|3[01]))?|yearly|weekly:[0-6](,[0-6])*|every:[1-9]\d{0,2}|nth:(-1|[1-4]),[0-6])$/;
export const cleanRule = (r) => (typeof r === 'string' && RULE.test(r) ? r : null);

const at = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };   // noon: safe across clock changes
const plus = (date, n) => { const d = new Date(date); d.setDate(d.getDate() + n); return d; };
export const weekdayOf = (s) => at(s).getDay();

// Which day to count from: today, unless the task was not due yet (finished early), then its due date.
export const countFrom = (due, today) => (due && due > today ? due : today);

// The nth (1 to 4) or last (-1) given weekday of a month, as a Date.
function nthWeekday(year, month, n, weekday) {
  if (n > 0) {
    const first = new Date(year, month, 1, 12), shift = (weekday - first.getDay() + 7) % 7;
    return new Date(year, month, 1 + shift + (n - 1) * 7, 12);
  }
  const last = new Date(year, month + 1, 0, 12), back = (last.getDay() - weekday + 7) % 7;
  return new Date(year, month, last.getDate() - back, 12);
}

// The next due date after finishing on `from` ('YYYY-MM-DD'), or null if the rule is not valid.
export function nextDue(rule, from) {
  rule = cleanRule(rule);
  if (!rule) return null;
  const start = at(from);
  if (rule === 'daily') return ymd(plus(start, 1));
  if (rule.startsWith('every:')) return ymd(plus(start, Number(rule.slice(6))));
  if (rule.startsWith('weekly:')) {
    const days = new Set(rule.slice(7).split(',').map(Number));
    for (let k = 1; k <= 7; k++) if (days.has(plus(start, k).getDay())) return ymd(plus(start, k));
  }
  if (rule === 'yearly') {   // same date next year (29 February becomes 28 February in other years)
    const y = start.getFullYear() + 1, last = new Date(y, start.getMonth() + 1, 0).getDate();
    return ymd(new Date(y, start.getMonth(), Math.min(start.getDate(), last), 12));
  }
  if (rule.startsWith('nth:')) {
    const [n, wd] = rule.slice(4).split(',').map(Number);
    for (let m = 0; m < 3; m++) {   // this month, else the next
      const c = nthWeekday(start.getFullYear(), start.getMonth() + m, n, wd);
      if (c > start) return ymd(c);
    }
  }
  // monthly: the given day (else the day of `from`), or the last day of a shorter month; the first such date after `from`
  const day = rule.startsWith('monthly:') ? Number(rule.slice(8)) : start.getDate();
  for (let m = 0; m < 3; m++) {
    const last = new Date(start.getFullYear(), start.getMonth() + m + 1, 0).getDate();
    const c = new Date(start.getFullYear(), start.getMonth() + m, Math.min(day, last), 12);
    if (c > start) return ymd(c);
  }
}

// The next due date when a task is finished on `today`. See the top of this file for which rules count from what.
export function nextAfter(rule, due, today) {
  rule = cleanRule(rule);
  if (!rule) return null;
  if (rule === 'daily' || rule.startsWith('every:')) return nextDue(rule, countFrom(due, today));
  let d = due || today;
  for (let i = 0; i < 5000; i++) { d = nextDue(rule, d); if (d > today) return d; }   // overdue for years: walk forward
  return nextDue(rule, today);
}

const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function describe(rule) {
  rule = cleanRule(rule);
  if (!rule) return '';
  if (rule === 'daily') return 'Every day';
  if (rule === 'monthly') return 'Every month';
  if (rule.startsWith('monthly:')) return `Every month on day ${rule.slice(8)}`;
  if (rule === 'yearly') return 'Every year';
  if (rule.startsWith('nth:')) { const [n, wd] = rule.slice(4).split(',').map(Number); return `Every ${{ '-1': 'last', 1: 'first', 2: 'second', 3: 'third', 4: 'fourth' }[n]} ${NAMES[wd]} of the month`; }
  if (rule.startsWith('every:')) return `Every ${rule.slice(6)} days`;
  const days = rule.slice(7).split(',').map(Number);
  if (days.join() === '1,2,3,4,5') return 'Weekdays';
  return 'Every ' + days.map((d) => NAMES[d]).join(', ');
}
