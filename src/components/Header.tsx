import { useEffect, useState } from 'react';
import { Camera, Download, MessageCircle, Moon, Plus, Settings, Sun } from 'lucide-react';
import type { ThemeMode } from '../utils/theme';

interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenScanner: () => void;
  onOpenAssistant: () => void;
  onOpenAddTransaction: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
}

export function Header({
  theme,
  onToggleTheme,
  onOpenScanner,
  onOpenAssistant,
  onOpenAddTransaction,
  onOpenExport,
  onOpenSettings,
}: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 24);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-zinc-950/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#1C1C1E]">
            <img src="/logo-dantha-capital.jpg" alt="Logo Dantha Capital" className="h-full w-full scale-[1.4] object-contain" />
          </div>
          <div className="min-w-0">
            <h1 className={`truncate font-semibold tracking-tight text-white transition-all duration-300 ${isScrolled ? 'text-lg' : 'text-xl sm:text-2xl'}`}>
              Dantha Capital
            </h1>
            <p className={`hidden text-xs text-zinc-400 transition-opacity sm:block ${isScrolled ? 'opacity-0' : 'opacity-100'}`}>
              Keuangan dan produktivitas, lebih teratur
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenAssistant}
            title="Tanya Masacika"
            aria-label="Tanya Masacika"
            className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-2 text-pink-300 transition hover:bg-pink-500/10 active:scale-95 sm:px-3"
          >
            <MessageCircle className="h-5 w-5" strokeWidth={1.75} />
            <span className="hidden text-sm font-medium sm:inline">Masacika</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Pengaturan API Key dan akun"
            aria-label="Pengaturan API Key dan akun"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-pink-300 transition hover:bg-pink-500/10 active:scale-95"
          >
            <Settings className="h-5 w-5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onOpenExport}
            title="Ekspor Data"
            aria-label="Ekspor Data"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-white/10 sm:hidden"
          >
            <Download className="h-5 w-5" strokeWidth={1.75} />
          </button>
          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-pink-500 px-3 text-sm font-semibold text-white transition hover:bg-pink-400 active:scale-95"
            >
              <Camera className="h-4 w-4" strokeWidth={1.75} />
              Foto struk
            </button>
            <button
              type="button"
              onClick={onOpenAddTransaction}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-[#2C2C2E] px-3 text-sm font-medium text-white transition hover:bg-[#3A3A3C] active:scale-95"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Catat
            </button>
            <button
              type="button"
              onClick={onOpenExport}
              title="Ekspor laporan"
              aria-label="Ekspor laporan"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-white/10"
            >
              <Download className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-white/10"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" strokeWidth={1.75} /> : <Moon className="h-4 w-4" strokeWidth={1.75} />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
