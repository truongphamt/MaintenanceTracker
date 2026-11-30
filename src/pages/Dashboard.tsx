import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ChevronRight, LayoutDashboard, Plus, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLogService } from '../context/LogContext';
import { categoryInfo } from '../components/category';
import EmptyState from '../components/EmptyState';
import PageHeading from '../components/PageHeading';
import RecordRow from '../components/RecordRow';
import StatusBadge from '../components/StatusBadge';
import type { MaintenanceItem, SubItem } from '../types';
import {
  flattenHistory,
  formatDate,
  formatMoney,
  getLastServiceDate,
  getNextDueDate,
  getServiceStatus,
} from '../utils';

type AttentionFilter = 'all' | 'overdue' | 'due-soon';

interface ScheduleRef {
  item: MaintenanceItem;
  sub: SubItem;
}

export default function Dashboard() {
  const { state } = useApp();
  const navigate = useNavigate();
  const { openLog } = useLogService();
  const attentionRef = useRef<HTMLDivElement>(null);
  const [attentionFilter, setAttentionFilter] = useState<AttentionFilter>('all');
  const year = new Date().getFullYear();

  const schedules = useMemo<ScheduleRef[]>(() => {
    const rows: ScheduleRef[] = [];
    state.items.forEach(item => {
      item.subItems.forEach(sub => rows.push({ item, sub }));
    });
    return rows;
  }, [state.items]);

  const attention = useMemo(() => {
    return schedules
      .filter(({ sub }) => {
        const status = getServiceStatus(sub);
        return status === 'overdue' || status === 'due-soon';
      })
      .sort((a, b) => {
        const sa = getServiceStatus(a.sub);
        const sb = getServiceStatus(b.sub);
        if (sa !== sb) return sa === 'overdue' ? -1 : 1;
        const da = getNextDueDate(a.sub) ?? '';
        const db = getNextDueDate(b.sub) ?? '';
        return da.localeCompare(db);
      });
  }, [schedules]);

  const visibleAttention = attentionFilter === 'all'
    ? attention
    : attention.filter(({ sub }) => getServiceStatus(sub) === attentionFilter);

  const overdueCount = attention.filter(({ sub }) => getServiceStatus(sub) === 'overdue').length;
  const dueSoonCount = attention.length - overdueCount;

  const history = useMemo(() => {
    return flattenHistory(state.items).sort((a, b) => b.date.localeCompare(a.date) || b.recordId.localeCompare(a.recordId));
  }, [state.items]);

  const spentYear = history
    .filter(entry => entry.date.startsWith(String(year)))
    .reduce((sum, entry) => sum + (entry.cost ?? 0), 0);

  const recent = history.slice(0, 5);

  const comingUp = useMemo(() => {
    return schedules
      .filter(({ sub }) => getServiceStatus(sub) === 'current' && getNextDueDate(sub))
      .sort((a, b) => (getNextDueDate(a.sub) ?? '').localeCompare(getNextDueDate(b.sub) ?? ''))
      .slice(0, 4);
  }, [schedules]);

  const focusAttention = (filter: Exclude<AttentionFilter, 'all'>) => {
    setAttentionFilter(current => current === filter ? 'all' : filter);
    attentionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (state.items.length === 0) {
    return (
      <EmptyState
        icon={<LayoutDashboard size={48} />}
        title="Welcome to Service Tracker"
        description="Start by adding your first home, car, or other item to track maintenance."
        action={
          <Link
            to="/add"
            className="rounded-lg bg-primary-600 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-primary-700"
          >
            Add Your First Item
          </Link>
        }
      />
    );
  }

  return (
    <div>
      <PageHeading
        eyebrow={format(new Date(), 'EEEE, MMM d, yyyy')}
        title="Overview"
        action={
          <Link
            to="/history"
            aria-label="Search history"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
          >
            <Search size={18} />
          </Link>
        }
      />

      <div className="grid grid-cols-3 gap-px border-b-2 border-gray-200 bg-gray-200">
        <button
          type="button"
          onClick={() => focusAttention('overdue')}
          className={`px-1 py-3.5 text-left sm:px-3 ${attentionFilter === 'overdue' ? 'bg-danger-50' : 'bg-white'}`}
        >
          <span className="text-[11px] uppercase tracking-[0.08em] text-gray-500">Overdue</span>
          <span className="block text-3xl font-extrabold leading-none text-danger-600">{overdueCount}</span>
        </button>
        <button
          type="button"
          onClick={() => focusAttention('due-soon')}
          className={`px-3 py-3.5 text-left ${attentionFilter === 'due-soon' ? 'bg-warning-50' : 'bg-white'}`}
        >
          <span className="text-[11px] uppercase tracking-[0.08em] text-gray-500">Due soon</span>
          <span className="block text-3xl font-extrabold leading-none text-gray-900">{dueSoonCount}</span>
        </button>
        <button
          type="button"
          onClick={() => navigate(`/history?period=year`)}
          className="min-w-0 bg-white px-3 py-3.5 text-left"
        >
          <span className="text-[11px] uppercase tracking-[0.08em] text-gray-500">Spent {year}</span>
          <span className="block truncate text-2xl font-extrabold leading-none text-gray-900 sm:text-3xl">{formatMoney(spentYear)}</span>
        </button>
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-10">
        <div className="min-w-0">
          <div ref={attentionRef} className="flex items-center justify-between border-b-2 border-gray-200 pb-2 pt-6">
            <h2 className="text-sm font-semibold text-gray-900">Needs attention</h2>
            <Link to="/notifications" className="text-sm font-medium text-primary-700 hover:underline">All alerts</Link>
          </div>
          {visibleAttention.length === 0 ? (
            <p className="border-b border-gray-200 py-4 text-sm text-gray-500">
              {attention.length === 0
                ? 'All caught up. Nothing overdue or due in the next 30 days.'
                : 'Nothing in this group.'}
            </p>
          ) : (
            visibleAttention.map(({ item, sub }) => {
              const status = getServiceStatus(sub);
              const Icon = categoryInfo[item.category].icon;
              return (
                <div key={`${item.id}-${sub.id}`} className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 border-b border-gray-200 py-3">
                  <div className={`grid h-10 w-10 place-items-center rounded-lg ${categoryInfo[item.category].tile}`}>
                    <Icon size={18} />
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/service/${item.id}/${sub.id}`)}
                    className="min-w-0 text-left"
                  >
                    <div className="text-[15px] font-semibold leading-tight text-gray-900">{sub.name}</div>
                    <div className="truncate text-[13px] text-gray-500">{item.name}</div>
                    <StatusBadge status={status} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openLog({ itemId: item.id, subItemId: sub.id })}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                  >
                    Log
                  </button>
                </div>
              );
            })
          )}

          <div className="flex items-center justify-between border-b-2 border-gray-200 pb-2 pt-6">
            <h2 className="text-sm font-semibold text-gray-900">Recent services</h2>
            <Link to="/history" className="text-sm font-medium text-primary-700 hover:underline">See all</Link>
          </div>
          {recent.length === 0 ? (
            <p className="border-b border-gray-200 py-4 text-sm text-gray-500">Nothing logged yet.</p>
          ) : (
            recent.map(entry => (
              <RecordRow
                key={entry.recordId}
                entry={entry}
                onOpen={() => navigate(`/service/${entry.itemId}/${entry.subId}`)}
              />
            ))
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-between border-b-2 border-gray-200 pb-2 pt-6">
            <h2 className="text-sm font-semibold text-gray-900">Items</h2>
            <Link to="/items" className="text-sm font-medium text-primary-700 hover:underline">Manage</Link>
          </div>
          <div className="grid grid-cols-2 gap-px border-b-2 border-gray-200 bg-gray-200">
            {state.items.map(item => {
              const Icon = categoryInfo[item.category].icon;
              const last = latestService(item);
              const next = soonestSchedule(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/items/${item.id}`)}
                  className="flex min-w-0 flex-col items-start gap-1.5 bg-white px-3 py-3.5 text-left hover:bg-gray-50"
                >
                  <span className="flex max-w-full items-center gap-2">
                    <Icon size={16} className="shrink-0 text-gray-700" />
                    <span className="truncate text-[15px] font-extrabold text-gray-900">{item.name}</span>
                  </span>
                  <span className="max-w-full truncate text-xs text-gray-500">
                    {last ? `Last: ${last.name} · ${formatDate(last.date)}` : 'No services yet'}
                  </span>
                  {next && <StatusBadge status={getServiceStatus(next.sub)} />}
                </button>
              );
            })}
          </div>

          <div className="border-b-2 border-gray-200 pb-2 pt-6">
            <h2 className="text-sm font-semibold text-gray-900">Coming up</h2>
          </div>
          {comingUp.length === 0 ? (
            <p className="py-4 text-sm text-gray-500">No upcoming services.</p>
          ) : (
            comingUp.map(({ item, sub }) => {
              const due = getNextDueDate(sub);
              return (
                <button
                  key={`${item.id}-${sub.id}`}
                  type="button"
                  onClick={() => navigate(`/service/${item.id}/${sub.id}`)}
                  className="flex w-full items-center justify-between gap-3 border-b border-gray-200 py-2.5 text-left text-sm hover:bg-gray-50"
                >
                  <span className="min-w-0 truncate">
                    <strong className="font-semibold">{sub.name}</strong>
                    <span className="text-gray-500"> · {item.name}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1 tabular-nums text-gray-700">
                    {due ? formatDate(due) : ''}
                    <ChevronRight size={14} className="text-gray-300" />
                  </span>
                </button>
              );
            })
          )}
          <Link
            to="/add"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary-700 hover:underline"
          >
            <Plus size={14} /> Add item
          </Link>
        </div>
      </div>
    </div>
  );
}

function latestService(item: MaintenanceItem): { name: string; date: string } | null {
  let best: { name: string; date: string } | null = null;
  for (const sub of item.subItems) {
    const date = getLastServiceDate(sub);
    if (date && (!best || date > best.date)) best = { name: sub.name, date };
  }
  return best;
}

function soonestSchedule(item: MaintenanceItem): ScheduleRef | null {
  let best: { sub: SubItem; due: string } | null = null;
  for (const sub of item.subItems) {
    const due = getNextDueDate(sub);
    if (due && (!best || due < best.due)) best = { sub, due };
  }
  return best ? { item, sub: best.sub } : null;
}
