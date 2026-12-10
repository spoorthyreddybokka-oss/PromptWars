import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, CheckCircle2, X } from 'lucide-react';
import { INITIAL_MOCK_ITEMS, INITIAL_MOCK_MATCHES } from './data/mockItems';
import type { ActiveView, CatalogItem, ItemMatch, UserProfile } from './types';
import {
  confirmMatchPair,
  createCatalogItem,
  deleteCatalogItem,
  dismissMatchPair,
  fetchServerState,
  logoutUserAccount,
  resetDemoCatalog,
  restoreMatchPair,
  runLiveItemMatching,
  toggleItemReunited,
} from './services/aiService';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { ReportItemForm } from './components/ReportItemForm';
import { MatchesView } from './components/MatchesView';
import { ItemDetailDrawer } from './components/ItemDetailDrawer';
import { LoginView } from './components/LoginView';
import { ProfileView } from './components/ProfileView';

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const VIEW_TO_PATH: Record<ActiveView, string> = {
  dashboard: '/',
  matches: '/matches',
  'report-lost': '/report/lost',
  'report-found': '/report/found',
  login: '/login',
  profile: '/profile',
};

function pathToView(pathname: string): ActiveView {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/matches') return 'matches';
  if (clean === '/report/lost') return 'report-lost';
  if (clean === '/report/found') return 'report-found';
  if (clean === '/login') return 'login';
  if (clean === '/profile') return 'profile';
  return 'dashboard';
}

export default function App() {
  const [items, setItems] = useState<CatalogItem[]>(INITIAL_MOCK_ITEMS);
  const [matches, setMatches] = useState<ItemMatch[]>(INITIAL_MOCK_MATCHES);
  const [isModified, setIsModified] = useState(false);

  // Session Bearer token and user profile kept strictly in React memory
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>(() =>
    pathToView(window.location.pathname)
  );
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isScanningMatches, setIsScanningMatches] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Sync catalog & matches from persistent server store on load
  useEffect(() => {
    let cancelled = false;
    fetchServerState()
      .then((state) => {
        if (cancelled) return;
        setItems(state.items);
        setMatches(state.matches);
        setIsModified(state.isModified);
      })
      .catch(() => {
        // Keep seeded initial state visible if offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Support browser back/forward navigation across all SPA paths
  useEffect(() => {
    const handlePopState = () => {
      setActiveView(pathToView(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleNavigate = (view: ActiveView) => {
    const targetPath = VIEW_TO_PATH[view];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ view }, '', targetPath);
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const applyServerState = (state: {
    items: CatalogItem[];
    matches: ItemMatch[];
    isModified: boolean;
  }) => {
    setItems(state.items);
    setMatches(state.matches);
    setIsModified(state.isModified);
  };

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? null,
    [items, selectedItemId]
  );

  const selectedItemLinkedMatches = useMemo(() => {
    if (!selectedItemId) return [];
    return matches.filter(
      (m) => m.lostItemId === selectedItemId || m.foundItemId === selectedItemId
    );
  }, [matches, selectedItemId]);

  const pendingMatchCount = useMemo(() => {
    const validIds = new Set(items.map((i) => i.id));
    return matches.filter(
      (m) => m.status === 'pending' && validIds.has(m.lostItemId) && validIds.has(m.foundItemId)
    ).length;
  }, [items, matches]);

  const handleAuthSuccess = (token: string, user: UserProfile, isNewAccount: boolean) => {
    setAuthToken(token);
    setCurrentUser(user);
    handleNavigate('profile');
    setToast({
      message: isNewAccount
        ? `Welcome to Lost and Find, ${user.fullName}. Your campus profile is ready.`
        : `Signed in as ${user.fullName}.`,
    });
  };

  const handleLogout = async () => {
    const tokenToRevoke = authToken;
    setAuthToken(null);
    setCurrentUser(null);
    handleNavigate('dashboard');
    try {
      await logoutUserAccount(tokenToRevoke);
    } catch {
      // Session already cleared locally
    }
    setToast({ message: 'You have been signed out.' });
  };

  const handleRunAiScan = async (silentToast = false): Promise<ItemMatch[] | null> => {
    setIsScanningMatches(true);
    setScanError(null);
    try {
      const updated = await runLiveItemMatching();
      applyServerState(updated);
      const pendingFound = updated.matches.filter((m) => m.status === 'pending').length;
      if (!silentToast) {
        setToast({
          message:
            pendingFound > 0
              ? `Gemini AI scan complete: ${pendingFound} candidate match${pendingFound === 1 ? '' : 'es'} ranked.`
              : 'Gemini AI scan complete: no new candidate pairs found.',
        });
      }
      return updated.matches;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to complete live Gemini AI scan.';
      setScanError(message);
      return null;
    } finally {
      setIsScanningMatches(false);
    }
  };

  const handleSubmitItem = async (
    payload: Omit<CatalogItem, 'id' | 'accessionCode' | 'status'>
  ) => {
    const saved = await createCatalogItem(payload, authToken);
    applyServerState(saved);

    const updatedMatches = await handleRunAiScan(true);
    const newItemMatches = (updatedMatches ?? []).filter(
      (m) =>
        m.status === 'pending' &&
        (m.lostItemId === saved.item.id || m.foundItemId === saved.item.id)
    );

    handleNavigate('dashboard');

    if (newItemMatches.length > 0) {
      const best = Math.max(...newItemMatches.map((m) => m.confidence));
      setToast({
        message: `${saved.item.accessionCode} logged — Gemini found ${newItemMatches.length} potential match${
          newItemMatches.length === 1 ? '' : 'es'
        } (up to ${best}% confidence).`,
        actionLabel: 'View Matches',
        onAction: () => {
          setToast(null);
          handleNavigate('matches');
        },
      });
    } else if (updatedMatches === null) {
      setToast({
        message: `${saved.item.accessionCode} saved to catalog. Live AI match scan could not run — you can retry on the Matches page.`,
        actionLabel: 'Open Matches',
        onAction: () => {
          setToast(null);
          handleNavigate('matches');
        },
      });
    } else {
      setToast({
        message: `${saved.item.accessionCode} added to the campus catalog and scanned for matches.`,
      });
    }
  };

  const handleConfirmMatch = async (matchId: string) => {
    try {
      const updated = await confirmMatchPair(matchId);
      applyServerState(updated);
      setToast({
        message: 'Match confirmed — both campus records have been marked as Reunited.',
      });
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not confirm match.',
      });
    }
  };

  const handleDismissMatch = async (matchId: string) => {
    try {
      const updated = await dismissMatchPair(matchId);
      applyServerState(updated);
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not dismiss match.',
      });
    }
  };

  const handleRestoreMatch = async (matchId: string) => {
    try {
      const updated = await restoreMatchPair(matchId);
      applyServerState(updated);
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not restore match.',
      });
    }
  };

  const handleToggleReunited = async (itemId: string) => {
    try {
      const updated = await toggleItemReunited(itemId);
      applyServerState(updated);
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not update item status.',
      });
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    try {
      const updated = await deleteCatalogItem(itemId, authToken);
      applyServerState(updated);
      setSelectedItemId(null);
      setToast({ message: 'Report removed from the campus catalog.' });
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not delete report.',
      });
    }
  };

  const handleResetDemo = async () => {
    try {
      const fresh = await resetDemoCatalog();
      applyServerState(fresh);
      setSelectedItemId(null);
      setScanError(null);
      setToast({ message: 'Restored the 10 preloaded university campus catalog items.' });
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'Could not reset demo data.',
      });
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#1C1917]">
      <TopBar
        activeView={activeView}
        onNavigate={handleNavigate}
        pendingMatchCount={pendingMatchCount}
        currentUser={currentUser}
      />

      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeView === 'dashboard' && (
              <DashboardView
                items={items}
                matches={matches}
                onSelectItem={(item) => setSelectedItemId(item.id)}
                onNavigate={handleNavigate}
                onResetDemo={() => {
                  void handleResetDemo();
                }}
                hasCustomChanges={isModified}
              />
            )}

            {activeView === 'matches' && (
              <MatchesView
                items={items}
                matches={matches}
                isScanning={isScanningMatches}
                scanError={scanError}
                onRunAiScan={() => {
                  void handleRunAiScan(false);
                }}
                onConfirmMatch={(id) => {
                  void handleConfirmMatch(id);
                }}
                onDismissMatch={(id) => {
                  void handleDismissMatch(id);
                }}
                onRestoreMatch={(id) => {
                  void handleRestoreMatch(id);
                }}
                onSelectItem={(item) => setSelectedItemId(item.id)}
                onNavigate={handleNavigate}
              />
            )}

            {activeView === 'report-lost' && (
              <ReportItemForm
                key={`report-lost-form-${currentUser?.id ?? 'guest'}`}
                mode="lost"
                currentUser={currentUser}
                onSubmitItem={handleSubmitItem}
                onNavigate={handleNavigate}
              />
            )}

            {activeView === 'report-found' && (
              <ReportItemForm
                key={`report-found-form-${currentUser?.id ?? 'guest'}`}
                mode="found"
                currentUser={currentUser}
                onSubmitItem={handleSubmitItem}
                onNavigate={handleNavigate}
              />
            )}

            {activeView === 'login' && (
              <LoginView
                onAuthSuccess={handleAuthSuccess}
                onNavigate={handleNavigate}
              />
            )}

            {activeView === 'profile' && (
              <ProfileView
                user={currentUser}
                authToken={authToken}
                items={items}
                matches={matches}
                onProfileUpdated={(updated) => setCurrentUser(updated)}
                onLogout={() => {
                  void handleLogout();
                }}
                onSelectItem={(item) => setSelectedItemId(item.id)}
                onNavigate={handleNavigate}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="mt-12 border-t border-[#E5E1D8] bg-[#FAF9F6]">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-3 px-4 py-6 text-xs text-[#6B655D] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>Lost and Find · University Campus &amp; Library Lost-and-Found Registry</p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('dashboard')}
              className="cursor-pointer transition-colors hover:text-[#1C1917]"
            >
              All Items
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('matches')}
              className="cursor-pointer transition-colors hover:text-[#1C1917]"
            >
              AI Matches
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('report-lost')}
              className="cursor-pointer transition-colors hover:text-[#1C1917]"
            >
              Report Lost
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('report-found')}
              className="cursor-pointer transition-colors hover:text-[#1C1917]"
            >
              Report Found
            </button>
            <button
              type="button"
              onClick={() => handleNavigate(currentUser ? 'profile' : 'login')}
              className="cursor-pointer transition-colors hover:text-[#1C1917]"
            >
              {currentUser ? 'Profile' : 'Sign In'}
            </button>
          </div>
        </div>
      </footer>

      <ItemDetailDrawer
        item={selectedItem}
        linkedMatches={selectedItemLinkedMatches}
        onClose={() => setSelectedItemId(null)}
        onToggleReunited={(id) => {
          void handleToggleReunited(id);
        }}
        onDeleteItem={(id) => {
          void handleDeleteItem(id);
        }}
        onJumpToMatches={() => {
          setSelectedItemId(null);
          handleNavigate('matches');
        }}
      />

      {/* Completion Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-3 rounded-xl border border-[#292524] bg-[#1C1917] px-4 py-3 text-sm text-[#FAF9F6] shadow-lg"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F59E0B]" />
            <p className="flex-1 text-xs leading-relaxed">{toast.message}</p>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={toast.onAction}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-xs text-[#FCD34D] hover:underline whitespace-nowrap shrink-0"
              >
                <span>{toast.actionLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="cursor-pointer p-0.5 text-[#A8A29E] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
