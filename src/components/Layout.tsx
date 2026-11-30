import { useCallback, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutGrid, Box, List, Bell, Plus, Paperclip, X, Settings as SettingsIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LogServiceContext, type LogRequest } from '../context/LogContext';
import Modal from './Modal';
import AutoGrowTextarea from './AutoGrowTextarea';
import { generateId } from '../utils';
import type { Attachment, IntervalUnit } from '../types';

const NEW_SERVICE = '__new__';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/items', label: 'Items', icon: Box, end: false },
  { to: '/history', label: 'History', icon: List, end: false },
  { to: '/notifications', label: 'Alerts', icon: Bell, end: false },
] as const;

function presetFromPath(pathname: string): LogRequest | undefined {
  const item = pathname.match(/\/items\/([^/]+)/);
  if (item) return { itemId: decodeURIComponent(item[1]) };
  const service = pathname.match(/\/service\/([^/]+)\/([^/]+)/);
  if (service) {
    return {
      itemId: decodeURIComponent(service[1]),
      subItemId: decodeURIComponent(service[2]),
    };
  }
  return undefined;
}

export default function Layout() {
  const { state, dispatch } = useApp();
  const location = useLocation();
  const unreadCount = state.notifications.filter(n => !n.read).length;

  const [showLogService, setShowLogService] = useState(false);
  const [logItemId, setLogItemId] = useState('');
  const [logSubId, setLogSubId] = useState('');
  const [logDate, setLogDate] = useState('');
  const [logNotes, setLogNotes] = useState('');
  const [logPerformedBy, setLogPerformedBy] = useState('');
  const [logCost, setLogCost] = useState('');
  const [logAttachments, setLogAttachments] = useState<Attachment[]>([]);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceInterval, setNewServiceInterval] = useState('');
  const [newServiceIntervalUnit, setNewServiceIntervalUnit] = useState<IntervalUnit>('months');
  const logFileRef = useRef<HTMLInputElement>(null);

  const availableSubs = useMemo(() => {
    const item = state.items.find(i => i.id === logItemId);
    return item?.subItems || [];
  }, [state.items, logItemId]);

  const resetNewServiceFields = () => {
    setNewServiceName('');
    setNewServiceInterval('');
    setNewServiceIntervalUnit('months');
  };

  const openLogService = useCallback((request?: LogRequest) => {
    const requested = request?.itemId
      ? state.items.find(i => i.id === request.itemId)
      : undefined;
    const item = requested ?? state.items[0];
    setLogItemId(item?.id || '');
    const preferred = request?.subItemId;
    const subId = preferred && item?.subItems.some(s => s.id === preferred)
      ? preferred
      : (item?.subItems[0]?.id || NEW_SERVICE);
    setLogSubId(subId);
    setLogDate(new Date().toISOString().split('T')[0]);
    setLogNotes('');
    setLogPerformedBy('');
    setLogCost('');
    setLogAttachments([]);
    setNewServiceName('');
    setNewServiceInterval('');
    setNewServiceIntervalUnit('months');
    setShowLogService(true);
  }, [state.items]);

  const openLogFromHere = () => openLogService(presetFromPath(location.pathname));

  const handleItemChange = (itemId: string) => {
    setLogItemId(itemId);
    const item = state.items.find(i => i.id === itemId);
    setLogSubId(item?.subItems[0]?.id || NEW_SERVICE);
    resetNewServiceFields();
  };

  const handleLogFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const att: Attachment = {
          id: crypto.randomUUID?.() ?? Math.random().toString(36).substring(2, 11),
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl: e.target?.result as string,
        };
        setLogAttachments(prev => [...prev, att]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logItemId || !logSubId) return;
    const cost = logCost ? parseFloat(logCost) : undefined;
    const attachments = logAttachments.length > 0 ? logAttachments : undefined;
    const performedBy = logPerformedBy.trim() || undefined;

    if (logSubId === NEW_SERVICE) {
      const name = newServiceName.trim();
      if (!name) return;
      const intervalValue = newServiceInterval ? parseInt(newServiceInterval, 10) : NaN;
      const interval = Number.isFinite(intervalValue) && intervalValue > 0
        ? { value: intervalValue, unit: newServiceIntervalUnit }
        : undefined;
      dispatch({
        type: 'LOG_NEW_SERVICE',
        payload: {
          itemId: logItemId,
          subItemId: generateId(),
          name,
          interval,
          date: logDate,
          notes: logNotes,
          performedBy,
          cost,
          attachments,
        },
      });
    } else {
      dispatch({
        type: 'ADD_SERVICE_RECORD',
        payload: {
          itemId: logItemId,
          subItemId: logSubId,
          date: logDate,
          notes: logNotes,
          performedBy,
          cost,
          attachments,
        },
      });
    }
    setShowLogService(false);
  };

  const hasItems = state.items.length > 0;
  const isNewService = logSubId === NEW_SERVICE;

  const linkClass = (isActive: boolean, rail: boolean) => {
    if (rail) {
      return `flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-semibold transition ${
        isActive ? 'bg-gray-100 text-primary-700' : 'text-gray-800 hover:bg-gray-50'
      }`;
    }
    return `flex flex-1 flex-col items-center py-5 text-xs font-medium transition-colors ${
      isActive ? 'text-primary-600' : 'text-gray-400 hover:text-gray-600'
    }`;
  };

  return (
    <LogServiceContext.Provider value={{ openLog: openLogService }}>
      <div className="min-h-screen bg-gray-50 lg:flex">
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:gap-5 lg:border-r lg:border-gray-200 lg:bg-white lg:px-4 lg:py-6">
          <div className="px-3">
            <div className="text-[11px] uppercase tracking-[0.1em] text-primary-700">Maintenance log</div>
            <div className="text-2xl font-extrabold tracking-tight text-gray-900">Service Tracker</div>
          </div>
          <button
            type="button"
            onClick={openLogFromHere}
            className="flex min-h-11 items-center gap-2 rounded-lg bg-primary-600 px-4 py-3 text-left text-[15px] font-semibold text-white hover:bg-primary-700"
          >
            <Plus size={18} />
            Log service
          </button>
          <nav className="flex flex-col gap-1 border-t border-gray-200 pt-3">
            {NAV.map(item => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => linkClass(isActive, true)}>
                  <Icon size={18} />
                  <span className="flex-1">{item.label}</span>
                  {item.to === '/notifications' && unreadCount > 0 && (
                    <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-primary-600 px-1.5 text-xs font-extrabold text-white">
                      {unreadCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
            <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
              <h1 className="text-lg font-bold tracking-tight text-primary-700 lg:sr-only">
                Service Tracker
              </h1>
              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  `ml-auto rounded-lg p-2 transition ${
                    isActive ? 'bg-primary-50 text-primary-600' : 'text-gray-400 hover:bg-gray-50 hover:text-gray-600'
                  }`
                }
                aria-label="Settings"
              >
                <SettingsIcon size={20} />
              </NavLink>
            </div>
          </header>

          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-24 lg:pb-10">
            <Outlet />
          </main>
        </div>

        <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200 bg-white lg:hidden">
          <div className="mx-auto flex max-w-5xl items-end tab-bar-inset">
            {NAV.slice(0, 2).map(item => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => linkClass(isActive, false)}>
                  <Icon size={20} />
                  <span className="mt-0.5">{item.label}</span>
                </NavLink>
              );
            })}

            <div className="flex flex-1 justify-center">
              <button
                type="button"
                onClick={openLogFromHere}
                aria-label="Log service"
                className="relative -top-3 flex h-16 w-16 items-center justify-center rounded-full bg-primary-600 text-white shadow-lg transition hover:bg-primary-700 active:scale-95"
              >
                <Plus size={24} strokeWidth={2.5} />
              </button>
            </div>

            {NAV.slice(2).map(item => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => linkClass(isActive, false)}>
                  <span className="relative">
                    <Icon size={20} />
                    {item.to === '/notifications' && unreadCount > 0 && (
                      <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger-500 px-1 text-[10px] font-bold text-white">
                        {unreadCount}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5">{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>

        <Modal open={showLogService} onClose={() => setShowLogService(false)} title="Log Service">
          {!hasItems ? (
            <div className="py-6 text-center">
              <p className="text-sm text-gray-500">Add an item first before logging.</p>
            </div>
          ) : (
            <form onSubmit={handleLogSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Item *</label>
                <select value={logItemId} onChange={e => handleItemChange(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500" required>
                  {state.items.map(it => (
                    <option key={it.id} value={it.id}>{it.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Service *</label>
                <select value={logSubId} onChange={e => setLogSubId(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500" required>
                  <option value={NEW_SERVICE}>New…</option>
                  {availableSubs.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              {isNewService && (
                <>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Service name *</label>
                    <input
                      type="text"
                      value={newServiceName}
                      onChange={e => setNewServiceName(e.target.value)}
                      placeholder="e.g. Oil change"
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Repeat every
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min="1"
                        value={newServiceInterval}
                        onChange={e => setNewServiceInterval(e.target.value)}
                        placeholder="e.g. 3"
                        className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
                      />
                      <select
                        value={newServiceIntervalUnit}
                        onChange={e => setNewServiceIntervalUnit(e.target.value as IntervalUnit)}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
                      >
                        <option value="days">Days</option>
                        <option value="months">Months</option>
                        <option value="years">Years</option>
                      </select>
                    </div>
                    <p className="mt-1 text-[11px] text-gray-400">Sets the next due date from this service date.</p>
                  </div>
                </>
              )}
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Date *</label>
                <input type="date" value={logDate} onChange={e => setLogDate(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500" required />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Notes</label>
                <AutoGrowTextarea value={logNotes} onChange={e => setLogNotes(e.target.value)} placeholder="What was done..." minRows={3} className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Completed By</label>
                <input type="text" value={logPerformedBy} onChange={e => setLogPerformedBy(e.target.value)} placeholder="Person or company" className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Cost ($)</label>
                <input type="number" step="0.01" value={logCost} onChange={e => setLogCost(e.target.value)} placeholder="0.00" className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500" />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Attachments</label>
                <button type="button" onClick={() => logFileRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 py-2.5 text-sm font-medium text-gray-500 transition hover:border-primary-400 hover:text-primary-600">
                  <Paperclip size={16} /> Attach Files
                </button>
                {logAttachments.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {logAttachments.map(att => (
                      <div key={att.id} className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
                        <span className="flex-1 truncate text-xs font-medium text-gray-700">{att.name}</span>
                        <button type="button" onClick={() => setLogAttachments(prev => prev.filter(a => a.id !== att.id))} className="shrink-0 p-1 text-gray-400 hover:text-danger-500"><X size={14} /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button type="submit" className="w-full rounded-lg bg-primary-600 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-700">Save Record</button>
            </form>
          )}
        </Modal>
        <input ref={logFileRef} type="file" multiple accept="image/*,.pdf,.eml,.msg" onChange={(e) => { handleLogFiles(e.target.files); e.target.value = ''; }} className="hidden" />
      </div>
    </LogServiceContext.Provider>
  );
}
