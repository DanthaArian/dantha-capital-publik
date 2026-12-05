import { useState } from 'react';
import { KeyRound, LogOut, ShieldCheck, X } from 'lucide-react';
import { saveGeminiApiKey } from '../utils/storage';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  geminiApiKey: string;
  onUpdateApiKey: (key: string) => void;
  userEmail: string;
  onLogout: () => Promise<void>;
}

export function SettingsModal({
  isOpen,
  onClose,
  geminiApiKey,
  onUpdateApiKey,
  userEmail,
  onLogout,
}: SettingsModalProps) {
  const [keyInput, setKeyInput] = useState(geminiApiKey);
  const [showSavedToast, setShowSavedToast] = useState(false);
  const [saveError, setSaveError] = useState('');

  if (!isOpen) return null;

  const handleSaveKey = () => {
    setSaveError('');
    try {
      saveGeminiApiKey(keyInput);
      onUpdateApiKey(keyInput.trim());
      setShowSavedToast(true);
      window.setTimeout(() => setShowSavedToast(false), 2500);
    } catch (error) {
      setShowSavedToast(false);
      setSaveError(error instanceof Error ? `API Key gagal disimpan: ${error.message}` : 'API Key gagal disimpan.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-0 backdrop-blur-xl sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="w-full max-w-lg overflow-hidden rounded-t-3xl border border-white/10 bg-zinc-950/95 text-white sm:rounded-3xl"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 id="settings-title" className="text-base font-semibold">Pengaturan Dantha Capital</h2>
            <p className="mt-1 text-xs text-zinc-400">Kunci API Masacika dan akun kamu</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-white/10"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </header>

        <div className="space-y-6 p-5">
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-pink-400" strokeWidth={1.75} />
              <h3 className="text-sm font-semibold">Gemini API Key Masacika</h3>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              Masukkan API Key Gemini milikmu sendiri. Kunci disimpan di localStorage perangkat ini dan tidak dikirim ke Dantha Capital.
              Jika kosong, aplikasi memakai VITE_GEMINI_API_KEY bila tersedia.
            </p>
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-xs font-medium text-pink-400 hover:text-pink-300"
            >
              Dapatkan Gemini API Key
            </a>
            <div className="flex gap-2">
              <input
                type="password"
                value={keyInput}
                onChange={(event) => setKeyInput(event.target.value)}
                autoComplete="off"
                aria-label="Gemini API Key"
                placeholder="Masukkan Gemini API Key"
                className="min-h-12 min-w-0 flex-1 rounded-xl border border-white/10 bg-[#2C2C2E] px-3 text-sm outline-none transition focus:border-pink-500"
              />
              <button
                type="button"
                onClick={handleSaveKey}
                className="min-h-12 rounded-xl bg-pink-500 px-4 text-sm font-semibold text-white transition hover:bg-pink-400"
              >
                Simpan
              </button>
            </div>
            {showSavedToast && (
              <p role="status" className="flex items-center gap-1.5 text-xs text-pink-300">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                API Key tersimpan di perangkat ini.
              </p>
            )}
            {saveError && <p role="alert" className="text-xs text-rose-300">{saveError}</p>}
          </section>

          <section className="border-t border-white/10 pt-5">
            <p className="text-xs text-zinc-500">Akun masuk</p>
            <p className="mt-1 break-all text-sm text-zinc-200">{userEmail}</p>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 text-sm font-semibold text-rose-200 transition hover:bg-rose-400/15"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
              Keluar dari Dantha Capital
            </button>
          </section>
        </div>
      </section>
    </div>
  );
}
