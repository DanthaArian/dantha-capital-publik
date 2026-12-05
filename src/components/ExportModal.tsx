import React, { useState } from 'react';
import { X, FileSpreadsheet, Printer, Download } from 'lucide-react';
import { Transaction } from '../types';
import { exportTransactionsToCSV, printFinancialReport } from '../utils/export';
import { formatMonthYear, formatRupiah } from '../utils/formatters';
import { isInternalTransfer } from '../utils/transactions';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  transactions,
}) => {
  const [exportScope, setExportScope] = useState<'month' | 'all'>('month');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  if (!isOpen) return null;

  const exportedTransactions = exportScope === 'all'
    ? transactions
    : transactions.filter((transaction) => transaction.date.slice(0, 7) === selectedMonth);
  const totalIncome = exportedTransactions
    .filter((transaction) => !isInternalTransfer(transaction) && transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amount, 0);
  const totalExpense = exportedTransactions
    .filter((transaction) => !isInternalTransfer(transaction) && transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amount, 0);
  const [year, month] = selectedMonth.split('-').map(Number);
  const periodLabel = exportScope === 'all' ? 'Seluruh Data' : formatMonthYear(year, month);

  const handleExportCSV = () => {
    exportTransactionsToCSV(exportedTransactions, exportScope === 'all' ? 'Seluruh_Data' : selectedMonth);
    onClose();
  };

  const handlePrint = () => {
    printFinancialReport(exportedTransactions, totalIncome, totalExpense, periodLabel);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50 dark:bg-black/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full sm:max-w-md bg-white dark:bg-[#1C1C1E] sm:rounded-2xl rounded-t-3xl shadow-2xl border-t sm:border border-slate-200 dark:border-zinc-700 overflow-hidden flex flex-col sm:my-auto transition-colors">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 dark:border-zinc-700 bg-slate-50/50 dark:bg-[#2C2C2E]/50">
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-9 h-1 rounded-full bg-slate-300 dark:bg-zinc-600 sm:hidden" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Ekspor Laporan Keuangan</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Unduh data pembukuan & struk transaksi Anda</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Periode laporan</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setExportScope('month')}
                aria-pressed={exportScope === 'month'}
                className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${exportScope === 'month'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-400 dark:bg-emerald-500/10 dark:text-emerald-300'
                  : 'border-slate-200 text-slate-600 dark:border-zinc-700 dark:text-slate-300'
                  }`}
              >
                Per bulan
              </button>
              <button
                type="button"
                onClick={() => setExportScope('all')}
                aria-pressed={exportScope === 'all'}
                className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${exportScope === 'all'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-400 dark:bg-emerald-500/10 dark:text-emerald-300'
                  : 'border-slate-200 text-slate-600 dark:border-zinc-700 dark:text-slate-300'
                  }`}
              >
                Seluruh data
              </button>
            </div>
          </div>

          {exportScope === 'month' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Bulan laporan</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(event) => {
                  if (event.target.value) setSelectedMonth(event.target.value);
                }}
                aria-label="Pilih bulan laporan"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 dark:border-zinc-700 dark:bg-[#2C2C2E] dark:text-white"
              />
            </label>
          )}

          {/* Quick Summary Pill */}
          <div className="p-3 bg-slate-50 dark:bg-[#2C2C2E] rounded-xl border border-slate-200 dark:border-zinc-700 text-xs space-y-1.5">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Total Transaksi {periodLabel}:</span>
              <span className="font-bold text-slate-900 dark:text-white">{exportedTransactions.length} baris data</span>
            </div>
            <div className="flex justify-between text-emerald-600 dark:text-[#30D158]">
              <span>Total Pemasukan:</span>
              <span className="font-bold">{formatRupiah(totalIncome)}</span>
            </div>
            <div className="flex justify-between text-rose-600 dark:text-[#FF453A]">
              <span>Total Pengeluaran:</span>
              <span className="font-bold">{formatRupiah(totalExpense)}</span>
            </div>
          </div>

          {/* Export CSV Option */}
          <div
            onClick={handleExportCSV}
            className="p-4 border border-slate-200 dark:border-zinc-700 hover:border-emerald-500 dark:hover:border-emerald-400 rounded-xl cursor-pointer hover:bg-emerald-50/20 dark:hover:bg-emerald-500/5 transition-all flex items-center gap-3.5 group active:scale-[0.98]"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">Unduh File CSV / Excel</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Buka di Microsoft Excel, Google Sheets, atau aplikasi spreadsheet lainnya.
              </p>
            </div>
            <Download className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
          </div>

          {/* Print / PDF Option */}
          <div
            onClick={handlePrint}
            className="p-4 border border-slate-200 dark:border-zinc-700 hover:border-pink-500 dark:hover:border-pink-400 rounded-xl cursor-pointer hover:bg-pink-50/20 dark:hover:bg-pink-500/5 transition-all flex items-center gap-3.5 group active:scale-[0.98]"
          >
            <div className="w-10 h-10 rounded-xl bg-pink-100 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Printer className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">Cetak Laporan / Simpan PDF</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Format rapi siap cetak atau simpan sebagai dokumen PDF resmi.
              </p>
            </div>
            <Printer className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors" />
          </div>
        </div>
      </div>
    </div>
  );
};
