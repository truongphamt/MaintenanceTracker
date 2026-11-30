import { Paperclip } from 'lucide-react';
import type { HistoryEntry } from '../utils';
import { dateBlock, formatMoney } from '../utils';

interface Props {
  entry: HistoryEntry;
  onOpen: () => void;
  /** When false, the row is a completed service on one item and the item name is omitted. */
  showItem?: boolean;
}

export default function RecordRow({ entry, onOpen, showItem = true }: Props) {
  const { mon, day } = dateBlock(entry.date);
  const subtitle = showItem ? entry.itemName : entry.date.slice(0, 4);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 border-b border-gray-200 py-3 text-left hover:bg-gray-50"
    >
      <div className="leading-none">
        <div className="text-[11px] uppercase tracking-[0.08em] text-gray-500">{mon}</div>
        <div className="text-[22px] font-extrabold text-gray-900">{day}</div>
      </div>
      <div className="min-w-0">
        <div className="truncate text-[15px] font-semibold text-gray-900">{entry.serviceName}</div>
        <div className="flex items-center gap-1.5 text-[13px] text-gray-500">
          <span className="truncate">{subtitle}</span>
          {entry.hasAttachment && <Paperclip size={13} className="shrink-0" aria-label="Has attachment" />}
        </div>
      </div>
      <div className="font-semibold tabular-nums text-gray-900">
        {entry.cost != null ? formatMoney(entry.cost) : '—'}
      </div>
    </button>
  );
}
