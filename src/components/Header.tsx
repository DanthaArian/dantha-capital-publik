import { useEffect, useState } from 'react';
import { Camera, Download, Menu, MessageCircle, Moon, Plus, Settings, Sun, X } from 'lucide-react';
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
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  const closeMenu = () => setIsMenuOpen(false);
  const runMenuAction = (action: () => void) => {
    closeMenu();
    action();
  };

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 24);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-zinc-950/80 backdrop-blur-xl">
      <div className="mx-auto flex min-h-[64px] max-w-[1600px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#1C1C1E] shadow-sm">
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

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAssistant}
            title="Tanya Masacika"
            aria-label="Tanya Masacika"
            className="flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-xl px-2 text-pink-300 transition-colors hover:bg-pink-500/10 active:scale-95 sm:px-3"
          >
            <MessageCircle className="h-5 w-5" strokeWidth={1.75} />
            <span className="hidden text-sm font-medium sm:inline">Masacika</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Pengaturan API Key dan akun"
            aria-label="Pengaturan API Key dan akun"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-pink-300 transition-colors hover:bg-pink-500/10 active:scale-95"
          >
            <Settings className="h-5 w-5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onOpenExport}
            title="Ekspor Data"
            aria-label="Ekspor Data"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-300 transition-colors hover:bg-white/10 sm:hidden"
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
              className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-300 transition-colors hover:bg-white/10"
            >
              <Download className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-300 transition-colors hover:bg-white/10"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" strokeWidth={1.75} /> : <Moon className="h-4 w-4" strokeWidth={1.75} />}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-expanded={isMenuOpen}
            aria-controls="header-navigation-drawer"
            aria-label={isMenuOpen ? 'Tutup navigasi' : 'Buka navigasi'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-200 transition-colors hover:bg-white/10 active:scale-95"
          >
            <span className="relative flex h-5 w-5 items-center justify-center" aria-hidden="true">
              <Menu className={`absolute h-5 w-5 transition-all duration-220 ${isMenuOpen ? 'rotate-90 opacity-0' : 'rotate-0 opacity-100'}`} strokeWidth={1.8} />
              <X className={`absolute h-5 w-5 transition-all duration-220 ${isMenuOpen ? 'rotate-0 opacity-100' : '-rotate-90 opacity-0'}`} strokeWidth={1.8} />
            </span>
          </button>
        </div>
      </div>
      {isMenuOpen && (
        <>
          <button type="button" aria-label="Tutup navigasi" onClick={closeMenu} className="fixed inset-0 top-16 z-40 cursor-default bg-black/30 backdrop-blur-[2px]" />
          <aside id="header-navigation-drawer" aria-label="Menu aksi" className="absolute right-4 top-[calc(100%+0.75rem)] z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-[#1C1C1E]/95 p-2.5 shadow-[0_16px_50px_rgba(0,0,0,0.4)] backdrop-blur-2xl sm:right-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-3 pb-2.5 pt-1">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Menu cepat</p>
              <button type="button" onClick={closeMenu} aria-label="Tutup menu" className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-1 grid gap-0.5">
              <button type="button" onClick={() => runMenuAction(onOpenAssistant)} className="header-menu-item"><MessageCircle /> Tanya Masacika</button>
              <button type="button" onClick={() => runMenuAction(onOpenScanner)} className="header-menu-item"><Camera /> Foto struk</button>
              <button type="button" onClick={() => runMenuAction(onOpenAddTransaction)} className="header-menu-item"><Plus /> Catat transaksi</button>
              <button type="button" onClick={() => runMenuAction(onOpenExport)} className="header-menu-item"><Download /> Ekspor data</button>
              <button type="button" onClick={() => runMenuAction(onOpenSettings)} className="header-menu-item"><Settings /> Pengaturan</button>
              <button type="button" onClick={() => runMenuAction(onToggleTheme)} className="header-menu-item"><span>{theme === 'dark' ? <Sun /> : <Moon />}</span>{theme === 'dark' ? 'Mode terang' : 'Mode gelap'}</button>
            </div>
          </aside>
        </>
      )}
    </header>
  );
}
