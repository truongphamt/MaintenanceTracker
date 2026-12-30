import { useState } from 'react';
import { Bell, Check, Trash2, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import Modal from '../components/Modal';
import PageHeading from '../components/PageHeading';
import { daysFromNow } from '../utils';

export default function Notifications() {
  const { state, dispatch } = useApp();
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const notifications = [...state.notifications].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="space-y-4">
      <PageHeading
        eyebrow={unreadCount > 0 ? `${unreadCount} unread` : 'No unread'}
        title="Alerts"
        action={notifications.length > 0 ? (
          <div className="flex gap-2">
            {unreadCount > 0 && (
              <button
                onClick={() => notifications.forEach(n => !n.read && dispatch({ type: 'MARK_NOTIFICATION_READ', payload: n.id }))}
                className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-primary-600 hover:bg-primary-50 hover:text-primary-700"
              >
                <Check size={14} /> Mark all read
              </button>
            )}
            <button
              onClick={() => setShowClearConfirm(true)}
              className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-danger-600"
            >
              <Trash2 size={14} /> Clear
            </button>
          </div>
        ) : undefined}
      />

      {notifications.length === 0 ? (
        <p className="py-6 text-sm text-gray-500">You're all caught up. Alerts show up when a service is due.</p>
      ) : (
      <div className="space-y-2">
        {notifications.map(n => {
          const item = state.items.find(i => i.id === n.itemId);
          const days = daysFromNow(n.dueDate);

          return (
            <div
              key={n.id}
              className={`bg-white rounded-xl border p-4 transition ${
                n.read ? 'border-gray-200' : 'border-primary-200 bg-primary-50/30'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 p-1.5 rounded-full shrink-0 ${
                  days < 0 ? 'bg-danger-100 text-danger-600' :
                  days <= 7 ? 'bg-warning-100 text-warning-600' :
                  'bg-primary-100 text-primary-600'
                }`}>
                  <Bell size={14} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${n.read ? 'text-gray-600' : 'text-gray-900 font-medium'}`}>
                    {n.message}
                  </p>
                  <div className="flex items-center gap-3 mt-1.5">
                    <span className={`text-xs font-medium ${
                      days < 0 ? 'text-danger-600' : days <= 7 ? 'text-warning-600' : 'text-gray-500'
                    }`}>
                      {days < 0 ? `${Math.abs(days)} days overdue` :
                       days === 0 ? 'Due today' :
                       `Due in ${days} days`}
                    </span>
                    {item && (
                      <Link
                        to={n.subItemId ? `/service/${n.itemId}/${n.subItemId}` : `/items/${item.id}`}
                        className="text-xs text-primary-600 hover:underline flex items-center gap-0.5"
                      >
                        View <ExternalLink size={10} />
                      </Link>
                    )}
                  </div>
                </div>
                {!n.read && (
                  <button
                    onClick={() => dispatch({ type: 'MARK_NOTIFICATION_READ', payload: n.id })}
                    className="text-gray-300 hover:text-primary-500 p-1 shrink-0"
                    title="Mark as read"
                  >
                    <Check size={16} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      <Modal open={showClearConfirm} onClose={() => setShowClearConfirm(false)} title="Clear All Notifications">
        <div className="space-y-4">
          <p className="text-sm text-gray-600">Are you sure you want to clear all {notifications.length} notification{notifications.length !== 1 ? 's' : ''}? This cannot be undone.</p>
          <p className="text-sm text-gray-600">Recurring services that are due will move to their next date without being logged as completed. One-time services stay scheduled.</p>
          <div className="flex gap-3">
            <button onClick={() => setShowClearConfirm(false)} className="flex-1 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition">Cancel</button>
            <button onClick={() => { dispatch({ type: 'CLEAR_NOTIFICATIONS' }); setShowClearConfirm(false); }} className="flex-1 py-2.5 bg-danger-600 text-white rounded-lg text-sm font-semibold hover:bg-danger-500 transition">Clear All</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
