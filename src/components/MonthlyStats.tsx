import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  Calendar,
  CreditCard,
  Flame,
  PieChart as PieChartIcon,
  BarChart3,
  Sparkles,
} from 'lucide-react';
import { Doughnut, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
} from 'chart.js';
import { Transaction } from '../types';
import {
  formatRupiah,
  formatCompactRupiah,
  formatMonthYear,
  getTodayDateString,
  getDaysInMonth,
  formatIndonesianDate,
} from '../utils/formatters';
import { getCategoryById } from '../utils/categories';
import { CategoryIcon } from './CategoryIcon';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

interface MonthlyStatsProps {
  transactions: Transaction[];
}

export const MonthlyStats: React.FC<MonthlyStatsProps> = ({ transactions }) => {
  const today = getTodayDateString();
  const [todayYear, todayMonth] = today.split('-').map(Number);

  const [currentYear, setCurrentYear] = useState<number>(todayYear);
  const [currentMonth, setCurrentMonth] = useState<number>(todayMonth); // 1-12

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
  };

  // Current Month Data
  const currentPrefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
  
  // Previous Month Data for MoM comparison
  const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
  const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
  const prevPrefix = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;

  const currentMonthTx = useMemo(() => {
    return transactions.filter((t) => t.category !== 'transfer' && t.date.startsWith(currentPrefix));
  }, [transactions, currentPrefix]);

  const prevMonthTx = useMemo(() => {
    return transactions.filter((t) => t.category !== 'transfer' && t.date.startsWith(prevPrefix));
  }, [transactions, prevPrefix]);

  // Current month totals
  const totalIncome = currentMonthTx
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);

  const totalExpense = currentMonthTx
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0);

  const netBalance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0;

  // Previous month totals
  const prevIncome = prevMonthTx
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);

  const prevExpense = prevMonthTx
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0);

  // Month-over-month % change
  const incomeChange = prevIncome > 0 ? Math.round(((totalIncome - prevIncome) / prevIncome) * 100) : null;
  const expenseChange = prevExpense > 0 ? Math.round(((totalExpense - prevExpense) / prevExpense) * 100) : null;

  // Days and daily average
  const daysInMonth = getDaysInMonth(currentYear, currentMonth);
  const avgDailyExpense = Math.round(totalExpense / daysInMonth);

  // Peak expense day
  const peakExpenseDay = useMemo(() => {
    const dailyMap: Record<string, number> = {};
    for (const t of currentMonthTx) {
      if (t.type === 'expense') {
        dailyMap[t.date] = (dailyMap[t.date] || 0) + t.amount;
      }
    }
    let maxDate = '';
    let maxAmount = 0;
    for (const [date, amt] of Object.entries(dailyMap)) {
      if (amt > maxAmount) {
        maxAmount = amt;
        maxDate = date;
      }
    }
    return { date: maxDate, amount: maxAmount };
  }, [currentMonthTx]);

  // Category breakdown for current month
  const categoryStats = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of currentMonthTx) {
      if (t.type === 'expense') {
        map[t.category] = (map[t.category] || 0) + t.amount;
      }
    }
    const list = Object.entries(map).map(([catId, amount]) => ({
      category: getCategoryById(catId),
      amount,
      percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
    }));
    return list.sort((a, b) => b.amount - a.amount);
  }, [currentMonthTx, totalExpense]);

  // Payment methods breakdown
  const paymentStats = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of currentMonthTx) {
      map[t.paymentMethod] = (map[t.paymentMethod] || 0) + t.amount;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [currentMonthTx]);

  // Daily cash flow data for Bar chart
  const dailyChartData = useMemo(() => {
    const labels: string[] = [];
    const incomeData: number[] = [];
    const expenseData: number[] = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      labels.push(`${day}`);

      const dayTx = currentMonthTx.filter((t) => t.date === dateStr);
      const inc = dayTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const exp = dayTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

      incomeData.push(inc);
      expenseData.push(exp);
    }

    return {
      labels,
      datasets: [
        {
          label: 'Pemasukan',
          data: incomeData,
          backgroundColor: '#34C759',
          borderRadius: 4,
        },
        {
          label: 'Pengeluaran',
          data: expenseData,
          backgroundColor: '#FF3B30',
          borderRadius: 4,
        },
      ],
    };
  }, [currentYear, currentMonth, daysInMonth, currentMonthTx]);

  // Doughnut chart data
  const doughnutData = useMemo(() => {
    const topCategories = categoryStats.slice(0, 6);
    const palette = ['#ec4899', '#34C759', '#FF9500', '#FF3B30', '#D6AE52', '#71717A', '#8E8E93'];

    return {
      labels: topCategories.map((c) => c.category.name),
      datasets: [
        {
          data: topCategories.map((c) => c.amount),
          backgroundColor: palette.slice(0, topCategories.length),
          borderWidth: 0,
        },
      ],
    };
  }, [categoryStats]);

  const paymentLabels: Record<string, string> = {
    cash: 'Tunai',
    qris: 'QRIS',
    bank_transfer: 'Transfer Bank',
    debit_card: 'Kartu Debit',
    credit_card: 'Kartu Kredit',
  };

  return (
    <div className="space-y-6">
      {/* Month Navigator Header */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#ec4899]/10 text-[#ec4899] flex items-center justify-center font-bold">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Statistik {formatMonthYear(currentYear, currentMonth)}
              </h2>
              {currentYear === todayYear && currentMonth === todayMonth && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#ec4899]/10 text-[#ec4899]">
                  Bulan Ini
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Analisis performa keuangan, perbandingan MoM, dan alokasi pengeluaran
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-center">
          <button
            onClick={handleGoToday}
            className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer active:scale-95"
          >
            Bulan Ini
          </button>
          <div className="flex items-center bg-slate-100 p-1 rounded-xl">
            <button
              onClick={handlePrevMonth}
              title="Bulan Sebelumnya"
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition-all cursor-pointer active:scale-95"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={handleNextMonth}
              title="Bulan Berikutnya"
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition-all cursor-pointer active:scale-95"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 4 Apple Style KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Income Card */}
        <div className="bg-white rounded-3xl p-5 border border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Pemasukan
              </span>
              <div className="w-7 h-7 rounded-xl bg-[#34C759]/15 text-[#34C759] flex items-center justify-center">
                <ArrowDownLeft className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {formatRupiah(totalIncome)}
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {currentMonthTx.filter((t) => t.type === 'income').length} transaksi
            </span>
            {incomeChange !== null && (
              <span
                className={`font-semibold flex items-center gap-0.5 ${
                  incomeChange >= 0 ? 'text-[#34C759]' : 'text-[#FF3B30]'
                }`}
              >
                {incomeChange >= 0 ? '+' : ''}
                {incomeChange}% MoM
              </span>
            )}
          </div>
        </div>

        {/* Expense Card */}
        <div className="bg-white rounded-3xl p-5 border border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Pengeluaran
              </span>
              <div className="w-7 h-7 rounded-xl bg-[#FF3B30]/15 text-[#FF3B30] flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {formatRupiah(totalExpense)}
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {currentMonthTx.filter((t) => t.type === 'expense').length} transaksi
            </span>
            {expenseChange !== null && (
              <span
                className={`font-semibold flex items-center gap-0.5 ${
                  expenseChange <= 0 ? 'text-[#34C759]' : 'text-[#FF3B30]'
                }`}
              >
                {expenseChange >= 0 ? '+' : ''}
                {expenseChange}% MoM
              </span>
            )}
          </div>
        </div>

        {/* Net Savings Card */}
        <div className="bg-white rounded-3xl p-5 border border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Sisa Saldo Kas
              </span>
              <div
                className={`w-7 h-7 rounded-xl flex items-center justify-center ${
                  netBalance >= 0 ? 'bg-[#34C759]/15 text-[#34C759]' : 'bg-[#FF3B30]/15 text-[#FF3B30]'
                }`}
              >
                <PiggyBank className="w-4 h-4" />
              </div>
            </div>
            <div
              className={`text-xl sm:text-2xl font-bold tracking-tight ${
                netBalance >= 0 ? 'text-[#34C759]' : 'text-[#FF3B30]'
              }`}
            >
              {netBalance >= 0 ? '+' : ''}
              {formatRupiah(netBalance)}
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Tingkat Tabungan</span>
            <span className={`font-semibold ${savingsRate >= 0 ? 'text-[#34C759]' : 'text-[#FF3B30]'}`}>
              {savingsRate}%
            </span>
          </div>
        </div>

        {/* Daily Burn Rate Card */}
        <div className="bg-white rounded-3xl p-5 border border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Rata-rata / Hari
              </span>
              <div className="w-7 h-7 rounded-xl bg-[#FF9500]/15 text-[#FF9500] flex items-center justify-center">
                <Flame className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {formatRupiah(avgDailyExpense)}
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Paling Boros</span>
            <span className="font-medium text-slate-700 truncate max-w-[120px]">
              {peakExpenseDay.amount > 0 ? formatCompactRupiah(peakExpenseDay.amount) : '-'}
            </span>
          </div>
        </div>
      </div>

      {/* Daily Cash Flow Bar Chart */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.03)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              Arus Kas Harian (Tanggal 1 – {daysInMonth})
            </h3>
            <p className="text-xs text-slate-500">Perbandingan pemasukan vs pengeluaran setiap hari di bulan ini</p>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-[#34C759]" />
              <span className="text-slate-600">Pemasukan</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-[#FF3B30]" />
              <span className="text-slate-600">Pengeluaran</span>
            </div>
          </div>
        </div>

        <div className="h-64 sm:h-72 w-full pt-2">
          <Bar
            data={dailyChartData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { display: false },
                tooltip: {
                  callbacks: {
                    label: (context) => `${context.dataset.label}: ${formatRupiah(context.raw as number)}`,
                  },
                },
              },
              scales: {
                x: {
                  grid: { display: false },
                  ticks: { font: { size: 10 } },
                },
                y: {
                  grid: { color: '#F2F2F7' },
                  ticks: {
                    font: { size: 10 },
                    callback: (value) => formatCompactRupiah(value as number),
                  },
                },
              },
            }}
          />
        </div>
      </div>

      {/* Two Column Layout: Category Breakdown & Payment Methods */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Breakdown */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.03)] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Pengeluaran per Kategori</h3>
              <p className="text-xs text-slate-500">Alokasi anggaran belanja bulan ini</p>
            </div>
            <PieChartIcon className="w-5 h-5 text-slate-400" />
          </div>

          {categoryStats.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              Belum ada pengeluaran di bulan ini
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-44 flex items-center justify-center">
                <Doughnut
                  data={doughnutData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '72%',
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        callbacks: {
                          label: (context) => ` ${context.label}: ${formatRupiah(context.raw as number)}`,
                        },
                      },
                    },
                  }}
                />
              </div>

              {/* Category Ranking List with Progress Bar */}
              <div className="space-y-3 pt-2">
                {categoryStats.slice(0, 5).map((item) => (
                  <div key={item.category.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${item.category.color}18`, color: item.category.color }}
                        >
                          <CategoryIcon name={item.category.icon} className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-semibold text-slate-800">{item.category.name}</span>
                      </div>
                      <div className="flex items-center gap-2 font-medium">
                        <span className="text-slate-900 font-bold">{formatRupiah(item.amount)}</span>
                        <span className="text-slate-400 text-[11px] w-8 text-right">{item.percentage}%</span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-[#F2F2F7] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${item.percentage}%`,
                          backgroundColor: item.category.color.startsWith('#') ? item.category.color : '#ec4899',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Payment Methods & Financial Health Summary */}
        <div className="space-y-6">
          {/* Payment Method Breakdown */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.03)] space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Metode Pembayaran Bulan Ini</h3>
              <p className="text-xs text-slate-500">Distribusi cara bayar yang paling sering dipakai</p>
            </div>

            {paymentStats.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">Belum ada transaksi</div>
            ) : (
              <div className="space-y-2.5">
                {paymentStats.map(([methodKey, amt]) => {
                  const label = paymentLabels[methodKey] || methodKey;
                  const totalVolume = totalIncome + totalExpense;
                  const pct = totalVolume > 0 ? Math.round((amt / totalVolume) * 100) : 0;

                  return (
                    <div
                      key={methodKey}
                      className="p-3 rounded-2xl bg-[#F2F2F7] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-white text-slate-700 flex items-center justify-center shadow-xs">
                          <CreditCard className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-xs font-bold text-slate-900 block">{label}</span>
                          <span className="text-[10px] text-slate-500">{pct}% dari total perputaran</span>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-900">{formatRupiah(amt)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Apple Style Financial Insight Card */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-3xl p-5 sm:p-6 shadow-md space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Sparkles className="w-4 h-4" />
              <span>Insight Keuangan Anda</span>
            </div>
            <h4 className="text-base font-bold">
              {netBalance >= 0 ? 'Kondisi Kas Bulanan Surplus! 🎉' : 'Pengeluaran Melebihi Pemasukan ⚠️'}
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              {netBalance >= 0
                ? `Bulan ini Anda berhasil menyisihkan ${formatRupiah(
                    netBalance
                  )} (${savingsRate}% dari pemasukan). Pertahankan pola pengeluaran ini!`
                : `Bulan ini Anda mengalami defisit sebesar ${formatRupiah(
                    Math.abs(netBalance)
                  )}. Coba tinjau kategori pengeluaran terbesar untuk memangkas pengeluaran yang kurang penting.`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
