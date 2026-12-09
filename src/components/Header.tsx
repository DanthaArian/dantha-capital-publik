import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  const menuRef = useRef<HTMLElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
        menuTriggerRef.current?.focus();
        return;
      }

      if (event.key !== 'Tab' || !menuRef.current) return;
      const focusableElements = menuRef.current.querySelectorAll<HTMLElement>('button:not(:disabled)');
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement?.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    menuRef.current?.querySelector<HTMLElement>('[data-menu-item]')?.focus();
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  const closeMenu = () => {
    setIsMenuOpen(false);
    menuTriggerRef.current?.focus();
  };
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
          </div>
          <button
            ref={menuTriggerRef}
            type="button"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-expanded={isMenuOpen}
            aria-controls="header-navigation-drawer"
            aria-haspopup="dialog"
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
      {isMenuOpen && createPortal(
        <>
          <button type="button" aria-label="Tutup menu cepat" onClick={closeMenu} className="fixed inset-0 z-[60] cursor-default bg-black/65 backdrop-blur-sm" />
          <aside
            ref={menuRef}
            id="header-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="header-navigation-title"
            className="fixed inset-x-0 bottom-0 z-[70] rounded-t-3xl border border-white/10 bg-[#1C1C1E]/[0.98] px-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-16px_50px_rgba(0,0,0,0.4)] backdrop-blur-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:top-[calc(100%+0.75rem)] sm:right-6 sm:w-[min(22rem,calc(100vw-2rem))] sm:rounded-2xl sm:p-2.5 sm:shadow-[0_16px_50px_rgba(0,0,0,0.4)]"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
            <div className="flex items-center justify-between border-b border-white/[0.08] px-3 pb-2.5 pt-1">
              <p id="header-navigation-title" className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Menu lainnya</p>
              <button type="button" onClick={closeMenu} aria-label="Tutup menu cepat" className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-1 grid gap-0.5" role="group" aria-label="Fitur lainnya">
              <button type="button" data-menu-item onClick={() => runMenuAction(onOpenAssistant)} className="header-menu-item"><MessageCircle /> Tanya Masacika</button>
              <button type="button" onClick={() => runMenuAction(onOpenExport)} className="header-menu-item"><Download /> Ekspor data</button>
              <button type="button" onClick={() => runMenuAction(onOpenSettings)} className="header-menu-item"><Settings /> Pengaturan</button>
              <button type="button" onClick={() => runMenuAction(onToggleTheme)} className="header-menu-item"><span>{theme === 'dark' ? <Sun /> : <Moon />}</span>{theme === 'dark' ? 'Mode terang' : 'Mode gelap'}</button>
            </div>
          </aside>
        </>,
        document.body,
      )}
    </header>
  );
}
