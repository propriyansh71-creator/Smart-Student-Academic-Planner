export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(base: Date, days: number): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return next;
}

export function parseDateTime(dateKey: string, time = '23:59'): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = (time || '23:59').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getStartOfWeek(date: Date): Date {
  const day = date.getDay();
  // Monday start
  const diff = day === 0 ? -6 : 1 - day;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + diff);
}

export function getWeekDates(anchor: Date): Date[] {
  const monday = getStartOfWeek(anchor);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function getDaysUntil(dateKey: string, dueTime = '23:59'): number {
  const now = new Date();
  const target = parseDateTime(dateKey, dueTime);
  const diffMs = target.getTime() - now.getTime();
  return diffMs / (1000 * 60 * 60 * 24);
}

export function getCalendarDayDiff(dateKey: string): number {
  const today = new Date();
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const target = parseDateKey(dateKey);
  return Math.round((target.getTime() - startToday.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatRelativeDue(dateKey: string, dueTime?: string): string {
  const dayDiff = getCalendarDayDiff(dateKey);
  const timePart = dueTime ? ` · ${formatTime(dueTime)}` : '';
  if (dayDiff < -1) return `${Math.abs(dayDiff)}d overdue`;
  if (dayDiff === -1) return `Yesterday${timePart}`;
  if (dayDiff === 0) return `Today${timePart}`;
  if (dayDiff === 1) return `Tomorrow${timePart}`;
  if (dayDiff <= 6) {
    const weekday = parseDateKey(dateKey).toLocaleDateString(undefined, { weekday: 'short' });
    return `${weekday}${timePart}`;
  }
  const shortDate = parseDateKey(dateKey).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${shortDate}${timePart}`;
}

export function formatShortDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatFullDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatTime(timeHHMM: string): string {
  const [hh, mm] = (timeHHMM || '09:00').split(':').map(Number);
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm || 0).padStart(2, '0')} ${period}`;
}

export function minutesToHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatMinutesAsClock(totalMinutes: number): string {
  return formatTime(minutesToHHMM(totalMinutes));
}

export function formatDuration(minutes: number): string {
  if (minutes <= 0) return '0m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatCountdown(dateKey: string, dueTime = '09:00'): string {
  const now = new Date();
  const target = parseDateTime(dateKey, dueTime);
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) return 'Passed';
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days === 0) return `${hours}h left`;
  return `${days}d ${hours}h`;
}

export function getMonthMatrix(year: number, month: number): Date[] {
  const firstOfMonth = new Date(year, month, 1);
  const startDay = getStartOfWeek(firstOfMonth);
  return Array.from({ length: 42 }, (_, i) => addDays(startDay, i));
}
