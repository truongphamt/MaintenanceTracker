import { differenceInCalendarDays, differenceInDays, parseISO, format, isValid, addDays, addMonths, addYears, startOfDay } from 'date-fns';
import type { SubItem, ServiceStatus, MaintenanceItem, ServiceInterval, IntervalUnit } from './types';

export interface HistoryEntry {
  recordId: string;
  itemId: string;
  subId: string;
  itemName: string;
  serviceName: string;
  date: string;
  notes: string;
  cost?: number;
  hasAttachment: boolean;
}

/** Every completed service record, newest data shape flattened for History and Overview. */
export function flattenHistory(items: MaintenanceItem[]): HistoryEntry[] {
  const rows: HistoryEntry[] = [];
  for (const item of items) {
    for (const sub of item.subItems) {
      for (const record of sub.history) {
        rows.push({
          recordId: record.id,
          itemId: item.id,
          subId: sub.id,
          itemName: item.name,
          serviceName: sub.name,
          date: record.date.slice(0, 10),
          notes: record.notes ?? '',
          cost: record.cost,
          hasAttachment: (record.attachments?.length ?? 0) > 0,
        });
      }
    }
  }
  return rows;
}

/** Newest completed work first. Schedules with no history sort last, then by name. */
export function compareByLastCompleted(a: SubItem, b: SubItem): number {
  const da = getLastServiceDate(a);
  const db = getLastServiceDate(b);
  if (da && db && da !== db) return db.localeCompare(da);
  if (da && !db) return -1;
  if (!da && db) return 1;
  return a.name.localeCompare(b.name);
}

export function formatMoney(amount: number): string {
  const hasCents = Math.round(amount * 100) % 100 !== 0;
  return amount.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

export function dateBlock(dateStr: string): { mon: string; day: string } {
  const d = parseISO(dateStr.slice(0, 10));
  if (!isValid(d)) return { mon: '', day: '' };
  return { mon: format(d, 'MMM'), day: format(d, 'dd') };
}

export function formatMonthLabel(yearMonth: string): string {
  const d = parseISO(`${yearMonth}-01`);
  return isValid(d) ? format(d, 'MMMM yyyy') : yearMonth;
}

/** True when a completed date falls in the last `days` days, including today. */
export function completedWithinDays(dateStr: string, days: number): boolean {
  const d = parseISO(dateStr.slice(0, 10));
  if (!isValid(d)) return false;
  const age = differenceInDays(startOfDay(new Date()), startOfDay(d));
  return age >= 0 && age <= days;
}

export function getLastServiceDate(subItem: SubItem): string | null {
  if (subItem.history.length === 0) return null;
  const sorted = [...subItem.history].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  return sorted[0].date;
}

/**
 * Returns the interval to use for computing the next due date, preferring the
 * new `interval` field but falling back to the legacy `intervalDays` so records
 * saved before the interval enhancement still work.
 */
export function getEffectiveInterval(subItem: SubItem): ServiceInterval | null {
  if (subItem.interval && subItem.interval.value > 0) return subItem.interval;
  if (subItem.intervalDays && subItem.intervalDays > 0) {
    return { value: subItem.intervalDays, unit: 'days' };
  }
  return null;
}

export function addInterval(date: Date, interval: ServiceInterval): Date {
  switch (interval.unit) {
    case 'days': return addDays(date, interval.value);
    case 'months': return addMonths(date, interval.value);
    case 'years': return addYears(date, interval.value);
  }
}

const unitLabels: Record<IntervalUnit, [string, string]> = {
  days: ['day', 'days'],
  months: ['month', 'months'],
  years: ['year', 'years'],
};

export function formatInterval(interval: ServiceInterval): string {
  const [singular, plural] = unitLabels[interval.unit];
  return `Every ${interval.value} ${interval.value === 1 ? singular : plural}`;
}

export function getNextDueDate(subItem: SubItem): string | null {
  if (subItem.scheduled.length > 0) {
    const upcoming = [...subItem.scheduled].sort(
      (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
    );
    return upcoming[0].dueDate;
  }

  return getHistoryDueDate(subItem);
}

/** Latest completion plus the repeat interval, ignoring scheduled entries. */
function getHistoryDueDate(subItem: SubItem): string | null {
  const interval = getEffectiveInterval(subItem);
  const lastDate = getLastServiceDate(subItem);
  if (!interval || !lastDate) return null;
  const d = parseISO(lastDate);
  return isValid(d) ? toDateString(addInterval(d, interval)) : null;
}

function toDateString(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

const DUE_SOON_DAYS = 30;
const EARLY_COMPLETION_DAYS = 30;

const approxDaysPerUnit: Record<IntervalUnit, number> = {
  days: 1,
  months: 30.4375,
  years: 365.25,
};

/**
 * Limits a warning period to half the repeat interval, so a frequent service
 * is not flagged again right after it is completed.
 */
export function isWithinWarningCap(subItem: SubItem, dueDate: string, warningDays: number): boolean {
  const interval = getEffectiveInterval(subItem);
  if (!interval) return true;
  const cap = (interval.value * approxDaysPerUnit[interval.unit]) / 2;
  if (cap >= warningDays) return true;
  return differenceInCalendarDays(parseISO(dueDate), new Date()) <= cap;
}

export function getDueStatus(subItem: SubItem, dueDate: string): 'overdue' | 'due-soon' | 'current' {
  const daysUntil = daysFromNow(dueDate);
  if (daysUntil < 0) return 'overdue';
  if (daysUntil <= DUE_SOON_DAYS && isWithinWarningCap(subItem, dueDate, DUE_SOON_DAYS)) return 'due-soon';
  return 'current';
}

export function getServiceStatus(subItem: SubItem): ServiceStatus {
  const nextDue = getNextDueDate(subItem);
  if (!nextDue) return subItem.history.length === 0 ? 'no-history' : 'current';
  return getDueStatus(subItem, nextDue);
}

/**
 * Adds a scheduled entry for the first repeat after both today and the cleared
 * date. Does nothing for one-time services, when another entry is still
 * scheduled, or when completed history already gives a later date.
 */
function advanceRecurring(subItem: SubItem, clearedDue: string): SubItem {
  const interval = getEffectiveInterval(subItem);
  const start = parseISO(clearedDue.slice(0, 10));
  if (!interval || subItem.scheduled.length > 0 || !isValid(start)) return subItem;

  const today = toDateString(new Date());
  const threshold = clearedDue > today ? clearedDue.slice(0, 10) : today;
  const historyDue = getHistoryDueDate(subItem);
  if (historyDue && historyDue > threshold) return subItem;

  // Multiply from the start date so month-end dates do not drift.
  let steps = 1;
  let next = toDateString(addInterval(start, interval));
  while (next <= threshold) {
    steps += 1;
    next = toDateString(addInterval(start, { ...interval, value: interval.value * steps }));
  }
  return {
    ...subItem,
    scheduled: [{ id: generateId(), dueDate: next, notes: '', notified: false, auto: true }],
  };
}

/** Drops scheduled entries fulfilled by a completion already added to history. */
export function clearCompletedSchedules(subItem: SubItem, completedOn: string): SubItem {
  const completed = parseISO(completedOn.slice(0, 10));
  if (!isValid(completed)) return subItem;

  const interval = getEffectiveInterval(subItem);
  let cutoff = toDateString(addDays(completed, EARLY_COMPLETION_DAYS));
  let replacesAuto = false;
  if (interval) {
    const following = toDateString(addInterval(completed, interval));
    if (following < cutoff) cutoff = following;
    const isLatest = getLastServiceDate(subItem)?.slice(0, 10) === completedOn.slice(0, 10);
    // A backfilled record whose next date has already passed is not a replacement.
    replacesAuto = isLatest && following > toDateString(new Date());
  }

  return {
    ...subItem,
    scheduled: subItem.scheduled.filter(
      s => s.dueDate.slice(0, 10) > cutoff && !(s.auto && replacesAuto)
    ),
  };
}

/** Removes a scheduled entry, moving a recurring service forward if it was due. */
export function removeScheduledService(subItem: SubItem, scheduleId: string): SubItem {
  const removed = subItem.scheduled.find(s => s.id === scheduleId);
  if (!removed) return subItem;
  const next = { ...subItem, scheduled: subItem.scheduled.filter(s => s.id !== scheduleId) };
  return getDueStatus(subItem, removed.dueDate) === 'current'
    ? next
    : advanceRecurring(next, removed.dueDate);
}

/**
 * Clears the alert for the current due date. Recurring services move forward;
 * one-time services stay scheduled but do not raise the same alert again.
 */
export function clearDueAlert(subItem: SubItem, dueDate: string): SubItem {
  if (!getEffectiveInterval(subItem)) {
    return {
      ...subItem,
      scheduled: subItem.scheduled.map(s => s.dueDate === dueDate ? { ...s, notified: true } : s),
    };
  }
  const today = toDateString(new Date());
  const threshold = dueDate > today ? dueDate : today;
  return advanceRecurring(
    { ...subItem, scheduled: subItem.scheduled.filter(s => s.dueDate > threshold) },
    dueDate,
  );
}

export function getStatusColor(status: ServiceStatus): string {
  switch (status) {
    case 'overdue': return 'text-danger-600 bg-danger-50';
    case 'due-soon': return 'text-warning-600 bg-warning-50';
    case 'current': return 'text-success-600 bg-success-50';
    case 'no-history': return 'text-gray-500 bg-gray-100';
  }
}

export function getStatusLabel(status: ServiceStatus): string {
  switch (status) {
    case 'overdue': return 'Overdue';
    case 'due-soon': return 'Due Soon';
    case 'current': return 'Current';
    case 'no-history': return 'No History';
  }
}

export function getWorstStatus(item: MaintenanceItem): ServiceStatus {
  if (item.subItems.length === 0) return 'no-history';
  const statuses = item.subItems.map(getServiceStatus);
  if (statuses.includes('overdue')) return 'overdue';
  if (statuses.includes('due-soon')) return 'due-soon';
  if (statuses.includes('no-history') && statuses.every(s => s === 'no-history')) return 'no-history';
  return 'current';
}

export function formatDate(dateStr: string): string {
  const d = parseISO(dateStr);
  return isValid(d) ? format(d, 'MMM d, yyyy') : dateStr;
}

export function daysFromNow(dateStr: string): number {
  return differenceInDays(parseISO(dateStr), new Date());
}

export function getCategoryIcon(category: string): string {
  switch (category) {
    case 'home': return 'Home';
    case 'car': return 'Car';
    default: return 'Wrench';
  }
}

export function generateId(): string {
  return crypto.randomUUID?.() ?? Math.random().toString(36).substring(2, 11);
}
