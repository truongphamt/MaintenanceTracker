import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Box, ChevronRight, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { categoryInfo, categoryOrder } from '../components/category';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import PageHeading from '../components/PageHeading';
import SwipeRow from '../components/SwipeRow';
import type { ItemCategory } from '../types';
import { compareByLastCompleted, formatDate, getLastServiceDate } from '../utils';

export default function Items() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const [category, setCategory] = useState<ItemCategory | 'all'>('all');
  const [showEditItem, setShowEditItem] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<ItemCategory>('home');

  const groups = useMemo(() => {
    return categoryOrder
      .filter(key => category === 'all' || category === key)
      .map(key => ({
        key,
        label: categoryInfo[key].label,
        items: state.items.filter(item => item.category === key),
      }))
      .filter(group => group.items.length > 0);
  }, [state.items, category]);

  const visibleCount = groups.reduce((sum, group) => sum + group.items.length, 0);

  if (state.items.length === 0) {
    return (
      <EmptyState
        icon={<Box size={48} />}
        title="No items yet"
        description="Add a home, vehicle, or anything else you want to keep up."
        action={
          <Link to="/add" className="rounded-lg bg-primary-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-primary-700">
            Add item
          </Link>
        }
      />
    );
  }

  return (
    <div>
      <PageHeading
        eyebrow={`${visibleCount} tracked`}
        title="Items"
        action={
          <Link
            to="/add"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
          >
            <Plus size={16} /> Add item
          </Link>
        }
      />

      <div className="overflow-x-auto py-4">
        <div className="flex w-max gap-1 rounded-lg bg-gray-100 p-1">
          <CategoryChip label="All" active={category === 'all'} onClick={() => setCategory('all')} />
          {categoryOrder.map(key => (
            <CategoryChip
              key={key}
              label={categoryInfo[key].label}
              active={category === key}
              onClick={() => setCategory(key)}
            />
          ))}
        </div>
      </div>

      {groups.map(group => (
        <section key={group.key}>
          <div className="flex items-center justify-between border-b-2 border-gray-200 pb-2 pt-2">
            <h2 className="text-sm font-semibold text-gray-900">{group.label}</h2>
            <span className="text-xs text-gray-500">{group.items.length}</span>
          </div>
          {group.items.map(item => {
            const Icon = categoryInfo[item.category].icon;
            const schedules = [...item.subItems].sort(compareByLastCompleted);
            return (
              <SwipeRow
                key={item.id}
                className="border-b border-gray-200"
                onEdit={() => {
                  setEditName(item.name);
                  setEditCategory(item.category);
                  setShowEditItem(item.id);
                }}
                onDelete={() => setShowDeleteConfirm(item.id)}
              >
                <div
                  onClick={() => navigate(`/items/${item.id}`)}
                  className="cursor-pointer py-3 hover:bg-gray-50"
                >
                  <div className="grid grid-cols-[44px_minmax(0,1fr)_20px] items-center gap-3">
                    <div className={`grid h-11 w-11 place-items-center rounded-lg ${categoryInfo[item.category].tile}`}>
                      <Icon size={20} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-base font-extrabold text-gray-900">{item.name}</div>
                      <div className="text-[13px] text-gray-500">
                        {schedules.length === 0 ? 'No schedules yet' : `${schedules.length} scheduled`}
                      </div>
                    </div>
                    <ChevronRight size={18} className="text-gray-300" />
                  </div>
                  {schedules.length > 0 && (
                    <div className="mt-2 space-y-1 pl-[56px]">
                      {schedules.map(sub => {
                        const last = getLastServiceDate(sub);
                        return (
                          <div key={sub.id} className="flex items-center justify-between gap-3 text-sm">
                            <span className="truncate text-gray-700">{sub.name}</span>
                            <span className="shrink-0 text-xs text-gray-400">
                              {last ? formatDate(last) : 'No history'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </SwipeRow>
            );
          })}
        </section>
      ))}

      <Modal open={showEditItem !== null} onClose={() => setShowEditItem(null)} title="Edit Item">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!showEditItem) return;
            dispatch({ type: 'UPDATE_ITEM', payload: { id: showEditItem, name: editName, category: editCategory } });
            setShowEditItem(null);
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Name *</label>
            <input type="text" value={editName} onChange={e => setEditName(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500" required />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Category</label>
            <select value={editCategory} onChange={e => setEditCategory(e.target.value as ItemCategory)} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500">
              {categoryOrder.map(key => (
                <option key={key} value={key}>{categoryInfo[key].label}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="w-full rounded-lg bg-primary-600 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">Save Changes</button>
        </form>
      </Modal>

      <Modal open={showDeleteConfirm !== null} onClose={() => setShowDeleteConfirm(null)} title="Delete Item">
        {showDeleteConfirm && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Are you sure you want to delete <strong>{state.items.find(i => i.id === showDeleteConfirm)?.name}</strong>? This will remove all associated services and history. This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setShowDeleteConfirm(null)} className="flex-1 rounded-lg border border-gray-300 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'DELETE_ITEM', payload: showDeleteConfirm });
                  setShowDeleteConfirm(null);
                }}
                className="flex-1 rounded-lg bg-danger-600 py-2.5 text-sm font-semibold text-white hover:bg-danger-500"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function CategoryChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-3.5 py-2 text-sm font-medium whitespace-nowrap ${
        active ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
      }`}
    >
      {label}
    </button>
  );
}
