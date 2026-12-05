import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  ArrowUpDown,
  Calendar,
  Receipt,
  Edit2,
  Trash2,
  Plus,
  Camera,
  CheckCircle,
  Eye,
  FileQuestion,
  Lock,
} from 'lucide-react';
import { Transaction, TransactionType } from '../types';
import { formatRupiah, formatIndonesianDate } from '../utils/formatters';
import { getCategoryById, DEFAULT_CATEGORIES } from '../utils/categories';
import { CategoryIcon } from './CategoryIcon';
import { isTransactionLocked } from '../utils/transactions';

interface TransactionListProps {
  transactions: Transaction[];
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
  onViewReceipt: (tx: Transaction) => void;
  onOpenScanner: () => void;
  onOpenAdd: () => void;
}

export const TransactionList: React.FC<TransactionListProps> = ({
  transactions,
  onEdit,
  onDelete,
  onViewReceipt,
  onOpenScanner,
  onOpenAdd,
}) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [timeFilter, setTimeFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      // 1. Search term match
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const cat = getCategoryById(t.category);
        const matchTitle = t.title.toLowerCase().includes(query);
        const matchNotes = (t.notes || '').toLowerCase().includes(query);
        const matchCat = cat.name.toLowerCase().includes(query);
        const matchAmount = t.amount.toString().includes(query);
        if (!matchTitle && !matchNotes && !matchCat && !matchAmount) {
          return false;
        }
      }

      // 2. Type filter
      if (typeFilter !== 'all' && t.type !== typeFilter) {
        return false;
      }

      // 3. Category filter
      if (categoryFilter !== 'all' && t.category !== categoryFilter) {
        return false;
      }

      // 4. Time filter
      if (timeFilter !== 'all') {
        const txDate = new Date(t.date);
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
          now.getDate()
        ).padStart(2, '0')}`;

        if (timeFilter === 'today') {
          if (t.date !== todayStr) return false;
        } else if (timeFilter === 'week') {
          const diffDays = (now.getTime() - txDate.getTime()) / (1000 * 3600 * 24);
          if (diffDays > 7 || diffDays < 0) return false;
        } else if (timeFilter === 'month') {
          if (
            txDate.getMonth() !== now.getMonth() ||
            txDate.getFullYear() !== now.getFullYear()
          ) {
            return false;
          }
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'date_desc') {
        return new Date(b.date + ' ' + (b.time || '00:00')).getTime() - new Date(a.date + ' ' + (a.time || '00:00')).getTime();
      }
      if (sortBy === 'date_asc') {
        return new Date(a.date + ' ' + (a.time || '00:00')).getTime() - new Date(b.date + ' ' + (b.time || '00:00')).getTime();
      }
      if (sortBy === 'amount_desc') {
        return b.amount - a.amount;
      }
      if (sortBy === 'amount_asc') {
        return a.amount - b.amount;
      }
      return 0;
    });
  }, [transactions, searchTerm, typeFilter, categoryFilter, timeFilter, sortBy]);

  return (
    <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl border border-black/[0.06] dark:border-white/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.03)] overflow-hidden transition-colors">
      {/* Search & Filter Header */}
      <div className="p-3.5 sm:p-5 border-b border-slate-100 dark:border-zinc-800 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Riwayat Transaksi</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Menampilkan {filteredTransactions.length} dari {transactions.length} total transaksi
            </p>
          </div>

          {/* Search Box - Apple Style */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari toko, barang, nominal..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#F2F2F7] dark:bg-[#2C2C2E] focus:bg-white dark:focus:bg-[#3A3A3C] text-slate-900 dark:text-white border border-transparent focus:border-[#ec4899] rounded-xl focus:outline-hidden transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          {/* Apple Segmented Control for Type */}
          <div className="flex rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] p-1">
            <button
              onClick={() => setTypeFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                typeFilter === 'all'
                  ? 'bg-white dark:bg-[#3A3A3C] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Semua
            </button>
            <button
              onClick={() => setTypeFilter('expense')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                typeFilter === 'expense'
                  ? 'bg-white dark:bg-[#3A3A3C] text-[#FF3B30] dark:text-[#FF453A] shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Pengeluaran
            </button>
            <button
              onClick={() => setTypeFilter('income')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                typeFilter === 'income'
                  ? 'bg-white dark:bg-[#3A3A3C] text-[#34C759] dark:text-[#30D158] shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Pemasukan
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto">
            {/* Time Filter */}
            <select
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value as any)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-[#ec4899]"
            >
              <option value="all">Semua Waktu</option>
              <option value="today">Hari Ini</option>
              <option value="week">7 Hari Terakhir</option>
              <option value="month">Bulan Ini</option>
            </select>

            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-[#ec4899] max-w-[140px]"
            >
              <option value="all">Semua Kategori</option>
              {DEFAULT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Sort Filter */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-[#ec4899]"
            >
              <option value="date_desc">Terbaru</option>
              <option value="date_asc">Terlama</option>
              <option value="amount_desc">Nominal Tertinggi</option>
              <option value="amount_asc">Nominal Terendah</option>
            </select>
          </div>
        </div>
      </div>

      {/* Transaction List Items */}
      {filteredTransactions.length > 0 ? (
        <div className="divide-y divide-slate-100 dark:divide-zinc-800">
          {filteredTransactions.map((tx) => {
            const cat = getCategoryById(tx.category);
            const isIncome = tx.type === 'income';
            const isTransfer = tx.category === 'transfer';
            const isLocked = isTransactionLocked(tx);
            const bucketLabel = tx.bucket_type === 'EMERGENCY'
              ? 'Darurat'
              : tx.bucket_type === 'INVESTMENT'
                ? 'Saham/Kripto'
                : 'Operasional';

            return (
              <div
                key={tx.id}
                className="p-3.5 sm:px-6 sm:py-4 hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors flex items-center justify-between gap-3 group"
              >
                {/* Left: Icon & Info */}
                <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                  <div
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 shadow-2xs"
                    style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                  >
                    <CategoryIcon name={cat.icon} className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">{tx.title}</h4>
                      {/* Receipt badge indicator */}
                      {tx.receiptImage && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(tx)}
                          title="Lihat Foto Struk"
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 text-[10px] font-semibold cursor-pointer shrink-0 transition-colors"
                        >
                          <Receipt className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Struk</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                      <span>{cat.name}</span>
                      <span>•</span>
                      <span>{formatIndonesianDate(tx.date)}</span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                        {bucketLabel}
                      </span>
                      {isLocked && !isTransfer && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                          <Lock className="w-3 h-3" />
                          Terkunci
                        </span>
                      )}
                      {tx.time && <span className="hidden sm:inline">{tx.time}</span>}
                      <span className="hidden sm:inline">•</span>
                      <span className="hidden sm:inline capitalize px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-slate-300 text-[10px] font-medium uppercase">
                        {tx.paymentMethod}
                      </span>
                    </div>

                    {tx.notes && (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5 italic max-w-[200px] sm:max-w-sm">
                        {tx.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Amount & Actions */}
                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <div className="text-right">
                    <div
                      className={`text-sm sm:text-base font-extrabold tracking-tight ${
                        isIncome ? 'text-emerald-600 dark:text-[#30D158]' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {isIncome ? '+ ' : '- '}
                      {formatRupiah(tx.amount)}
                    </div>
                  </div>

                  {/* Actions (visible on hover / touch) */}
                  <div className="flex items-center gap-0.5 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                    {tx.receiptImage && (
                      <button
                        onClick={() => onViewReceipt(tx)}
                        title="Buka Foto Struk"
                        className="hidden sm:block p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    )}
                    {!isLocked && (
                      <>
                        <button
                          onClick={() => onEdit(tx)}
                          title="Ubah Transaksi"
                          className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Hapus transaksi "${tx.title}"?`)) {
                              onDelete(tx.id);
                            }
                          }}
                          title="Hapus Transaksi"
                          className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-[#FF453A] hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Empty State */
        <div className="p-8 sm:p-12 text-center">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-slate-100 dark:bg-zinc-800 text-slate-400 dark:text-slate-500 flex items-center justify-center">
            <FileQuestion className="w-7 h-7" />
          </div>
          <h4 className="text-sm font-bold text-slate-800 dark:text-white mb-1">Tidak Ada Transaksi yang Ditemukan</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4">
            {searchTerm || typeFilter !== 'all' || categoryFilter !== 'all'
              ? 'Coba ubah kata kunci pencarian atau bersihkan filter di atas.'
              : 'Mulai dengan memindai struk belanja atau menambah transaksi pengeluaran dan pemasukan.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={onOpenScanner}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ec4899] hover:bg-[#db2777] text-white font-medium text-xs shadow-xs transition-all cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Foto Struk</span>
            </button>
            <button
              onClick={onOpenAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 font-medium text-xs shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Transaksi</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
