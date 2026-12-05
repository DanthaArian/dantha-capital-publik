import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AlertTriangle, ArrowLeftRight, X } from 'lucide-react';
import type { TransactionBucket } from '../types';
import {
  formatRupiah,
  generateId,
  getTodayDateString,
} from '../utils/formatters';

export interface TransferRequest {
  transferId: string;
  sourceBucket: TransactionBucket;
  destinationBucket: TransactionBucket;
  amount: number;
  date: string;
  note: string;
}

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  balances: Record<TransactionBucket, number>;
  onTransfer: (request: TransferRequest) => Promise<string | null>;
}

const BUCKETS: Array<{ value: TransactionBucket; label: string }> = [
  { value: 'OPERATIONAL', label: 'Uang Operasional' },
  { value: 'EMERGENCY', label: 'Dana Darurat' },
  { value: 'INVESTMENT', label: 'Saham/Kripto' },
];

const fieldClassName =
  'w-full rounded-xl border border-white/10 bg-[#202020] px-3.5 py-3 text-sm text-white outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/15';

export function TransferModal({ isOpen, onClose, balances, onTransfer }: TransferModalProps) {
  const [sourceBucket, setSourceBucket] = useState<TransactionBucket>('OPERATIONAL');
  const [destinationBucket, setDestinationBucket] = useState<TransactionBucket>('EMERGENCY');
  const [amountInput, setAmountInput] = useState('');
  const [date, setDate] = useState(getTodayDateString());
  const [note, setNote] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const transferIdRef = useRef<string | null>(null);

  if (!isOpen) return null;

  const amount = Number(amountInput);
  const protectionWarning = sourceBucket === 'INVESTMENT'
    ? 'Anda akan menarik dana dari kantong Saham/Kripto yang diproteksi. Pastikan perpindahan ini memang Anda inginkan.'
    : sourceBucket === 'EMERGENCY'
      ? 'Dana Darurat sebaiknya digunakan untuk kebutuhan mendesak. Pastikan transfer ini memang diperlukan.'
      : null;

  const clearFeedback = () => {
    setError(null);
    setSuccess(null);
    setSyncWarning(null);
    transferIdRef.current = null;
  };

  const validate = (): string | null => {
    if (sourceBucket === destinationBucket) return 'Kantong asal dan tujuan harus berbeda.';
    if (!Number.isSafeInteger(amount) || amount <= 0) return 'Masukkan nominal transfer yang valid.';
    if (!date) return 'Pilih tanggal transfer.';
    if (amount > balances[sourceBucket]) {
      return `Saldo ${BUCKETS.find((bucket) => bucket.value === sourceBucket)?.label} tidak mencukupi. Saldo tersedia ${formatRupiah(balances[sourceBucket])}.`;
    }
    return null;
  };

  const commitTransfer = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      setIsConfirming(false);
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      const syncMessage = await onTransfer({
        transferId: transferIdRef.current || (transferIdRef.current = generateId()),
        sourceBucket,
        destinationBucket,
        amount,
        date,
        note: note.trim(),
      });
      setSuccess('Transfer antar-kantong berhasil dicatat.');
      setSyncWarning(syncMessage);
      setAmountInput('');
      setNote('');
      setIsConfirming(false);
      transferIdRef.current = null;
    } catch (transferError) {
      setError(
        transferError instanceof Error
          ? transferError.message
          : 'Transfer gagal diproses. Periksa data lalu coba lagi.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    if (protectionWarning && !isConfirming) {
      setIsConfirming(true);
      return;
    }
    void commitTransfer();
  };

  const close = () => {
    if (isSaving) return;
    setIsConfirming(false);
    setError(null);
    setSuccess(null);
    setSyncWarning(null);
    setAmountInput('');
    setNote('');
    transferIdRef.current = null;
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        aria-labelledby="transfer-modal-title"
        aria-modal="true"
        className="max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-amber-300/15 bg-[#111111] text-white shadow-2xl sm:rounded-3xl"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400/10 text-amber-300">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
            <div>
              <h2 id="transfer-modal-title" className="text-base font-bold tracking-tight">
                Transfer Antar-Kantong
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">Perpindahan saldo tidak mengubah total kekayaan.</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup transfer"
            disabled={isSaving}
            onClick={close}
            className="rounded-xl p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form className="space-y-4 px-5 py-5 sm:px-6" onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-zinc-300">
              Kantong Asal
              <select
                className={`${fieldClassName} mt-1.5`}
                disabled={isSaving || isConfirming}
                value={sourceBucket}
                onChange={(event) => {
                  const nextSource = event.target.value as TransactionBucket;
                  setSourceBucket(nextSource);
                  if (nextSource === destinationBucket) {
                    setDestinationBucket(BUCKETS.find((bucket) => bucket.value !== nextSource)!.value);
                  }
                  clearFeedback();
                }}
              >
                {BUCKETS.map((bucket) => (
                  <option key={bucket.value} value={bucket.value}>{bucket.label}</option>
                ))}
              </select>
              <span className="mt-1.5 block font-normal text-zinc-500">
                Tersedia {formatRupiah(balances[sourceBucket])}
              </span>
            </label>

            <label className="block text-xs font-semibold text-zinc-300">
              Kantong Tujuan
              <select
                className={`${fieldClassName} mt-1.5`}
                disabled={isSaving || isConfirming}
                value={destinationBucket}
                onChange={(event) => {
                  setDestinationBucket(event.target.value as TransactionBucket);
                  clearFeedback();
                }}
              >
                {BUCKETS.filter((bucket) => bucket.value !== sourceBucket).map((bucket) => (
                  <option key={bucket.value} value={bucket.value}>{bucket.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-zinc-300">
              Nominal
              <input
                className={`${fieldClassName} mt-1.5`}
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                placeholder="Contoh: 250000"
                disabled={isSaving || isConfirming}
                value={amountInput}
                onChange={(event) => {
                  setAmountInput(event.target.value);
                  clearFeedback();
                }}
              />
            </label>
            <label className="block text-xs font-semibold text-zinc-300">
              Tanggal
              <input
                className={`${fieldClassName} mt-1.5`}
                type="date"
                disabled={isSaving || isConfirming}
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  clearFeedback();
                }}
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-zinc-300">
            Catatan <span className="font-normal text-zinc-500">(opsional)</span>
            <textarea
              className={`${fieldClassName} mt-1.5 resize-y`}
              rows={2}
              maxLength={300}
              placeholder="Contoh: alokasi dana bulanan"
              disabled={isSaving || isConfirming}
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                clearFeedback();
              }}
            />
          </label>

          {error && (
            <p className="rounded-xl border border-rose-400/25 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-3 text-sm text-emerald-200" role="status">
              {success}
            </p>
          )}
          {syncWarning && (
            <p className="rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-3 text-sm text-amber-100" role="status">
              {syncWarning}
            </p>
          )}

          {isConfirming && protectionWarning && (
            <div className="rounded-2xl border border-amber-300/30 bg-amber-300/10 p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-amber-100">Konfirmasi transfer</p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-100/80">{protectionWarning}</p>
                  <p className="mt-2 text-sm font-semibold text-white">
                    {formatRupiah(amount)} · {BUCKETS.find((bucket) => bucket.value === sourceBucket)?.label}
                    {' → '}
                    {BUCKETS.find((bucket) => bucket.value === destinationBucket)?.label}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            {isConfirming && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsConfirming(false)}
                className="flex-1 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-zinc-200 transition hover:bg-white/5 disabled:opacity-50"
              >
                Kembali
              </button>
            )}
            <button
              type={isConfirming ? 'button' : 'submit'}
              disabled={isSaving}
              onClick={isConfirming ? () => void commitTransfer() : undefined}
              className="flex-1 rounded-xl bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-500 px-4 py-3 text-sm font-bold text-[#17130A] shadow-[0_0_20px_rgba(251,191,36,0.12)] transition hover:brightness-105 disabled:cursor-wait disabled:opacity-60"
            >
              {isSaving ? 'Menyimpan...' : isConfirming ? 'Konfirmasi & Transfer' : 'Transfer Kantong'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
