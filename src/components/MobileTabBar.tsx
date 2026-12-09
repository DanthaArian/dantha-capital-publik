import { useState } from 'react';
import { Camera, ClipboardList, FileText, LayoutDashboard, MessageCircle, Plus, ReceiptText, X } from 'lucide-react';

type AppTab = 'overview' | 'transactions' | 'planner' | 'notes' | 'calendar' | 'monthly' | 'music' | 'chat';

interface MobileTabBarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onOpenScanner: () => void;
  onOpenAddTransaction: () => void;
  onOpenAssistant: () => void;
}

export function MobileTabBar({
  activeTab,
  onTabChange,
  onOpenScanner,
  onOpenAddTransaction,
  onOpenAssistant,
}: MobileTabBarProps) {
  const [isQuickMenuOpen, setIsQuickMenuOpen] = useState(false);

  const goToTab = (tab: AppTab) => {
    setIsQuickMenuOpen(false);
    onTabChange(tab);
  };

  return (
    <>
      {isQuickMenuOpen && (
        <div
          onClick={() => setIsQuickMenuOpen(false)}
          className="fixed inset-0 z-40 flex flex-col justify-end bg-black/55 p-4 pb-24 backdrop-blur-sm sm:hidden"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="mx-auto w-full max-w-sm rounded-3xl border border-white/10 bg-[#1C1C1E] p-4"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/25" />
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Tambah transaksi</span>
              <button
                type="button"
                onClick={() => setIsQuickMenuOpen(false)}
                aria-label="Tutup menu tambah"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 hover:bg-white/10"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => { setIsQuickMenuOpen(false); onOpenScanner(); }}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-pink-500 px-4 text-left text-sm font-semibold text-white transition hover:bg-pink-400"
            >
              <Camera className="h-5 w-5" strokeWidth={1.75} />
              Foto atau upload struk
            </button>
            <button
              type="button"
              onClick={() => { setIsQuickMenuOpen(false); onOpenAddTransaction(); }}
              className="mt-2 flex min-h-12 w-full items-center gap-3 rounded-xl border border-white/10 bg-[#2C2C2E] px-4 text-left text-sm font-medium text-white transition hover:bg-[#3A3A3C]"
            >
              <Plus className="h-5 w-5" strokeWidth={1.75} />
              Catat manual
            </button>
          </div>
        </div>
      )}

      <nav
        aria-label="Navigasi utama"
        className="floating-tab-bar fixed inset-x-3 bottom-3 z-40 rounded-full border border-white/15 bg-zinc-950/80 px-2 pt-1.5 shadow-[0_10px_35px_rgba(0,0,0,0.35)] backdrop-blur-2xl sm:hidden"
        style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto flex max-w-lg items-center justify-between gap-0.5">
          <button
            type="button"
            onClick={() => goToTab('overview')}
            aria-current={activeTab === 'overview' ? 'page' : undefined}
            className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition ${activeTab === 'overview' ? 'text-pink-400' : 'text-zinc-500'}`}
          >
            <LayoutDashboard className="h-5 w-5" strokeWidth={1.75} />
            <span className="text-[10px]">Ringkasan</span>
          </button>
          <button
            type="button"
            onClick={() => goToTab('planner')}
            aria-current={activeTab === 'planner' ? 'page' : undefined}
            className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 transition ${activeTab === 'planner' ? 'bg-white/12 text-pink-400' : 'text-zinc-500'}`}
          >
            <ClipboardList className="h-5 w-5" strokeWidth={1.75} />
            <span className="text-[10px]">To-do</span>
          </button>
          <button
            type="button"
            onClick={() => goToTab('transactions')}
            aria-current={activeTab === 'transactions' ? 'page' : undefined}
            className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition ${activeTab === 'transactions' ? 'text-pink-400' : 'text-zinc-500'}`}
          >
            <ReceiptText className="h-5 w-5" strokeWidth={1.75} />
            <span className="text-[10px]">Transaksi</span>
          </button>
          <button
            type="button"
            onClick={() => setIsQuickMenuOpen((open) => !open)}
            aria-label={isQuickMenuOpen ? 'Tutup tambah transaksi' : 'Tambah transaksi'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-pink-500 text-white transition hover:bg-pink-400 active:scale-95"
          >
            {isQuickMenuOpen ? <X className="h-5 w-5" strokeWidth={1.75} /> : <Plus className="h-6 w-6" strokeWidth={1.75} />}
          </button>
          <button
            type="button"
            onClick={() => goToTab('notes')}
            aria-current={activeTab === 'notes' ? 'page' : undefined}
            className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 transition ${activeTab === 'notes' ? 'bg-white/12 text-pink-400' : 'text-zinc-500'}`}
          >
            <FileText className="h-5 w-5" strokeWidth={1.75} />
            <span className="text-[10px]">Catatan</span>
          </button>
          <button
            type="button"
            onClick={() => { goToTab('chat'); onOpenAssistant(); }}
            aria-current={activeTab === 'chat' ? 'page' : undefined}
            className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition ${activeTab === 'chat' ? 'text-pink-400' : 'text-zinc-500'}`}
          >
            <MessageCircle className="h-5 w-5" strokeWidth={1.75} />
            <span className="text-[10px]">Masacika</span>
          </button>
        </div>
      </nav>
    </>
  );
}
