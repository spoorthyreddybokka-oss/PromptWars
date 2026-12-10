import { useEffect } from 'react';
import { ArrowUpRight, Check, RotateCcw, Trash2, X } from 'lucide-react';
import type { CatalogItem, ItemMatch } from '../types';
import { formatCampusDateTime } from '../services/aiService';
import { ItemMedia } from './ItemMedia';

interface ItemDetailDrawerProps {
  item: CatalogItem | null;
  linkedMatches: ItemMatch[];
  onClose: () => void;
  onToggleReunited: (itemId: string) => void;
  onDeleteItem: (itemId: string) => void;
  onJumpToMatches: () => void;
}

export function ItemDetailDrawer({
  item,
  linkedMatches,
  onClose,
  onToggleReunited,
  onDeleteItem,
  onJumpToMatches,
}: ItemDetailDrawerProps) {
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const isReunited = item.status === 'reunited';
  const statusLabel = isReunited ? 'Reunited' : item.type === 'lost' ? 'Lost' : 'Found';
  const statusColor = isReunited
    ? 'text-[#15803D]'
    : item.type === 'lost'
      ? 'text-[#B91C1C]'
      : 'text-[#15803D]';

  const pendingLinked = linkedMatches.filter((m) => m.status === 'pending');

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-item-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-[#E5E1D8] bg-[#FAF9F6]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Close Strip */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E5E1D8] bg-[#FAF9F6]/95 px-6 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-xs text-[#6B655D]">
            <span className={`font-semibold ${statusColor}`}>{statusLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{item.accessionCode}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item details"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E5E1D8] bg-white text-[#1C1917] transition-colors hover:border-[#1C1917]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Media */}
        <div className="border-b border-[#E5E1D8]">
          <ItemMedia item={item} aspectClass="aspect-[4/3]" />
        </div>

        {/* Content */}
        <div className="flex-1 space-y-6 p-6">
          <div className="space-y-2">
            <h2
              id="drawer-item-title"
              className="font-serif text-2xl font-medium leading-snug text-[#1C1917]"
            >
              {item.title}
            </h2>
            <p className="text-sm leading-relaxed text-[#57534E]">{item.description}</p>
          </div>

          {/* Linked Matches Callout */}
          {pendingLinked.length > 0 && !isReunited && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#92400E]">
                  {pendingLinked.length === 1
                    ? '1 AI match candidate found'
                    : `${pendingLinked.length} AI match candidates found`}
                </p>
                <p className="text-xs text-[#78350F]">
                  Top confidence:{' '}
                  <span className="font-mono font-medium tabular-nums">
                    {Math.max(...pendingLinked.map((m) => m.confidence))}%
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={onJumpToMatches}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#B45309] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#92400E] whitespace-nowrap shrink-0"
              >
                <span>View Matches</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Archival Metadata Definition List */}
          <dl className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8] text-sm">
            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-[#6B655D]">Campus Zone</dt>
              <dd className="col-span-2 text-[#1C1917]">{item.campusZone}</dd>
            </div>
            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-[#6B655D]">Exact Location</dt>
              <dd className="col-span-2 text-[#1C1917]">{item.location}</dd>
            </div>
            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-[#6B655D]">
                {item.type === 'lost' ? 'Last Seen' : 'Found At'}
              </dt>
              <dd className="col-span-2 font-mono text-xs text-[#1C1917] tabular-nums">
                {formatCampusDateTime(item.dateTime)}
              </dd>
            </div>
            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-[#6B655D]">Category</dt>
              <dd className="col-span-2 text-[#1C1917]">{item.category}</dd>
            </div>
            {item.distinctiveFeature && (
              <div className="grid grid-cols-3 gap-4 py-3">
                <dt className="text-xs font-medium text-[#6B655D]">Key Marker</dt>
                <dd className="col-span-2 text-[#1C1917]">{item.distinctiveFeature}</dd>
              </div>
            )}
            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-[#6B655D]">Contact</dt>
              <dd className="col-span-2 text-[#1C1917]">
                {item.contactName}
                <span className="block font-mono text-xs text-[#6B655D]">{item.contactInfo}</span>
              </dd>
            </div>
            {item.tags.length > 0 && (
              <div className="grid grid-cols-3 gap-4 py-3">
                <dt className="text-xs font-medium text-[#6B655D]">Tags</dt>
                <dd className="col-span-2 text-xs text-[#57534E]">
                  {item.tags.join(' · ')}
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E5E1D8] bg-white px-6 py-4">
          <button
            type="button"
            onClick={() => onToggleReunited(item.id)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isReunited
                ? 'border border-[#D6CFC2] bg-white text-[#1C1917] hover:border-[#1C1917]'
                : 'bg-[#15803D] text-white hover:bg-[#166534]'
            }`}
          >
            {isReunited ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reopen Record</span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Mark as Reunited</span>
              </>
            )}
          </button>

          {!item.isMock && (
            <button
              type="button"
              onClick={() => onDeleteItem(item.id)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Report</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
