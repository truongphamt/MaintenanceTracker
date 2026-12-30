import { createContext, useContext, useReducer, useEffect, type ReactNode } from 'react';
import type { MaintenanceItem, Notification, InsurancePolicy, Attachment, ServiceInterval, SubItem } from '../types';
import {
  clearCompletedSchedules,
  clearDueAlert,
  formatDate,
  generateId,
  getNextDueDate,
  isWithinWarningCap,
  removeScheduledService,
} from '../utils';
import { localDataService, localDataServiceSync } from '../services/localDataService';
import type { AppState } from '../services/dataService';

export type { AppState } from '../services/dataService';

type Action =
  | { type: 'ADD_ITEM'; payload: Omit<MaintenanceItem, 'id' | 'createdAt' | 'subItems'> & { id?: string } }
  | { type: 'UPDATE_ITEM'; payload: { id: string; name: string; category: MaintenanceItem['category']; notes?: string } }
  | { type: 'DELETE_ITEM'; payload: string }
  | { type: 'ADD_SUB_ITEM'; payload: { itemId: string; name: string; interval?: ServiceInterval; notes?: string } }
  | { type: 'UPDATE_SUB_ITEM'; payload: { itemId: string; subItemId: string; name: string; interval?: ServiceInterval } }
  | { type: 'DELETE_SUB_ITEM'; payload: { itemId: string; subItemId: string } }
  | { type: 'ADD_SERVICE_RECORD'; payload: { itemId: string; subItemId: string; date: string; notes: string; performedBy?: string; cost?: number; attachments?: Attachment[] } }
  | { type: 'LOG_NEW_SERVICE'; payload: { itemId: string; subItemId: string; name: string; interval?: ServiceInterval; date: string; notes: string; performedBy?: string; cost?: number; attachments?: Attachment[] } }
  | { type: 'UPDATE_SERVICE_RECORD'; payload: { itemId: string; subItemId: string; recordId: string; date: string; notes: string; performedBy?: string; cost?: number; attachments?: Attachment[] } }
  | { type: 'DELETE_SERVICE_RECORD'; payload: { itemId: string; subItemId: string; recordId: string } }
  | { type: 'ADD_ATTACHMENT'; payload: { itemId: string; subItemId: string; recordId: string; attachment: Attachment } }
  | { type: 'DELETE_ATTACHMENT'; payload: { itemId: string; subItemId: string; recordId: string; attachmentId: string } }
  | { type: 'ADD_SCHEDULED_SERVICE'; payload: { itemId: string; subItemId: string; dueDate: string; notes: string } }
  | { type: 'DELETE_SCHEDULED_SERVICE'; payload: { itemId: string; subItemId: string; scheduleId: string } }
  | { type: 'ADD_NOTIFICATION'; payload: Omit<Notification, 'id' | 'createdAt' | 'read'> }
  | { type: 'MARK_NOTIFICATION_READ'; payload: string }
  | { type: 'CLEAR_NOTIFICATIONS' }
  | { type: 'ADD_POLICY'; payload: Omit<InsurancePolicy, 'id' | 'createdAt'> }
  | { type: 'UPDATE_POLICY'; payload: InsurancePolicy }
  | { type: 'DELETE_POLICY'; payload: string }
  | { type: 'REORDER_ITEMS'; payload: string[] }
  | { type: 'REORDER_SUB_ITEMS'; payload: { itemId: string; subItemIds: string[] } }
  | { type: 'REORDER_POLICIES'; payload: string[] }
  | { type: 'LOAD_STATE'; payload: AppState };

const ALERT_DAYS = 14;

/** Updates one service and drops its alerts that no longer match the next due date. */
function updateSchedule(
  state: AppState,
  itemId: string,
  subItemId: string,
  update: (sub: SubItem) => SubItem,
): AppState {
  const sub = state.items.find(i => i.id === itemId)?.subItems.find(s => s.id === subItemId);
  if (!sub) return state;
  const updated = update(sub);
  const nextDue = getNextDueDate(updated);
  return {
    ...state,
    items: state.items.map(item =>
      item.id === itemId
        ? { ...item, subItems: item.subItems.map(si => si.id === subItemId ? updated : si) }
        : item
    ),
    notifications: state.notifications.filter(
      n => n.itemId !== itemId || n.subItemId !== subItemId || n.dueDate === nextDue
    ),
  };
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'LOAD_STATE':
      return action.payload;

    case 'ADD_ITEM':
      return {
        ...state,
        items: [...state.items, {
          ...action.payload,
          id: action.payload.id ?? generateId(),
          subItems: [],
          createdAt: new Date().toISOString(),
        }],
      };

    case 'UPDATE_ITEM':
      return {
        ...state,
        items: state.items.map(item => {
          if (item.id !== action.payload.id) return item;
          const next: MaintenanceItem = {
            ...item,
            name: action.payload.name,
            category: action.payload.category,
          };
          if (action.payload.notes !== undefined) {
            const trimmed = action.payload.notes.trim();
            if (trimmed) next.notes = trimmed;
            else delete next.notes;
          }
          return next;
        }),
      };

    case 'DELETE_ITEM':
      return {
        ...state,
        items: state.items.filter(i => i.id !== action.payload),
        notifications: state.notifications.filter(n => n.itemId !== action.payload),
      };

    case 'ADD_SUB_ITEM':
      return {
        ...state,
        items: state.items.map(item =>
          item.id === action.payload.itemId
            ? {
                ...item,
                subItems: [...item.subItems, {
                  id: generateId(),
                  name: action.payload.name,
                  interval: action.payload.interval,
                  notes: action.payload.notes,
                  history: [],
                  scheduled: [],
                }],
              }
            : item
        ),
      };

    case 'UPDATE_SUB_ITEM':
      return {
        ...state,
        items: state.items.map(item =>
          item.id === action.payload.itemId
            ? {
                ...item,
                subItems: item.subItems.map(si =>
                  si.id === action.payload.subItemId
                    ? {
                        ...si,
                        name: action.payload.name,
                        interval: action.payload.interval,
                        // Clear the legacy field so it can never override
                        // the new value on subsequent reads.
                        intervalDays: undefined,
                      }
                    : si
                ),
              }
            : item
        ),
      };

    case 'DELETE_SUB_ITEM':
      return {
        ...state,
        items: state.items.map(item =>
          item.id === action.payload.itemId
            ? { ...item, subItems: item.subItems.filter(si => si.id !== action.payload.subItemId) }
            : item
        ),
        notifications: state.notifications.filter(n => n.subItemId !== action.payload.subItemId),
      };

    case 'ADD_SERVICE_RECORD': {
      const { itemId, subItemId, ...record } = action.payload;
      return updateSchedule(state, itemId, subItemId, sub =>
        clearCompletedSchedules(
          { ...sub, history: [...sub.history, { id: generateId(), ...record }] },
          record.date,
        )
      );
    }

    case 'LOG_NEW_SERVICE':
      return {
        ...state,
        items: state.items.map(item =>
          item.id === action.payload.itemId
            ? {
                ...item,
                subItems: [...item.subItems, {
                  id: action.payload.subItemId,
                  name: action.payload.name,
                  interval: action.payload.interval,
                  history: [{
                    id: generateId(),
                    date: action.payload.date,
                    notes: action.payload.notes,
                    performedBy: action.payload.performedBy,
                    cost: action.payload.cost,
                    attachments: action.payload.attachments,
                  }],
                  scheduled: [],
                }],
              }
            : item
        ),
      };

    case 'UPDATE_SERVICE_RECORD':
      return {
        ...state,
        items: state.items.map(item =>
          item.id === action.payload.itemId
            ? {
                ...item,
                subItems: item.subItems.map(si =>
                  si.id === action.payload.subItemId
                    ? {
                        ...si,
                        history: si.history.map(r =>
                          r.id === action.payload.recordId
                            ? {
                                ...r,
                                date: action.payload.date,
                                notes: action.payload.notes,
                                performedBy: action.payload.performedBy,
                                cost: action.payload.cost,
                                attachments: action.payload.attachments,
                              }
                            : r
                        ),
                      }
                    : si
                ),
              }
            : item
        ),
      };

    case 'ADD_ATTACHMENT':
      return {
        ...state,
        items: state.items.map(item =>
          item.id === action.payload.itemId
            ? {
                ...item,
                subItems: item.subItems.map(si =>
                  si.id === action.payload.subItemId
                    ? {
                        ...si,
                        history: si.history.map(r =>
                          r.id === action.payload.recordId
                            ? { ...r, attachments: [...(r.attachments || []), action.payload.attachment] }
                            : r
                        ),
                      }
                    : si
                ),
              }
            : item
        ),
      };

    case 'DELETE_ATTACHMENT':
      return {
        ...state,
        items: state.items.map(item =>
          item.id === action.payload.itemId
            ? {
                ...item,
                subItems: item.subItems.map(si =>
                  si.id === action.payload.subItemId
                    ? {
                        ...si,
                        history: si.history.map(r =>
                          r.id === action.payload.recordId
                            ? { ...r, attachments: (r.attachments || []).filter(a => a.id !== action.payload.attachmentId) }
                            : r
                        ),
                      }
                    : si
                ),
              }
            : item
        ),
      };

    case 'DELETE_SERVICE_RECORD':
      return {
        ...state,
        items: state.items.map(item =>
          item.id === action.payload.itemId
            ? {
                ...item,
                subItems: item.subItems.map(si =>
                  si.id === action.payload.subItemId
                    ? { ...si, history: si.history.filter(r => r.id !== action.payload.recordId) }
                    : si
                ),
              }
            : item
        ),
      };

    case 'ADD_SCHEDULED_SERVICE':
      return {
        ...state,
        items: state.items.map(item =>
          item.id === action.payload.itemId
            ? {
                ...item,
                subItems: item.subItems.map(si =>
                  si.id === action.payload.subItemId
                    ? {
                        ...si,
                        // A date the user picks overrides an automatic one.
                        scheduled: [...si.scheduled.filter(s => !s.auto), {
                          id: generateId(),
                          dueDate: action.payload.dueDate,
                          notes: action.payload.notes,
                          notified: false,
                        }],
                      }
                    : si
                ),
              }
            : item
        ),
      };

    case 'DELETE_SCHEDULED_SERVICE': {
      const { itemId, subItemId, scheduleId } = action.payload;
      return updateSchedule(state, itemId, subItemId, sub => removeScheduledService(sub, scheduleId));
    }

    case 'ADD_NOTIFICATION':
      return {
        ...state,
        notifications: [...state.notifications, {
          ...action.payload,
          id: generateId(),
          read: false,
          createdAt: new Date().toISOString(),
        }],
      };

    case 'MARK_NOTIFICATION_READ':
      return {
        ...state,
        notifications: state.notifications.map(n =>
          n.id === action.payload ? { ...n, read: true } : n
        ),
      };

    case 'CLEAR_NOTIFICATIONS':
      return {
        ...state,
        items: state.items.map(item => ({
          ...item,
          subItems: item.subItems.map(sub => {
            const nextDue = getNextDueDate(sub);
            const hasCurrentAlert = nextDue && state.notifications.some(
              n => n.itemId === item.id && n.subItemId === sub.id && n.dueDate === nextDue
            );
            return hasCurrentAlert ? clearDueAlert(sub, nextDue) : sub;
          }),
        })),
        notifications: [],
      };

    case 'ADD_POLICY':
      return {
        ...state,
        policies: [...state.policies, {
          ...action.payload,
          id: generateId(),
          createdAt: new Date().toISOString(),
        }],
      };

    case 'UPDATE_POLICY':
      return {
        ...state,
        policies: state.policies.map(p =>
          p.id === action.payload.id ? action.payload : p
        ),
      };

    case 'DELETE_POLICY':
      return {
        ...state,
        policies: state.policies.filter(p => p.id !== action.payload),
      };

    case 'REORDER_ITEMS': {
      const orderMap = new Map(action.payload.map((id, idx) => [id, idx]));
      const sorted = [...state.items].sort(
        (a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0)
      );
      return { ...state, items: sorted };
    }

    case 'REORDER_SUB_ITEMS': {
      const orderMap = new Map(action.payload.subItemIds.map((id, idx) => [id, idx]));
      return {
        ...state,
        items: state.items.map(item =>
          item.id === action.payload.itemId
            ? {
                ...item,
                subItems: [...item.subItems].sort(
                  (a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0)
                ),
              }
            : item
        ),
      };
    }

    case 'REORDER_POLICIES': {
      const orderMap = new Map(action.payload.map((id, idx) => [id, idx]));
      const sorted = [...state.policies].sort(
        (a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0)
      );
      return { ...state, policies: sorted };
    }

    default:
      return state;
  }
}

interface AppContextValue {
  state: AppState;
  dispatch: React.Dispatch<Action>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, localDataServiceSync.loadState);

  useEffect(() => {
    void localDataService.saveState(state);
  }, [state]);

  useEffect(() => {
    const checkDueServices = () => {
      state.items.forEach(item => {
        item.subItems.forEach(sub => {
          const nextDue = getNextDueDate(sub);
          if (nextDue) {
            const existing = state.notifications.find(
              n => n.itemId === item.id && n.subItemId === sub.id && n.dueDate === nextDue
            );
            const dismissed = sub.scheduled.some(s => s.dueDate === nextDue && s.notified);
            if (!existing && !dismissed) {
              const daysUntil = Math.ceil(
                (new Date(nextDue).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
              );
              if (daysUntil <= ALERT_DAYS && isWithinWarningCap(sub, nextDue, ALERT_DAYS)) {
                dispatch({
                  type: 'ADD_NOTIFICATION',
                  payload: {
                    itemId: item.id,
                    subItemId: sub.id,
                    message: `${item.name} - ${sub.name} is ${daysUntil < 0 ? 'overdue' : `due ${formatDate(nextDue)}`}`,
                    dueDate: nextDue,
                  },
                });
              }
            }
          }
        });
      });
    };
    checkDueServices();
  }, [state.items]);

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
