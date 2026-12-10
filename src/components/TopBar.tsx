import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { ActiveView, UserProfile } from '../types';

interface TopBarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  pendingMatchCount: number;
  currentUser: UserProfile | null;
}

export function TopBar({
  activeView,
  onNavigate,
  pendingMatchCount,
  currentUser,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'matches', label: 'Matches' },
    { id: 'report-lost', label: 'Report Lost' },
    { id: 'report-found', label: 'Report Found' },
    currentUser
      ? { id: 'profile', label: 'Profile' }
      : { id: 'login', label: 'Sign In' },
  ];

  const handleSelect = (view: ActiveView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  const primaryActionTarget: ActiveView =
    activeView === 'report-lost' ? 'report-found' : 'report-lost';
  const primaryActionLabel =
    activeView === 'report-lost' ? 'Report Found' : 'Report Lost';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E1D8] bg-[#FAF9F6]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="cursor-pointer font-serif text-xl font-semibold tracking-tight text-[#1C1917] transition-colors hover:text-[#B45309] whitespace-nowrap shrink-0"
        >
          Lost and Find
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative cursor-pointer py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-[#1C1917]'
                    : 'text-[#6B655D] hover:text-[#1C1917]'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'matches' && pendingMatchCount > 0 && (
                  <span className="ml-1.5 font-mono text-xs text-[#B45309] tabular-nums">
                    ({pendingMatchCount})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#B45309]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button (and mobile nav toggle on narrow screens) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect(primaryActionTarget)}
            className="cursor-pointer rounded-lg bg-[#B45309] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#92400E] whitespace-nowrap shrink-0"
          >
            {primaryActionLabel}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#E5E1D8] text-[#1C1917] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation sheet */}
      {mobileMenuOpen && (
        <div className="border-t border-[#E5E1D8] bg-[#FAF9F6] px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#F3F1EC] text-[#1C1917]'
                      : 'text-[#6B655D] hover:bg-[#F3F1EC]/60 hover:text-[#1C1917]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'matches' && pendingMatchCount > 0 && (
                    <span className="font-mono text-xs text-[#B45309] tabular-nums">
                      {pendingMatchCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
