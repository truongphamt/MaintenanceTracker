import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Plus, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLogService } from '../context/LogContext';
import { categoryInfo } from '../components/category';
import AutoGrowTextarea from '../components/AutoGrowTextarea';
import ImageViewer from '../components/ImageViewer';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import type { InsuranceType, IntervalUnit, MaintenanceItem } from '../types';
import {
  compareByLastCompleted,
  formatDate,
  formatInterval,
  formatMoney,
  getEffectiveInterval,
  getLastServiceDate,
  getNextDueDate,
  getServiceStatus,
} from '../utils';

const policyTypeLabel: Record<InsuranceType, string> = {
  home: 'Home',
  auto: 'Auto',
  life: 'Life',
  health: 'Health',
  other: 'Other',
};

export default function ItemDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { state, dispatch } = useApp();
  const { openLog } = useLogService();
  const item = state.items.find(entry => entry.id === id);

  const [showAdd, setShowAdd] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);
  const [serviceName, setServiceName] = useState('');
  const [serviceInterval, setServiceInterval] = useState('');
  const [serviceUnit, setServiceUnit] = useState<IntervalUnit>('months');
  const [serviceNotes, setServiceNotes] = useState('');

  const schedules = useMemo(
    () => (item ? [...item.subItems].sort(compareByLastCompleted) : []),
    [item],
  );

  if (!item) {
    return (
      <div className="py-16 text-center">
        <p className="text-gray-500">Item not found</p>
        <Link to="/items" className="mt-2 inline-block text-sm text-primary-600 hover:underline">Back to items</Link>
      </div>
    );
  }

  const linked = state.policies.filter(policy => policy.linkedItemIds?.includes(item.id));
  const others = state.policies.filter(policy => !policy.linkedItemIds?.includes(item.id));
  const info = categoryInfo[item.category];
  const Icon = info.icon;
  const totalSpent = item.subItems.reduce(
    (sum, sub) => sum + sub.history.reduce((inner, record) => inner + (record.cost ?? 0), 0),
    0,
  );
  const next = schedules
    .map(sub => ({ sub, due: getNextDueDate(sub) }))
    .filter((entry): entry is { sub: typeof schedules[number]; due: string } => !!entry.due)
    .sort((a, b) => a.due.localeCompare(b.due))[0];

  const addSchedule = (event: React.FormEvent) => {
    event.preventDefault();
    const name = serviceName.trim();
    if (!name) return;
    const parsed = serviceInterval ? parseInt(serviceInterval, 10) : NaN;
    const interval = Number.isFinite(parsed) && parsed > 0
      ? { value: parsed, unit: serviceUnit }
      : undefined;
    const trimmedNotes = serviceNotes.trim();
    dispatch({
      type: 'ADD_SUB_ITEM',
      payload: {
        itemId: item.id,
        name,
        interval,
        notes: trimmedNotes || undefined,
      },
    });
    setServiceName('');
    setServiceInterval('');
    setServiceUnit('months');
    setServiceNotes('');
    setShowAdd(false);
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => navigate('/items')}
        className="-ml-1 inline-flex min-h-10 items-center gap-1 text-sm font-medium text-gray-600 hover:text-gray-900"
      >
        <ArrowLeft size={18} /> Items
      </button>

      <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-gray-200 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-lg ${info.tile}`}>
            <Icon size={26} />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-[0.1em] text-primary-700">{info.label}</div>
            <h1 className="truncate text-3xl font-extrabold tracking-tight text-gray-900">{item.name}</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openLog({ itemId: item.id })}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700"
        >
          <Plus size={16} /> Log service
        </button>
      </div>

      <div className="grid grid-cols-3 gap-px border-b-2 border-gray-200 bg-gray-200">
        <Stat label="Services" value={String(item.subItems.length)} />
        <Stat label="Total spent" value={formatMoney(totalSpent)} />
        <Stat label="Next due" value={next ? formatDate(next.due) : '—'} />
      </div>

      <ItemNotes key={item.id} item={item} />

      <section className="pt-6">
        <div className="flex items-center justify-between border-b-2 border-gray-200 pb-2">
          <h2 className="text-sm font-semibold text-gray-900">Schedules</h2>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline"
          >
            <Plus size={14} /> Add schedule
          </button>
        </div>
        {schedules.length === 0 ? (
          <p className="border-b border-gray-200 py-4 text-sm text-gray-500">No recurring services. Add a schedule to get reminders.</p>
        ) : (
          schedules.map(sub => {
            const interval = getEffectiveInterval(sub);
            const last = getLastServiceDate(sub);
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => navigate(`/service/${item.id}/${sub.id}`)}
                className="flex w-full items-center justify-between gap-3 border-b border-gray-200 py-3 text-left hover:bg-gray-50"
              >
                <div className="min-w-0">
                  <div className="text-[15px] font-semibold text-gray-900">{sub.name}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-gray-500">
                    <span>{interval ? formatInterval(interval) : 'No repeat'}</span>
                    <span>{last ? `Last ${formatDate(last)}` : 'No history'}</span>
                    <StatusBadge status={getServiceStatus(sub)} />
                  </div>
                </div>
                <ChevronRight size={16} className="shrink-0 text-gray-300" />
              </button>
            );
          })
        )}
      </section>

      <section className="pt-6">
        <div className="flex items-center justify-between border-b-2 border-gray-200 pb-2">
          <h2 className="text-sm font-semibold text-gray-900">Insurance</h2>
          <div className="flex items-center gap-3">
            {others.length > 0 && (
              <button type="button" onClick={() => setShowLink(true)} className="text-sm font-medium text-primary-700 hover:underline">
                Link existing
              </button>
            )}
            <Link to={`/insurance/add?item=${item.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline">
              <Plus size={14} /> Add new
            </Link>
          </div>
        </div>
        {linked.length === 0 ? (
          <p className="py-4 text-sm text-gray-500">No policy linked to this item.</p>
        ) : (
          linked.map(policy => (
            <div key={policy.id} className="flex items-center gap-3 border-b border-gray-200 py-3">
              {policy.cardImageData ? (
                <button
                  type="button"
                  onClick={() => setViewerSrc(policy.cardImageData ?? null)}
                  className="h-14 w-20 shrink-0 overflow-hidden rounded-md border border-gray-200 bg-gray-50"
                  aria-label={`View ${policy.provider} card full screen`}
                >
                  <img src={policy.cardImageData} alt="" className="h-full w-full object-cover" />
                </button>
              ) : (
                <div className="grid h-14 w-20 shrink-0 place-items-center rounded-md bg-gray-100 text-gray-400">
                  <Shield size={16} />
                </div>
              )}
              <button
                type="button"
                onClick={() => navigate(`/insurance/${policy.id}`)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-gray-900">{policy.provider}</span>
                  <span className="block text-[13px] text-gray-500">{policyTypeLabel[policy.type]}</span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-gray-300" />
              </button>
            </div>
          ))
        )}
      </section>

      <ImageViewer src={viewerSrc} alt="Insurance card" onClose={() => setViewerSrc(null)} />

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add schedule">
        <form onSubmit={addSchedule} className="space-y-4">
          <p className="text-sm text-gray-500">For <strong className="text-gray-900">{item.name}</strong></p>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Service name *</label>
            <input
              type="text"
              value={serviceName}
              onChange={event => setServiceName(event.target.value)}
              placeholder="e.g. Oil change"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Repeat every</label>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                value={serviceInterval}
                onChange={event => setServiceInterval(event.target.value)}
                placeholder="e.g. 6"
                className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
              />
              <select
                value={serviceUnit}
                onChange={event => setServiceUnit(event.target.value as IntervalUnit)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
              >
                <option value="days">Days</option>
                <option value="months">Months</option>
                <option value="years">Years</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Notes</label>
            <AutoGrowTextarea
              value={serviceNotes}
              onChange={event => setServiceNotes(event.target.value)}
              placeholder="Optional"
              minRows={2}
              className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <button type="submit" className="w-full rounded-lg bg-primary-600 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">
            Save schedule
          </button>
        </form>
      </Modal>

      <Modal open={showLink} onClose={() => setShowLink(false)} title="Link existing policy">
        <div className="space-y-2">
          {others.map(policy => (
            <button
              key={policy.id}
              type="button"
              onClick={() => {
                dispatch({
                  type: 'UPDATE_POLICY',
                  payload: {
                    ...policy,
                    linkedItemIds: [...(policy.linkedItemIds ?? []), item.id],
                  },
                });
                setShowLink(false);
              }}
              className="flex w-full items-center justify-between rounded-lg border border-gray-200 px-3 py-3 text-left hover:bg-gray-50"
            >
              <span>
                <span className="block text-sm font-semibold text-gray-900">{policy.provider}</span>
                <span className="block text-xs text-gray-500">{policyTypeLabel[policy.type]}</span>
              </span>
              <span className="text-sm font-medium text-primary-700">Link</span>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}

function ItemNotes({ item }: { item: MaintenanceItem }) {
  const { dispatch } = useApp();
  const [notes, setNotes] = useState(item.notes ?? '');

  const saveNotes = (event: React.FocusEvent<HTMLTextAreaElement>) => {
    const trimmed = event.target.value.trim();
    if (trimmed === (item.notes ?? '')) return;
    dispatch({
      type: 'UPDATE_ITEM',
      payload: { id: item.id, name: item.name, category: item.category, notes: trimmed },
    });
  };

  return (
    <section className="pt-6">
      <h2 className="border-b-2 border-gray-200 pb-2 text-sm font-semibold text-gray-900">Note</h2>
      <label className="mt-3 block text-sm text-gray-500" htmlFor="item-notes">
        Details you want on this item
      </label>
      <AutoGrowTextarea
        id="item-notes"
        value={notes}
        onChange={event => setNotes(event.target.value)}
        onBlur={saveNotes}
        placeholder="Mileage, model, where the manual is…"
        minRows={3}
        className="mt-1 w-full resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
      />
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 bg-white py-3.5 pr-2">
      <div className="text-[11px] uppercase tracking-[0.08em] text-gray-500">{label}</div>
      <div className="truncate text-xl font-extrabold text-gray-900">{value}</div>
    </div>
  );
}
