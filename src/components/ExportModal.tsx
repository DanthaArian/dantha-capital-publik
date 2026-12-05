import { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer, X } from 'lucide-react';
import type { Transaction } from '../types';
import { exportTransactionsToCSV, exportTransactionsToJSON, printFinancialReport } from '../utils/export';
import { formatMonthYear, formatRupiah, getTodayDateString } from '../utils/formatters';
import { isInternalTransfer } from '../utils/transactions';

type ExportRangeMode = 'all' | 'month' | 'date';
type ExportFormat = 'csv' | 'json';
type DateSelectionMode = 'single' | 'range';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
}

function getCurrentMonth(): string {
  return getTodayDateString().slice(0, 7);
}

function getFilename(
  mode: ExportRangeMode,
  month: string,
  dateMode: DateSelectionMode,
  from: string,
  to: string,
  format: ExportFormat,
): string {
  const period = mode === 'all'
    ? 'Semua-Data'
    : mode === 'month'
      ? month
      : dateMode === 'single'
        ? from
        : `${from}_sd_${to}`;
  return `Dantha-Capital_${period}.${format}`;
}

export function ExportModal({ isOpen, onClose, transactions }: ExportModalProps) {
  const [rangeMode, setRangeMode] = useState<ExportRangeMode>('all');
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth);
  const [dateSelectionMode, setDateSelectionMode] = useState<DateSelectionMode>('single');
  const [selectedDate, setSelectedDate] = useState(getTodayDateString);
  const [dateFrom, setDateFrom] = useState(getTodayDateString);
  const [dateTo, setDateTo] = useState(getTodayDateString);

  if (!isOpen) return null;

  const from = dateSelectionMode === 'single' ? selectedDate : dateFrom;
  const to = dateSelectionMode === 'single' ? selectedDate : dateTo;
  const hasValidDateRange = rangeMode !== 'date' || Boolean(from && to && from <= to);
  const exportedTransactions = transactions.filter((transaction) => {
    if (rangeMode === 'all') return true;
    if (rangeMode === 'month') return Boolean(selectedMonth) && transaction.date.slice(0, 7) === selectedMonth;
    return hasValidDateRange && transaction.date >= from && transaction.date <= to;
  });
  const totalIncome = exportedTransactions
    .filter((transaction) => !isInternalTransfer(transaction) && transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amount, 0);
  const totalExpense = exportedTransactions
    .filter((transaction) => !isInternalTransfer(transaction) && transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amount, 0);
  const periodLabel = rangeMode === 'all'
    ? 'Semua data'
    : rangeMode === 'month' && selectedMonth
      ? (() => {
        const [year, month] = selectedMonth.split('-').map(Number);
        return formatMonthYear(year, month);
      })()
      : dateSelectionMode === 'single'
        ? selectedDate || 'Pilih tanggal'
        : `${dateFrom || '—'} sampai ${dateTo || '—'}`;
  const canDownload = hasValidDateRange && exportedTransactions.length > 0;

  const handleDownload = () => {
    if (!canDownload) return;
    const filename = getFilename(rangeMode, selectedMonth, dateSelectionMode, from, to, format);
    if (format === 'csv') exportTransactionsToCSV(exportedTransactions, filename);
    else exportTransactionsToJSON(exportedTransactions, filename);
    onClose();
  };

  const handlePrint = () => {
    if (!canDownload) return;
    printFinancialReport(exportedTransactions, totalIncome, totalExpense, periodLabel);
    onClose();
  };

  const rangeOptions: Array<{ value: ExportRangeMode; label: string }> = [
    { value: 'all', label: 'Semua Data' },
    { value: 'month', label: 'Per Bulan' },
    { value: 'date', label: 'Tanggal' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-xl md:items-center md:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-zinc-950/95 text-white md:rounded-3xl"
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-white/25 md:hidden" />
        <header className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 id="export-title" className="text-base font-semibold">Ekspor Data</h2>
            <p className="mt-1 text-xs text-zinc-400">Unduh transaksi dari akun Dantha Capital kamu</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup ekspor data"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-white/10"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </header>

        <div className="space-y-5 overflow-y-auto p-5">
          <section aria-labelledby="export-range-label" className="space-y-2">
            <h3 id="export-range-label" className="text-sm font-medium text-zinc-200">Rentang data</h3>
            <div role="group" aria-label="Pilih rentang data" className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#1C1C1E] p-1">
              {rangeOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={rangeMode === option.value}
                  onClick={() => setRangeMode(option.value)}
                  className={`min-h-11 rounded-lg px-2 text-xs font-medium transition duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] sm:text-sm ${
                    rangeMode === option.value
                      ? 'bg-pink-500 text-white'
                      : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </section>

          {rangeMode === 'month' && (
            <label className="block space-y-2">
              <span className="text-sm font-medium text-zinc-300">Pilih bulan dan tahun</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-white/10 bg-[#2C2C2E] px-3 text-sm text-white outline-none focus:border-pink-500"
              />
            </label>
          )}

          {rangeMode === 'date' && (
            <section className="space-y-3">
              <div role="group" aria-label="Jenis rentang tanggal" className="inline-flex rounded-xl border border-white/10 bg-[#1C1C1E] p-1">
                {([
                  { value: 'single', label: 'Satu tanggal' },
                  { value: 'range', label: 'Rentang tanggal' },
                ] as const).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={dateSelectionMode === option.value}
                    onClick={() => setDateSelectionMode(option.value)}
                    className={`min-h-11 rounded-lg px-3 text-xs font-medium transition duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      dateSelectionMode === option.value
                        ? 'bg-pink-500 text-white'
                        : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              {dateSelectionMode === 'single' ? (
                <label className="block space-y-2">
                  <span className="text-sm font-medium text-zinc-300">Tanggal transaksi</span>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(event) => setSelectedDate(event.target.value)}
                    className="min-h-12 w-full rounded-xl border border-white/10 bg-[#2C2C2E] px-3 text-sm text-white outline-none focus:border-pink-500"
                  />
                </label>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-zinc-300">Dari tanggal</span>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(event) => setDateFrom(event.target.value)}
                      className="min-h-12 w-full rounded-xl border border-white/10 bg-[#2C2C2E] px-3 text-sm text-white outline-none focus:border-pink-500"
                    />
                  </label>
                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-zinc-300">Sampai tanggal</span>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(event) => setDateTo(event.target.value)}
                      className="min-h-12 w-full rounded-xl border border-white/10 bg-[#2C2C2E] px-3 text-sm text-white outline-none focus:border-pink-500"
                    />
                  </label>
                </div>
              )}
              {!hasValidDateRange && (
                <p role="alert" className="text-xs text-rose-300">
                  Pilih tanggal yang valid. Tanggal awal harus sama dengan atau sebelum tanggal akhir.
                </p>
              )}
            </section>
          )}

          <section aria-labelledby="export-format-label" className="space-y-2">
            <h3 id="export-format-label" className="text-sm font-medium text-zinc-200">Format file</h3>
            <div role="group" aria-label="Pilih format file" className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={format === 'csv'}
                onClick={() => setFormat('csv')}
                className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${
                  format === 'csv'
                    ? 'border-pink-500/60 bg-pink-500/10 text-pink-200'
                    : 'border-white/10 bg-[#1C1C1E] text-zinc-400 hover:bg-[#2C2C2E]'
                }`}
              >
                <FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} />
                CSV · Excel
              </button>
              <button
                type="button"
                aria-pressed={format === 'json'}
                onClick={() => setFormat('json')}
                className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${
                  format === 'json'
                    ? 'border-pink-500/60 bg-pink-500/10 text-pink-200'
                    : 'border-white/10 bg-[#1C1C1E] text-zinc-400 hover:bg-[#2C2C2E]'
                }`}
              >
                <FileText className="h-4 w-4" strokeWidth={1.75} />
                JSON · Backup
              </button>
            </div>
          </section>

          <section aria-label="Pratinjau data ekspor" className="space-y-2 rounded-2xl border border-white/10 bg-[#1C1C1E] p-4">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-zinc-400">Transaksi cocok · {periodLabel}</span>
              <span className="font-semibold tabular-nums text-white">{exportedTransactions.length}</span>
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-zinc-400">Total pemasukan</span>
              <span className="font-medium tabular-nums text-emerald-300">{formatRupiah(totalIncome)}</span>
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-zinc-400">Total pengeluaran</span>
              <span className="font-medium tabular-nums text-rose-300">{formatRupiah(totalExpense)}</span>
            </div>
            {hasValidDateRange && exportedTransactions.length === 0 && (
              <p role="status" className="border-t border-white/10 pt-2 text-xs text-zinc-400">
                Belum ada transaksi pada periode ini. Pilih rentang lain untuk mengunduh data.
              </p>
            )}
          </section>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!canDownload}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-pink-500 px-4 text-sm font-semibold text-white transition hover:bg-pink-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            Unduh {format.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={!canDownload}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-medium text-zinc-300 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Printer className="h-4 w-4" strokeWidth={1.75} />
            Cetak laporan / Simpan PDF
          </button>
        </div>
      </section>
    </div>
  );
}
