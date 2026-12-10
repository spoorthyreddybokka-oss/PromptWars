import { useMemo, useState } from 'react';
import { ArrowUpRight, LayoutGrid, List, RotateCcw, Search, X } from 'lucide-react';
import {
  ITEM_CATEGORIES,
  type ActiveView,
  type CatalogItem,
  type ItemCategory,
  type ItemMatch,
} from '../types';
import { formatCampusDateTime } from '../services/aiService';
import { ItemMedia } from './ItemMedia';

interface DashboardViewProps {
  items: CatalogItem[];
  matches: ItemMatch[];
  onSelectItem: (item: CatalogItem) => void;
  onNavigate: (view: ActiveView) => void;
  onResetDemo: () => void;
  hasCustomChanges: boolean;
}

type StatusFilter = 'all' | 'lost' | 'found' | 'reunited';

export function DashboardView({
  items,
  matches,
  onSelectItem,
  onNavigate,
  onResetDemo,
  hasCustomChanges,
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory | 'All'>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const stats = useMemo(() => {
    const activeLost = items.filter((i) => i.type === 'lost' && i.status === 'open').length;
    const activeFound = items.filter((i) => i.type === 'found' && i.status === 'open').length;
    const reunited = items.filter((i) => i.status === 'reunited').length;
    const pendingMatches = matches.filter((m) => m.status === 'pending').length;
    return { activeLost, activeFound, reunited, pendingMatches };
  }, [items, matches]);

  const pendingMatchCountsByItem = useMemo(() => {
    const map = new Map<string, number>();
    for (const match of matches) {
      if (match.status !== 'pending') continue;
      map.set(match.lostItemId, (map.get(match.lostItemId) ?? 0) + 1);
      map.set(match.foundItemId, (map.get(match.foundItemId) ?? 0) + 1);
    }
    return map;
  }, [matches]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .filter((item) => {
        if (statusFilter === 'lost') return item.type === 'lost' && item.status === 'open';
        if (statusFilter === 'found') return item.type === 'found' && item.status === 'open';
        if (statusFilter === 'reunited') return item.status === 'reunited';
        return true;
      })
      .filter((item) => (categoryFilter === 'All' ? true : item.category === categoryFilter))
      .filter((item) => {
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q) ||
          item.campusZone.toLowerCase().includes(q) ||
          item.accessionCode.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());
  }, [items, searchQuery, statusFilter, categoryFilter]);

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCategoryFilter('All');
  };

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs text-[#6B655D] tabular-nums">
            University Campus &amp; Library Registry · {items.length} Cataloged Items
          </p>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
            Campus Lost &amp; Found Directory
          </h1>
          <p className="text-[15px] leading-relaxed text-[#57534E]">
            Browse all lost and found reports across libraries, lecture halls, and student spaces,
            or inspect AI-matched pairs ready for pickup verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('report-found')}
            className="cursor-pointer rounded-lg border border-[#D6CFC2] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:border-[#B45309] hover:text-[#B45309] whitespace-nowrap shrink-0"
          >
            Log Found Item
          </button>
          <button
            type="button"
            onClick={() => onNavigate('matches')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#1C1917] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#292524] whitespace-nowrap shrink-0"
          >
            <span>Review AI Matches</span>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* Hairline-Divided 4-Column Metric Strip (No Nested Cards) */}
      <section
        aria-label="Campus catalog overview"
        className="grid grid-cols-2 border-y border-[#E5E1D8] sm:grid-cols-4 sm:divide-x sm:divide-[#E5E1D8]"
      >
        <div className="py-4 pr-4 sm:px-5 sm:first:pl-0">
          <p className="text-xs font-medium text-[#6B655D]">Active Lost</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#1C1917] tabular-nums">
            {stats.activeLost}
          </p>
        </div>
        <div className="border-l border-[#E5E1D8] py-4 pl-4 sm:border-l-0 sm:px-5">
          <p className="text-xs font-medium text-[#6B655D]">Active Found</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#1C1917] tabular-nums">
            {stats.activeFound}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('matches')}
          className="group cursor-pointer border-t border-[#E5E1D8] py-4 pr-4 text-left transition-colors hover:bg-[#F3F1EC]/60 sm:border-t-0 sm:px-5"
        >
          <p className="flex items-center justify-between text-xs font-medium text-[#B45309]">
            <span>Pending AI Matches</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#B45309] tabular-nums">
            {stats.pendingMatches}
          </p>
        </button>
        <div className="border-t border-l border-[#E5E1D8] py-4 pl-4 sm:border-t-0 sm:border-l-0 sm:px-5 sm:last:pr-0">
          <p className="text-xs font-medium text-[#6B655D]">Reunited</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#15803D] tabular-nums">
            {stats.reunited}
          </p>
        </div>
      </section>

      {/* Workspace Filter & View Toolbar */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655D]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items, campus buildings, or tags..."
              aria-label="Search catalog items"
              className="h-10 w-full rounded-lg border border-[#E5E1D8] bg-white pl-9 pr-9 text-sm text-[#1C1917] placeholder:text-[#9C958B] transition-colors focus:border-[#B45309] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-[#6B655D] hover:text-[#1C1917]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Interactive Status Segmented Control */}
          <div
            role="group"
            aria-label="Filter by item status"
            className="inline-flex items-center gap-1 rounded-lg bg-[#F3F1EC] p-1 self-start"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'lost', label: 'Lost' },
                { id: 'found', label: 'Found' },
                { id: 'reunited', label: 'Reunited' },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#6B655D] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ItemCategory | 'All')}
            aria-label="Filter by category"
            className="h-10 cursor-pointer rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] focus:border-[#B45309] focus:outline-none"
          >
            <option value="All">All Categories</option>
            {ITEM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Display layout"
            className="inline-flex items-center gap-1 rounded-lg bg-[#F3F1EC] p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#6B655D] hover:text-[#1C1917]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors ${
                viewMode === 'table'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#6B655D] hover:text-[#1C1917]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          {hasCustomChanges && (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#6B655D] transition-colors hover:bg-[#F3F1EC] hover:text-[#1C1917] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Demo Data</span>
            </button>
          )}
        </div>
      </section>

      {/* Catalog Content */}
      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-[#E5E1D8] bg-white px-6 py-16 text-center">
          <p className="font-serif text-xl font-medium text-[#1C1917]">
            No catalog items match your filters
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#6B655D]">
            Try broadening your search terms, switching status tabs, or submitting a new Lost or
            Found item report.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={clearFilters}
              className="cursor-pointer rounded-lg border border-[#D6CFC2] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] hover:border-[#B45309] hover:text-[#B45309]"
            >
              Clear Filters
            </button>
            <button
              type="button"
              onClick={() => onNavigate('report-lost')}
              className="cursor-pointer rounded-lg bg-[#B45309] px-4 py-2 text-sm font-medium text-white hover:bg-[#92400E]"
            >
              Report Lost Item
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <section
          aria-label="Catalog items grid"
          className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          {filteredItems.map((item) => {
            const matchCount = pendingMatchCountsByItem.get(item.id) ?? 0;
            const statusTextColor =
              item.status === 'reunited'
                ? 'text-[#15803D]'
                : item.type === 'lost'
                  ? 'text-[#B91C1C]'
                  : 'text-[#15803D]';
            const statusLabel =
              item.status === 'reunited'
                ? 'Reunited'
                : item.type === 'lost'
                  ? 'Lost'
                  : 'Found';

            return (
              <article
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
                className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#E5E1D8] bg-white transition-colors duration-150 hover:border-[#C7BFA9] focus-visible:outline-2 focus-visible:outline-[#B45309]"
              >
                <ItemMedia item={item} aspectClass="aspect-[4/3]" />

                <div className="flex flex-1 flex-col p-5">
                  {/* Quiet Unboxed Inline Metadata Kicker (Zero Pills) */}
                  <div className="flex items-center gap-1.5 text-xs text-[#6B655D]">
                    <span className={`font-semibold ${statusTextColor}`}>{statusLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.accessionCode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.category}</span>
                  </div>

                  <h2 className="mt-2 font-serif text-lg font-medium leading-snug text-[#1C1917] transition-colors group-hover:text-[#B45309]">
                    {item.title}
                  </h2>

                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#57534E]">
                    {item.description}
                  </p>

                  <div className="mt-auto border-t border-[#F0ECE3] pt-4 mt-5 flex items-center justify-between gap-3 text-xs text-[#6B655D]">
                    <span className="truncate">{item.campusZone}</span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatCampusDateTime(item.dateTime)}
                    </span>
                  </div>

                  {matchCount > 0 && item.status === 'open' && (
                    <div className="mt-2.5 flex items-center justify-between text-xs font-medium text-[#B45309]">
                      <span>
                        {matchCount === 1
                          ? '1 potential AI match available'
                          : `${matchCount} potential AI matches available`}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section
          aria-label="Catalog items table"
          className="overflow-hidden rounded-xl border border-[#E5E1D8] bg-white"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E1D8] bg-[#FAF9F6] text-xs font-medium text-[#6B655D]">
                  <th className="px-4 py-3 font-medium">Ref</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Item</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 text-right font-medium">Date &amp; Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE3]">
                {filteredItems.map((item) => {
                  const matchCount = pendingMatchCountsByItem.get(item.id) ?? 0;
                  const statusLabel =
                    item.status === 'reunited'
                      ? 'Reunited'
                      : item.type === 'lost'
                        ? 'Lost'
                        : 'Found';
                  const statusColor =
                    item.status === 'reunited'
                      ? 'text-[#15803D]'
                      : item.type === 'lost'
                        ? 'text-[#B91C1C]'
                        : 'text-[#15803D]';
                  return (
                    <tr
                      key={item.id}
                      onClick={() => onSelectItem(item)}
                      className="cursor-pointer transition-colors hover:bg-[#FAF9F6]"
                    >
                      <td className="px-4 py-3.5 font-mono text-xs text-[#6B655D] tabular-nums whitespace-nowrap">
                        {item.accessionCode}
                      </td>
                      <td className={`px-4 py-3.5 text-xs font-semibold whitespace-nowrap ${statusColor}`}>
                        {statusLabel}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-[#1C1917]">{item.title}</div>
                        {matchCount > 0 && item.status === 'open' && (
                          <div className="mt-0.5 text-xs font-medium text-[#B45309]">
                            {matchCount} AI match{matchCount > 1 ? 'es' : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[#57534E]">{item.location}</td>
                      <td className="px-4 py-3.5 text-[#6B655D] whitespace-nowrap">
                        {item.category}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-[#6B655D] tabular-nums whitespace-nowrap">
                        {formatCampusDateTime(item.dateTime)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
