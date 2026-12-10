import { useMemo, useState } from 'react';
import { Check, Loader2, RefreshCw, RotateCcw, Sparkles, X } from 'lucide-react';
import type { ActiveView, CatalogItem, ItemMatch, MatchStatus } from '../types';
import { formatCampusDateTime } from '../services/aiService';
import { ItemMedia } from './ItemMedia';

interface MatchesViewProps {
  items: CatalogItem[];
  matches: ItemMatch[];
  isScanning: boolean;
  scanError: string | null;
  onRunAiScan: () => void;
  onConfirmMatch: (matchId: string) => void;
  onDismissMatch: (matchId: string) => void;
  onRestoreMatch: (matchId: string) => void;
  onSelectItem: (item: CatalogItem) => void;
  onNavigate: (view: ActiveView) => void;
}

export function MatchesView({
  items,
  matches,
  isScanning,
  scanError,
  onRunAiScan,
  onConfirmMatch,
  onDismissMatch,
  onRestoreMatch,
  onSelectItem,
  onNavigate,
}: MatchesViewProps) {
  const [tab, setTab] = useState<MatchStatus>('pending');

  const itemById = useMemo(() => {
    const map = new Map<string, CatalogItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const counts = useMemo(() => {
    const valid = matches.filter(
      (m) => itemById.has(m.lostItemId) && itemById.has(m.foundItemId)
    );
    return {
      pending: valid.filter((m) => m.status === 'pending').length,
      confirmed: valid.filter((m) => m.status === 'confirmed').length,
      dismissed: valid.filter((m) => m.status === 'dismissed').length,
    };
  }, [matches, itemById]);

  const visibleMatches = useMemo(() => {
    return matches
      .filter((m) => m.status === tab)
      .filter((m) => itemById.has(m.lostItemId) && itemById.has(m.foundItemId))
      .sort((a, b) => b.confidence - a.confidence);
  }, [matches, tab, itemById]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-col gap-5 border-b border-[#E5E1D8] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs text-[#6B655D]">
            Gemini AI Semantic &amp; Visual Matching
          </p>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
            Potential Campus Matches
          </h1>
          <p className="text-[15px] leading-relaxed text-[#57534E]">
            Compare Lost and Found reports side by side. Gemini cross-checks item descriptions,
            distinctive traits, campus building proximity, and timestamps to surface likely reunions.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunAiScan}
          disabled={isScanning}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#B45309] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#92400E] disabled:cursor-not-allowed disabled:opacity-65 whitespace-nowrap shrink-0 self-start lg:self-end"
        >
          {isScanning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Scanning Active Reports...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Run Live AI Match Scan</span>
            </>
          )}
        </button>
      </section>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter matches by review state"
          className="inline-flex items-center gap-1 rounded-lg bg-[#F3F1EC] p-1"
        >
          {(
            [
              { id: 'pending', label: 'Pending Review', count: counts.pending },
              { id: 'confirmed', label: 'Confirmed Reunions', count: counts.confirmed },
              { id: 'dismissed', label: 'Dismissed', count: counts.dismissed },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#6B655D] hover:text-[#1C1917]'
                }`}
              >
                <span>{item.label}</span>
                <span className="ml-1.5 font-mono text-[11px] tabular-nums opacity-75">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#6B655D]">
          Confirming a match updates both catalog entries to Reunited.
        </p>
      </div>

      {/* Error Notice */}
      {scanError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-5 py-4 text-sm text-[#991B1B] sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{scanError}</p>
          <button
            type="button"
            onClick={onRunAiScan}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#991B1B] underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry scan</span>
          </button>
        </div>
      )}

      {/* Loading Skeletons during live Gemini scan */}
      {isScanning ? (
        <div className="space-y-6" aria-busy="true" aria-label="Running AI match scan">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="animate-pulse overflow-hidden rounded-xl border border-[#E5E1D8] bg-white"
            >
              <div className="flex items-center justify-between border-b border-[#E5E1D8] px-6 py-4">
                <div className="h-4 w-48 rounded bg-[#F3F1EC]" />
                <div className="h-4 w-28 rounded bg-[#F3F1EC]" />
              </div>
              <div className="grid grid-cols-1 divide-y divide-[#E5E1D8] md:grid-cols-2 md:divide-x md:divide-y-0">
                <div className="flex gap-4 p-6">
                  <div className="h-24 w-32 shrink-0 rounded-lg bg-[#F3F1EC]" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-3 w-28 rounded bg-[#F3F1EC]" />
                    <div className="h-5 w-4/5 rounded bg-[#F3F1EC]" />
                    <div className="h-3 w-full rounded bg-[#F3F1EC]" />
                  </div>
                </div>
                <div className="flex gap-4 p-6">
                  <div className="h-24 w-32 shrink-0 rounded-lg bg-[#F3F1EC]" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-3 w-28 rounded bg-[#F3F1EC]" />
                    <div className="h-5 w-4/5 rounded bg-[#F3F1EC]" />
                    <div className="h-3 w-full rounded bg-[#F3F1EC]" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : visibleMatches.length === 0 ? (
        <div className="rounded-xl border border-[#E5E1D8] bg-white px-6 py-16 text-center">
          <p className="font-serif text-xl font-medium text-[#1C1917]">
            {tab === 'pending'
              ? 'No pending matches right now'
              : tab === 'confirmed'
                ? 'No confirmed reunions yet'
                : 'No dismissed pairs'}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#6B655D]">
            {tab === 'pending'
              ? 'Run a live Gemini AI scan across open catalog entries, or report a new lost or found item.'
              : tab === 'confirmed'
                ? 'When you verify and confirm a match pair, both records will appear here.'
                : 'Pairs you rule out during review are stored here in case you need to restore them.'}
          </p>
          {tab === 'pending' && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onRunAiScan}
                className="cursor-pointer rounded-lg bg-[#B45309] px-4 py-2 text-sm font-medium text-white hover:bg-[#92400E]"
              >
                Run Live AI Match Scan
              </button>
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="cursor-pointer rounded-lg border border-[#D6CFC2] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] hover:border-[#1C1917]"
              >
                Browse All Items
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {visibleMatches.map((match) => {
            const lostItem = itemById.get(match.lostItemId)!;
            const foundItem = itemById.get(match.foundItemId)!;

            return (
              <article
                key={match.id}
                className="overflow-hidden rounded-xl border border-[#E5E1D8] bg-white"
              >
                {/* Pair Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E1D8] px-6 py-3.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-[#B45309] tabular-nums">
                      {match.confidence}% confidence
                    </span>
                    <span aria-hidden="true" className="text-[#C7BFA9]">·</span>
                    <span className="font-semibold text-[#1C1917]">{match.tier}</span>
                    <span aria-hidden="true" className="text-[#C7BFA9]">·</span>
                    <span className="text-[#6B655D]">
                      {match.source === 'gemini' ? 'Live Gemini AI scan' : 'Campus catalog match'}
                    </span>
                  </div>

                  <span className="font-mono text-[#6B655D] tabular-nums">
                    {lostItem.accessionCode} ↔ {foundItem.accessionCode}
                  </span>
                </div>

                {/* Side-by-Side Comparison */}
                <div className="grid grid-cols-1 divide-y divide-[#E5E1D8] md:grid-cols-2 md:divide-x md:divide-y-0">
                  {[
                    { item: lostItem, roleLabel: 'Lost Report', colorClass: 'text-[#B91C1C]' },
                    { item: foundItem, roleLabel: 'Found Report', colorClass: 'text-[#15803D]' },
                  ].map(({ item, roleLabel, colorClass }) => (
                    <div
                      key={item.id}
                      onClick={() => onSelectItem(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectItem(item);
                        }
                      }}
                      className="group flex cursor-pointer flex-col gap-4 p-6 transition-colors hover:bg-[#FAF9F6] sm:flex-row"
                    >
                      <div className="w-full shrink-0 overflow-hidden rounded-lg border border-[#E5E1D8] sm:w-36">
                        <ItemMedia item={item} aspectClass="aspect-[4/3]" compact />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs text-[#6B655D]">
                          <span className={`font-semibold ${colorClass}`}>{roleLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.accessionCode}</span>
                        </div>
                        <h2 className="font-serif text-base font-medium leading-snug text-[#1C1917] group-hover:text-[#B45309]">
                          {item.title}
                        </h2>
                        <p className="line-clamp-2 text-xs leading-relaxed text-[#57534E]">
                          {item.description}
                        </p>
                        <div className="pt-1 text-xs text-[#6B655D]">
                          <span className="font-medium text-[#1C1917]">{item.location}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            {formatCampusDateTime(item.dateTime)}
                          </span>
                        </div>
                        <p className="text-xs text-[#6B655D]">
                          Contact: {item.contactName} ({item.contactInfo})
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* AI Explanation & Actions Footer */}
                <div className="flex flex-col gap-4 border-t border-[#E5E1D8] bg-[#FAF9F6] px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="max-w-3xl space-y-1.5">
                    <p className="text-sm leading-relaxed text-[#1C1917]">{match.explanation}</p>
                    {match.sharedTraits.length > 0 && (
                      <p className="text-xs text-[#6B655D]">
                        <span className="font-medium text-[#57534E]">Shared clues:</span>{' '}
                        {match.sharedTraits.join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {match.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onDismissMatch(match.id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D6CFC2] bg-white px-3.5 py-2 text-xs font-medium text-[#57534E] transition-colors hover:border-[#1C1917] hover:text-[#1C1917] whitespace-nowrap shrink-0"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Dismiss</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onConfirmMatch(match.id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Confirm Reunion</span>
                        </button>
                      </>
                    )}

                    {match.status === 'confirmed' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                        <Check className="h-4 w-4" />
                        Reunited &amp; Verified
                      </span>
                    )}

                    {match.status === 'dismissed' && (
                      <button
                        type="button"
                        onClick={() => onRestoreMatch(match.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D6CFC2] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] hover:border-[#B45309] hover:text-[#B45309] whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Restore to Review</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
