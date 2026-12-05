import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  Edit2,
  Trash2,
  Calendar as CalendarIcon,
  CreditCard,
  Banknote,
  Lock,
  QrCode,
  Eye,
  Sparkles,
  PieChart,
} from 'lucide-react';
import { ArcElement, Chart as ChartJS, Legend, Tooltip } from 'chart.js';
import { Pie } from 'react-chartjs-2';
import { Transaction } from '../types';
import {
  formatRupiah,
  formatCompactRupiah,
  formatIndonesianDate,
  formatMonthYear,
  getTodayDateString,
} from '../utils/formatters';
import { getCategoryById } from '../utils/categories';
import { isTransactionLocked } from '../utils/transactions';
import { CategoryIcon } from './CategoryIcon';

ChartJS.register(ArcElement, Tooltip, Legend);

interface FinancialCalendarProps {
  transactions: Transaction[];
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
  onViewReceipt: (tx: Transaction) => void;
  onAddForDate: (dateStr: string) => void;
}

export const FinancialCalendar: React.FC<FinancialCalendarProps> = ({
  transactions,
  onEdit,
  onDelete,
  onViewReceipt,
  onAddForDate,
}) => {
  const today = getTodayDateString();
  const [todayYear, todayMonth] = today.split('-').map(Number);

  const [currentYear, setCurrentYear] = useState<number>(todayYear);
  const [currentMonth, setCurrentMonth] = useState<number>(todayMonth); // 1-12
  const [selectedDate, setSelectedDate] = useState<string>(today);

  // Navigate months
  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    setCurrentYear(todayYear);
    setCurrentMonth(todayMonth);
    setSelectedDate(today);
  };

  // Group transactions by date string (YYYY-MM-DD)
  const transactionsByDate = useMemo(() => {
    const map: Record<string, { income: number; expense: number; list: Transaction[] }> = {};
    for (const tx of transactions) {
      if (!map[tx.date]) {
        map[tx.date] = { income: 0, expense: 0, list: [] };
      }
      if (tx.category !== 'transfer') {
        if (tx.type === 'income') {
          map[tx.date].income += tx.amount;
        } else {
          map[tx.date].expense += tx.amount;
        }
      }
      map[tx.date].list.push(tx);
    }
    return map;
  }, [transactions]);

  // Month totals
  const monthTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    const prefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
    for (const tx of transactions) {
      if (tx.date.startsWith(prefix)) {
        if (tx.category !== 'transfer') {
          if (tx.type === 'income') income += tx.amount;
          else expense += tx.amount;
        }
      }
    }
    return {
      income,
      expense,
      balance: income - expense,
    };
  }, [transactions, currentYear, currentMonth]);

  // Calendar matrix calculation
  // Days of week: Senin (0), Selasa (1), Rabu (2), Kamis (3), Jumat (4), Sabtu (5), Minggu (6)
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(currentYear, currentMonth - 1, 1);
    // Sunday is 0 in JS, let's map Monday to 0, Sunday to 6
    let startDayOfWeek = firstDayOfMonth.getDay() - 1;
    if (startDayOfWeek === -1) startDayOfWeek = 6;

    const daysInCurrentMonth = new Date(currentYear, currentMonth, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth - 1, 0).getDate();

    const days: {
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      income: number;
      expense: number;
      count: number;
    }[] = [];

    // Prev month padding
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
      const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
      const dateStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const data = transactionsByDate[dateStr] || { income: 0, expense: 0, list: [] };
      days.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dateStr === today,
        income: data.income,
        expense: data.expense,
        count: data.list.length,
      });
    }

    // Current month days
    for (let dayNum = 1; dayNum <= daysInCurrentMonth; dayNum++) {
      const dateStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const data = transactionsByDate[dateStr] || { income: 0, expense: 0, list: [] };
      days.push({
        dateStr,
        dayNumber: dayNum,
        isCurrentMonth: true,
        isToday: dateStr === today,
        income: data.income,
        expense: data.expense,
        count: data.list.length,
      });
    }

    // Next month padding to fill grid to multiple of 7
    const remainingDays = 7 - (days.length % 7);
    if (remainingDays < 7) {
      for (let dayNum = 1; dayNum <= remainingDays; dayNum++) {
        const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
        const nextYear = currentMonth === 12 ? currentYear + 1 : currentYear;
        const dateStr = `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
        const data = transactionsByDate[dateStr] || { income: 0, expense: 0, list: [] };
        days.push({
          dateStr,
          dayNumber: dayNum,
          isCurrentMonth: false,
          isToday: dateStr === today,
          income: data.income,
          expense: data.expense,
          count: data.list.length,
        });
      }
    }

    return days;
  }, [currentYear, currentMonth, today, transactionsByDate]);

  // Selected date data
  const selectedDateData = transactionsByDate[selectedDate] || { income: 0, expense: 0, list: [] };
  const selectedNet = selectedDateData.income - selectedDateData.expense;
  const selectedExpenseCategories = useMemo(() => {
    const grouped = new Map<string, { name: string; color: string; amount: number }>();

    selectedDateData.list
      .filter((tx) => tx.type === 'expense')
      .filter((tx) => tx.category !== 'transfer')
      .forEach((tx) => {
        const category = getCategoryById(tx.category);
        const existing = grouped.get(category.id);
        if (existing) {
          existing.amount += tx.amount;
        } else {
          grouped.set(category.id, {
            name: category.name,
            color: category.color,
            amount: tx.amount,
          });
        }
      });

    return [...grouped.values()].sort((a, b) => b.amount - a.amount);
  }, [selectedDateData.list]);
  const selectedExpenseChartData = {
    labels: selectedExpenseCategories.map((category) => category.name),
    datasets: [{
      data: selectedExpenseCategories.map((category) => category.amount),
      backgroundColor: selectedExpenseCategories.map((category) => category.color),
      borderWidth: 3,
      borderColor: typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
        ? '#1C1C1E'
        : '#ffffff',
    }],
  };
  const selectedExpenseChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context: { label?: string; parsed: number }) =>
            ` ${context.label ?? ''}: ${formatRupiah(context.parsed)}`,
        },
      },
    },
  };

  const paymentMethodLabels: Record<string, { label: string; icon: any }> = {
    cash: { label: 'Tunai', icon: Banknote },
    qris: { label: 'QRIS', icon: QrCode },
    bank_transfer: { label: 'Transfer', icon: CreditCard },
    debit_card: { label: 'Debit', icon: CreditCard },
    credit_card: { label: 'Kredit', icon: CreditCard },
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Apple-style Top Bar & Month Selector */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-4 sm:p-6 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.03)] transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-slate-100 dark:border-zinc-800">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#ec4899]/15 text-[#ec4899] flex items-center justify-center font-bold shrink-0">
              <CalendarIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {formatMonthYear(currentYear, currentMonth)}
                </h2>
                {currentYear === todayYear && currentMonth === todayMonth && (
                  <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#ec4899]/15 text-[#ec4899]">
                    Bulan Ini
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                Klik tanggal untuk melihat rincian kas masuk & keluar
              </p>
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center gap-1.5 self-end sm:self-center">
            <button
              onClick={handleGoToday}
              className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#2C2C2E] hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer active:scale-95"
            >
              Hari Ini
            </button>
            <div className="flex items-center bg-slate-100 dark:bg-[#2C2C2E] p-1 rounded-xl">
              <button
                onClick={handlePrevMonth}
                title="Bulan Sebelumnya"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-zinc-700 transition-all cursor-pointer active:scale-95"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleNextMonth}
                title="Bulan Berikutnya"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-zinc-700 transition-all cursor-pointer active:scale-95"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 3 Apple Pill Summary Metrics for Current Month */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-3.5 sm:pt-4">
          <div className="bg-[#F2F2F7] dark:bg-[#2C2C2E] rounded-2xl p-3 sm:p-3.5 flex items-center justify-between">
            <div>
              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Pemasukan Bulan Ini
              </span>
              <span className="text-sm sm:text-lg font-bold text-[#34C759] dark:text-[#30D158]">
                {formatRupiah(monthTotals.income)}
              </span>
            </div>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#34C759]/15 text-[#34C759] flex items-center justify-center">
              <ArrowDownLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>

          <div className="bg-[#F2F2F7] dark:bg-[#2C2C2E] rounded-2xl p-3 sm:p-3.5 flex items-center justify-between">
            <div>
              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Pengeluaran Bulan Ini
              </span>
              <span className="text-sm sm:text-lg font-bold text-[#FF3B30] dark:text-[#FF453A]">
                {formatRupiah(monthTotals.expense)}
              </span>
            </div>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#FF3B30]/15 text-[#FF3B30] flex items-center justify-center">
              <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>

          <div className="bg-[#F2F2F7] dark:bg-[#2C2C2E] rounded-2xl p-3 sm:p-3.5 flex items-center justify-between">
            <div>
              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Arus Bersih Bulan Ini
              </span>
              <span
                className={`text-sm sm:text-lg font-bold ${
                  monthTotals.balance >= 0
                    ? 'text-[#34C759] dark:text-[#30D158]'
                    : 'text-[#FF3B30] dark:text-[#FF453A]'
                }`}
              >
                {monthTotals.balance >= 0 ? '+' : ''}
                {formatRupiah(monthTotals.balance)}
              </span>
            </div>
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center ${
                monthTotals.balance >= 0 ? 'bg-[#34C759]/15 text-[#34C759]' : 'bg-[#FF3B30]/15 text-[#FF3B30]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Calendar Grid */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-2.5 sm:p-6 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.03)] overflow-hidden transition-colors">
        {/* Days of Week Header */}
        <div className="grid grid-cols-7 mb-1.5 sm:mb-2 text-center">
          {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((dayName, idx) => (
            <div
              key={dayName}
              className={`py-1.5 sm:py-2 text-[10px] sm:text-xs font-bold tracking-wider uppercase ${
                idx >= 5 ? 'text-[#FF3B30] dark:text-[#FF453A]' : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {dayName}
            </div>
          ))}
        </div>

        {/* Days Matrix */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {calendarDays.map((day, index) => {
            const isSelected = selectedDate === day.dateStr;
            const hasData = day.income > 0 || day.expense > 0;

            return (
              <div
                key={`${day.dateStr}-${index}`}
                onClick={() => setSelectedDate(day.dateStr)}
                className={`min-h-[64px] sm:min-h-[105px] p-1 sm:p-2.5 rounded-2xl flex flex-col justify-between transition-all cursor-pointer relative select-none ${
                  !day.isCurrentMonth
                    ? 'bg-slate-50/50 dark:bg-zinc-900/40 opacity-30 text-slate-400 dark:text-zinc-600'
                    : isSelected
                    ? 'bg-pink-50/70 dark:bg-pink-950/40 ring-2 ring-[#ec4899] shadow-xs'
                    : 'bg-white dark:bg-[#2C2C2E]/40 hover:bg-slate-50 dark:hover:bg-[#2C2C2E] border border-slate-100 dark:border-zinc-800'
                }`}
              >
                {/* Date Number Header */}
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center justify-center text-[11px] sm:text-sm font-semibold w-5 h-5 sm:w-6 sm:h-6 rounded-full ${
                      day.isToday
                        ? 'bg-[#ec4899] text-white shadow-xs'
                        : isSelected
                        ? 'text-[#ec4899] font-bold'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {day.dayNumber}
                  </span>

                  {day.count > 0 && (
                    <span className="hidden sm:inline-block text-[10px] font-medium text-slate-400 dark:text-slate-400 bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded-md">
                      {day.count} tx
                    </span>
                  )}
                </div>

                {/* Badges for Income & Expense on this Date */}
                <div className="mt-1 space-y-0.5 sm:space-y-1">
                  {day.income > 0 && (
                    <div
                      title={`Pemasukan: ${formatRupiah(day.income)}`}
                      className="px-0.5 sm:px-1.5 py-0.5 rounded-md bg-[#34C759]/15 dark:bg-[#34C759]/25 text-[#248A3D] dark:text-[#30D158] font-bold text-[8.5px] sm:text-[11px] leading-tight truncate"
                    >
                      <span className="truncate">+{formatCompactRupiah(day.income)}</span>
                    </div>
                  )}

                  {day.expense > 0 && (
                    <div
                      title={`Pengeluaran: ${formatRupiah(day.expense)}`}
                      className="px-0.5 sm:px-1.5 py-0.5 rounded-md bg-[#FF3B30]/15 dark:bg-[#FF3B30]/25 text-[#D70015] dark:text-[#FF453A] font-bold text-[8.5px] sm:text-[11px] leading-tight truncate"
                    >
                      <span className="truncate">-{formatCompactRupiah(day.expense)}</span>
                    </div>
                  )}

                  {!hasData && day.isCurrentMonth && (
                    <div className="h-3 sm:h-5" />
                  )}
                </div>

                {/* Mini indicator dot if today */}
                {isSelected && (
                  <div className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#ec4899]" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Details Panel */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-4 sm:p-6 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.03)] space-y-4 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 sm:pb-4 border-b border-slate-100 dark:border-zinc-800">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Aktivitas Keuangan: {formatIndonesianDate(selectedDate)}
              </h3>
              {selectedDate === today && (
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                  Hari Ini
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {selectedDateData.list.length === 0
                ? 'Tidak ada transaksi tercatat pada tanggal ini'
                : `${selectedDateData.list.length} transaksi tercatat`}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Net flow pill for selected day */}
            {selectedDateData.list.length > 0 && (
              <div
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  selectedNet >= 0
                    ? 'bg-[#34C759]/10 text-[#248A3D] dark:text-[#30D158] border-[#34C759]/20'
                    : 'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF453A] border-[#FF3B30]/20'
                }`}
              >
                Net: {selectedNet >= 0 ? '+' : ''}
                {formatRupiah(selectedNet)}
              </div>
            )}

            {/* Quick Add Button with Pre-filled Date */}
            <button
              onClick={() => onAddForDate(selectedDate)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah di Tanggal Ini</span>
            </button>
          </div>
        </div>

        {selectedExpenseCategories.length > 0 && (
          <section
            aria-labelledby="daily-expense-chart-title"
            className="rounded-2xl border border-slate-200/80 bg-[#F8F9FC] p-4 dark:border-white/[0.08] dark:bg-zinc-900/50"
          >
            <div className="mb-3 flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
                <PieChart className="h-4 w-4" />
              </div>
              <div>
                <h4 id="daily-expense-chart-title" className="text-sm font-bold text-slate-900 dark:text-white">
                  Rincian pengeluaran harian
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Total {formatRupiah(selectedExpenseCategories.reduce((total, category) => total + category.amount, 0))}
                </p>
              </div>
            </div>

            <div className="grid min-w-0 grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(150px,0.8fr)_minmax(0,1.2fr)] sm:gap-5">
              <div className="mx-auto h-48 w-full max-w-[220px] sm:h-44">
                <Pie data={selectedExpenseChartData} options={selectedExpenseChartOptions} />
              </div>
              <ul className="min-w-0 space-y-2">
                {selectedExpenseCategories.map((category) => (
                  <li key={category.name} className="flex min-w-0 items-center justify-between gap-3 text-xs">
                    <span className="flex min-w-0 items-center gap-2 text-slate-600 dark:text-slate-300">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: category.color }}
                      />
                      <span className="truncate">{category.name}</span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatRupiah(category.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* List of transactions on selected date */}
        {selectedDateData.list.length === 0 ? (
          <div className="py-8 text-center bg-[#F2F2F7]/50 dark:bg-zinc-900/40 rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-400 mb-2">
              <CalendarIcon className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Belum ada pemasukan atau pengeluaran di tanggal ini
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 mb-3">
              Klik tombol di bawah untuk mencatat transaksi pada {formatIndonesianDate(selectedDate)}
            </p>
            <button
              onClick={() => onAddForDate(selectedDate)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Catat Transaksi Sekarang</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {selectedDateData.list.map((tx) => {
              const cat = getCategoryById(tx.category);
              const isIncome = tx.type === 'income';
              const isTransfer = tx.category === 'transfer';
              const isLocked = isTransactionLocked(tx);
              const bucketLabel = tx.bucket_type === 'EMERGENCY'
                ? 'Darurat'
                : tx.bucket_type === 'INVESTMENT'
                  ? 'Saham/Kripto'
                  : 'Operasional';
              const method = paymentMethodLabels[tx.paymentMethod] || paymentMethodLabels.cash;
              const MethodIcon = method.icon;

              return (
                <div
                  key={tx.id}
                  className="py-3 sm:py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-zinc-800/50 px-2 rounded-xl transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                    >
                      <CategoryIcon name={cat.icon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {tx.title}
                        </span>
                        {tx.receiptImage && (
                          <button
                            onClick={() => onViewReceipt(tx)}
                            title="Lihat Foto Struk"
                            className="text-[#ec4899] dark:text-[#f43f5e] hover:text-[#0051A8] flex items-center gap-0.5 text-[10px] font-medium bg-[#ec4899]/10 px-1.5 py-0.5 rounded cursor-pointer"
                          >
                            <Receipt className="w-3 h-3" />
                            <span>Struk</span>
                          </button>
                        )}
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                          {bucketLabel}
                        </span>
                        {isLocked && !isTransfer && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                            <Lock className="w-3 h-3" />
                            Terkunci
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span>{cat.name}</span>
                        <span>•</span>
                        <span>{tx.time}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <MethodIcon className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                          <span>{method.label}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <span
                        className={`text-xs sm:text-sm font-bold tracking-tight block ${
                          isIncome ? 'text-[#34C759] dark:text-[#30D158]' : 'text-[#FF3B30] dark:text-[#FF453A]'
                        }`}
                      >
                        {isIncome ? '+' : '-'} {formatRupiah(tx.amount)}
                      </span>
                      {tx.notes && (
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 max-w-[140px] truncate block text-right">
                          {tx.notes}
                        </span>
                      )}
                    </div>

                    {/* Actions */}
                    {!isLocked && (
                      <div className="flex items-center gap-1 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => onEdit(tx)}
                          title="Edit Transaksi"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Hapus transaksi "${tx.title}"?`)) {
                              onDelete(tx.id);
                            }
                          }}
                          title="Hapus Transaksi"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#FF3B30] hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
