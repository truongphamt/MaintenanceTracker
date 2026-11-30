import { useMemo, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Home, Car, User, Wrench, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import PageHeading from '../components/PageHeading';
import RecordRow from '../components/RecordRow';
import type { ItemCategory } from '../types';
import {
  completedWithinDays,
  flattenHistory,
  formatMoney,
  formatMonthLabel,
  type HistoryEntry,
} from '../utils';

type Period = 'all' | '30' | '90' | 'year' | 'custom';
type Price = 'any' | 'has' | 'under50' | 'mid' | 'over200' | 'custom';
type SortMode = 'newest' | 'oldest' | 'price-desc' | 'price-asc' | 'name';

const categoryIcons: Record<ItemCategory, typeof Home> = {
  home: Home,
  car: Car,
  person: User,
  other: Wrench,
};

const periods: { value: Period; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
];

const prices: { value: Price; label: string }[] = [
  { value: 'any', label: 'Any price' },
  { value: 'has', label: 'Has a price' },
  { value: 'under50', label: 'Under $50' },
  { value: 'mid', label: '$50–$200' },
  { value: 'over200', label: 'Over $200' },
  { value: 'custom', label: 'Custom range' },
];

const sorts: { value: SortMode; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'price-desc', label: 'Price high to low' },
  { value: 'price-asc', label: 'Price low to high' },
  { value: 'name', label: 'Name' },
];

function isPeriod(value: string | null): value is Period {
  return periods.some(option => option.value === value);
}

function isPrice(value: string | null): value is Price {
  return prices.some(option => option.value === value);
}

function isSort(value: string | null): value is SortMode {
  return sorts.some(option => option.value === value);
}

export default function History() {
  const { state } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const itemFilter = searchParams.get('item') || 'all';
  const period: Period = isPeriod(searchParams.get('period')) ? searchParams.get('period') as Period : 'all';
  const price: Price = isPrice(searchParams.get('price')) ? searchParams.get('price') as Price : 'any';
  const sort: SortMode = isSort(searchParams.get('sort')) ? searchParams.get('sort') as SortMode : 'newest';
  const query = searchParams.get('q') || '';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const minCost = searchParams.get('min') || '';
  const maxCost = searchParams.get('max') || '';
  const year = new Date().getFullYear();

  const setParam = (key: string, value: string, empty: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === empty) next.delete(key);
    else next.set(key, value);
    if (key === 'period' && value !== 'custom') {
      next.delete('from');
      next.delete('to');
    }
    if (key === 'price' && value !== 'custom') {
      next.delete('min');
      next.delete('max');
    }
    setSearchParams(next, { replace: true });
  };

  const allRecords = useMemo(() => flattenHistory(state.items), [state.items]);

  const counts = useMemo(() => {
    const byItem = new Map<string, number>();
    for (const entry of allRecords) {
      byItem.set(entry.itemId, (byItem.get(entry.itemId) ?? 0) + 1);
    }
    return byItem;
  }, [allRecords]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const min = minCost === '' ? null : Number(minCost);
    const max = maxCost === '' ? null : Number(maxCost);

    const rows = allRecords.filter(entry => {
      if (itemFilter !== 'all' && entry.itemId !== itemFilter) return false;
      if (q) {
        const hay = `${entry.serviceName} ${entry.itemName} ${entry.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (!matchesPeriod(entry, period, from, to, year)) return false;
      if (!matchesPrice(entry, price, min, max)) return false;
      return true;
    });

    rows.sort((a, b) => compareEntries(a, b, sort));
    return rows;
  }, [allRecords, itemFilter, query, period, from, to, year, price, minCost, maxCost, sort]);

  const total = filtered.reduce((sum, entry) => sum + (entry.cost ?? 0), 0);
  const filtersActive = query.trim() !== ''
    || itemFilter !== 'all'
    || period !== 'all'
    || price !== 'any'
    || sort !== 'newest'
    || from !== ''
    || to !== ''
    || minCost !== ''
    || maxCost !== '';

  const groups = useMemo(() => {
    if (sort !== 'newest' && sort !== 'oldest') return null;
    const map = new Map<string, HistoryEntry[]>();
    for (const entry of filtered) {
      const key = entry.date.slice(0, 7);
      const list = map.get(key) ?? [];
      list.push(entry);
      map.set(key, list);
    }
    const keys = [...map.keys()].sort();
    if (sort === 'newest') keys.reverse();
    return keys.map(key => ({
      key,
      label: formatMonthLabel(key),
      entries: map.get(key) ?? [],
      total: (map.get(key) ?? []).reduce((sum, entry) => sum + (entry.cost ?? 0), 0),
    }));
  }, [filtered, sort]);

  const clearFilters = () => setSearchParams({}, { replace: true });

  const activeItem = itemFilter !== 'all' ? state.items.find(item => item.id === itemFilter) : null;

  return (
    <div>
      <PageHeading
        eyebrow={activeItem ? activeItem.name : 'All items'}
        title="History"
      />

      <div className="space-y-3 py-4">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={query}
            onChange={event => setParam('q', event.target.value, '')}
            placeholder="Search services, items, notes"
            className="w-full rounded-xl border border-gray-300 bg-white py-2.5 pl-9 pr-9 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
          />
          {query && (
            <button type="button" onClick={() => setParam('q', '', '')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" aria-label="Clear search">
              <X size={16} />
            </button>
          )}
        </div>

        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <Chip active={itemFilter === 'all'} onClick={() => setParam('item', 'all', 'all')}>
            All items
            <span className="text-gray-400">({allRecords.length})</span>
          </Chip>
          {state.items.map(item => {
            const Icon = categoryIcons[item.category] || Wrench;
            return (
              <Chip
                key={item.id}
                active={itemFilter === item.id}
                onClick={() => setParam('item', itemFilter === item.id ? 'all' : item.id, 'all')}
              >
                <Icon size={12} />
                {item.name}
                <span className="text-gray-400">({counts.get(item.id) ?? 0})</span>
              </Chip>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-medium text-gray-500">
            When
            <select
              value={period}
              onChange={event => setParam('period', event.target.value, 'all')}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
            >
              {periods.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-gray-500">
            Price
            <select
              value={price}
              onChange={event => setParam('price', event.target.value, 'any')}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
            >
              {prices.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
        </div>

        {period === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block min-w-0 text-xs font-medium text-gray-500">
              From
              <input type="date" value={from} onChange={event => setParam('from', event.target.value, '')} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500" />
            </label>
            <label className="block min-w-0 text-xs font-medium text-gray-500">
              To
              <input type="date" value={to} onChange={event => setParam('to', event.target.value, '')} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500" />
            </label>
          </div>
        )}

        {price === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-gray-500">
              Min
              <input type="number" min="0" step="0.01" inputMode="decimal" value={minCost} onChange={event => setParam('min', event.target.value, '')} placeholder="0" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500" />
            </label>
            <label className="block text-xs font-medium text-gray-500">
              Max
              <input type="number" min="0" step="0.01" inputMode="decimal" value={maxCost} onChange={event => setParam('max', event.target.value, '')} placeholder="Any" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500" />
            </label>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-y-2 border-gray-200 py-2.5">
        <span className="text-sm text-gray-700">
          <strong className="font-extrabold text-gray-900">{filtered.length}</strong>
          {' · '}
          {formatMoney(total)}
        </span>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="history-sort">Sort</label>
          <select
            id="history-sort"
            value={sort}
            onChange={event => setParam('sort', event.target.value, 'newest')}
            className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
          >
            {sorts.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          {filtersActive && (
            <button type="button" onClick={clearFilters} className="text-xs font-medium text-primary-700 hover:underline">
              Clear
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-8">
          <p className="text-lg font-extrabold text-gray-900">
            {allRecords.length === 0 ? 'Nothing logged yet' : 'No matching services'}
          </p>
          <p className="mt-1 text-sm text-gray-500">
            {allRecords.length === 0
              ? 'Completed services show up here after you log them.'
              : 'Try another search, or widen the date and price.'}
          </p>
          {filtersActive && (
            <button type="button" onClick={clearFilters} className="mt-3 text-sm text-primary-600 hover:underline">
              Clear filters
            </button>
          )}
        </div>
      ) : groups ? (
        groups.map(group => (
          <section key={group.key}>
            <div className="flex items-center justify-between border-b border-gray-200 pb-1.5 pt-5">
              <h2 className="text-sm font-semibold text-gray-900">{group.label}</h2>
              <span className="text-xs tabular-nums text-gray-500">{formatMoney(group.total)}</span>
            </div>
            {group.entries.map(entry => (
              <RecordRow
                key={`${entry.itemId}-${entry.subId}-${entry.recordId}`}
                entry={entry}
                onOpen={() => navigate(`/service/${entry.itemId}/${entry.subId}`)}
              />
            ))}
          </section>
        ))
      ) : (
        <div className="pt-2">
          {filtered.map(entry => (
            <RecordRow
              key={`${entry.itemId}-${entry.subId}-${entry.recordId}`}
              entry={entry}
              onOpen={() => navigate(`/service/${entry.itemId}/${entry.subId}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition ${
        active ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-gray-200 bg-white text-gray-500'
      }`}
    >
      {children}
    </button>
  );
}

function matchesPeriod(entry: HistoryEntry, period: Period, from: string, to: string, year: number): boolean {
  if (period === '30') return completedWithinDays(entry.date, 30);
  if (period === '90') return completedWithinDays(entry.date, 90);
  if (period === 'year') return entry.date.startsWith(String(year));
  if (period === 'custom') {
    if (from && entry.date < from) return false;
    if (to && entry.date > to) return false;
  }
  return true;
}

function matchesPrice(entry: HistoryEntry, price: Price, min: number | null, max: number | null): boolean {
  const cost = entry.cost;
  const hasCost = cost != null && !Number.isNaN(cost);
  if (price === 'any') return true;
  if (price === 'has') return hasCost;
  if (!hasCost || cost == null) return false;
  if (price === 'under50') return cost < 50;
  if (price === 'mid') return cost >= 50 && cost <= 200;
  if (price === 'over200') return cost > 200;
  if (min != null && !Number.isNaN(min) && cost < min) return false;
  if (max != null && !Number.isNaN(max) && cost > max) return false;
  return true;
}

function compareEntries(a: HistoryEntry, b: HistoryEntry, sort: SortMode): number {
  if (sort === 'oldest') return a.date.localeCompare(b.date) || a.recordId.localeCompare(b.recordId);
  if (sort === 'name') return a.serviceName.localeCompare(b.serviceName) || b.date.localeCompare(a.date);
  if (sort === 'price-desc' || sort === 'price-asc') {
    const av = a.cost == null || Number.isNaN(a.cost) ? null : a.cost;
    const bv = b.cost == null || Number.isNaN(b.cost) ? null : b.cost;
    if (av == null && bv == null) return b.date.localeCompare(a.date);
    if (av == null) return 1;
    if (bv == null) return -1;
    const diff = sort === 'price-desc' ? bv - av : av - bv;
    if (diff !== 0) return diff;
    return b.date.localeCompare(a.date);
  }
  return b.date.localeCompare(a.date) || b.recordId.localeCompare(a.recordId);
}
