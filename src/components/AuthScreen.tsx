import { useState, type FormEvent } from 'react';
import { ArrowRight, LockKeyhole, Mail } from 'lucide-react';
import { getSupabaseClient } from '../utils/supabase';

export function AuthScreen() {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isConfigured = Boolean(getSupabaseClient());

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError('Autentikasi belum tersedia. Tambahkan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY ke konfigurasi lingkungan.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'sign-in') {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
      } else {
        const { data, error: authError } = await supabase.auth.signUp({ email, password });
        if (authError) throw authError;
        if (!data.session) {
          setNotice('Akun berhasil dibuat. Periksa email untuk konfirmasi sebelum masuk.');
        }
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Autentikasi gagal. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-start justify-center overflow-y-auto bg-black px-4 py-8 text-white sm:items-center sm:py-10">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-[#1C1C1E] p-6 sm:p-8">
        <div className="mb-7 flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white">
            <img src="/logo-dantha-capital.jpg" alt="Logo Dantha Capital" className="h-full w-full object-contain" />
          </div>
          <div>
            <p className="text-xs font-medium text-zinc-400">Selamat datang di</p>
            <h1 className="text-xl font-semibold tracking-tight">Dantha Capital</h1>
          </div>
        </div>

        <h2 className="text-2xl font-semibold tracking-tight">
          {mode === 'sign-in' ? 'Masuk ke akun' : 'Buat akun'}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Data keuangan dan agenda tersimpan terpisah untuk setiap akun.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-zinc-300">Email</span>
            <span className="relative block">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" strokeWidth={1.75} />
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-white/10 bg-[#2C2C2E] pl-10 pr-3 text-sm outline-none transition focus:border-pink-500"
                placeholder="nama@email.com"
              />
            </span>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-zinc-300">Kata sandi</span>
            <span className="relative block">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" strokeWidth={1.75} />
              <input
                type="password"
                autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-white/10 bg-[#2C2C2E] pl-10 pr-3 text-sm outline-none transition focus:border-pink-500"
                placeholder="Minimal 6 karakter"
              />
            </span>
          </label>

          {error && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</p>}
          {notice && <p role="status" className="rounded-xl border border-pink-400/20 bg-pink-400/10 p-3 text-sm text-pink-200">{notice}</p>}
          {!isConfigured && (
            <p className="rounded-xl border border-white/10 bg-black/20 p-3 text-xs leading-relaxed text-zinc-400">
              Layanan akun belum dikonfigurasi untuk instalasi ini. Atur kredensial Supabase di environment proyek.
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-pink-500 px-4 text-sm font-semibold text-white transition hover:bg-pink-400 disabled:cursor-wait disabled:opacity-60"
          >
            {isSubmitting ? 'Memproses…' : mode === 'sign-in' ? 'Masuk' : 'Daftar'}
            {!isSubmitting && <ArrowRight className="h-4 w-4" strokeWidth={1.75} />}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-zinc-400">
          {mode === 'sign-in' ? 'Belum punya akun?' : 'Sudah punya akun?'}{' '}
          <button
            type="button"
            onClick={() => {
              setMode((current) => current === 'sign-in' ? 'sign-up' : 'sign-in');
              setError('');
              setNotice('');
            }}
            className="min-h-11 px-1 font-semibold text-pink-400 transition hover:text-pink-300"
          >
            {mode === 'sign-in' ? 'Daftar' : 'Masuk'}
          </button>
        </p>
      </section>
    </main>
  );
}
