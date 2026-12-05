import React from 'react';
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
import { Doughnut, Bar } from 'react-chartjs-2';
import { Transaction } from '../types';
import { getCategoryById } from '../utils/categories';
import { formatRupiah } from '../utils/formatters';
import { isInternalTransfer } from '../utils/transactions';
import { PieChart, BarChart3 } from 'lucide-react';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

interface ChartsSectionProps {
  transactions: Transaction[];
}

export const ChartsSection: React.FC<ChartsSectionProps> = ({ transactions }) => {
  const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const financialTransactions = transactions.filter((transaction) => !isInternalTransfer(transaction));

  // 1. Group expenses by category
  const expenseByCategory: Record<string, { name: string; amount: number; color: string }> = {};

  financialTransactions
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      const cat = getCategoryById(t.category);
      if (!expenseByCategory[cat.id]) {
        expenseByCategory[cat.id] = {
          name: cat.name,
          amount: 0,
          color: cat.color,
        };
      }
      expenseByCategory[cat.id].amount += t.amount;
    });

  const categoryEntries = Object.values(expenseByCategory).sort((a, b) => b.amount - a.amount);

  const doughnutData = {
    labels: categoryEntries.map((c) => c.name),
    datasets: [
      {
        data: categoryEntries.map((c) => c.amount),
        backgroundColor: categoryEntries.map((c) => c.color),
        borderWidth: 2,
        borderColor: isDark ? '#1C1C1E' : '#ffffff',
      },
    ],
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          boxWidth: 12,
          font: { size: 11 },
          padding: 12,
          color: isDark ? '#A1A1AA' : '#64748b',
        },
      },
      tooltip: {
        callbacks: {
          label: (context: any) => {
            const label = context.label || '';
            const value = context.parsed || 0;
            return ` ${label}: ${formatRupiah(value)}`;
          },
        },
      },
    },
    cutout: '68%',
  };

  // 2. Bar chart: Income vs Expense summary
  const totalIncome = financialTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = financialTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const barData = {
    labels: ['Pemasukan', 'Pengeluaran'],
    datasets: [
      {
        label: 'Nominal',
        data: [totalIncome, totalExpense],
        backgroundColor: ['rgba(16, 185, 129, 0.85)', 'rgba(239, 68, 68, 0.85)'],
        borderRadius: 8,
        barThickness: 42,
      },
    ],
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context: any) => {
            return ` ${formatRupiah(context.parsed.y)}`;
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: (value: any) => {
            if (value >= 1000000) return `Rp ${(value / 1000000).toFixed(1)} jt`;
            if (value >= 1000) return `Rp ${(value / 1000).toFixed(0)} rb`;
            return value;
          },
          font: { size: 10 },
          color: isDark ? '#71717A' : '#94a3b8',
        },
        grid: {
          color: isDark ? '#27272A' : '#f1f5f9',
        },
      },
      x: {
        grid: { display: false },
        ticks: {
          color: isDark ? '#A1A1AA' : '#64748b',
        },
      },
    },
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
      {/* Category Breakdown Donut */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-200/80 dark:border-white/[0.08] shadow-xs flex flex-col transition-colors">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-orange-100 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center">
              <PieChart className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">Kategori Pengeluaran</h3>
              <p className="text-xs text-slate-400 dark:text-slate-500">Porsi alokasi dana belanja</p>
            </div>
          </div>
          <span className="text-xs font-semibold px-2 py-1 bg-slate-100 dark:bg-zinc-800 rounded-md text-slate-600 dark:text-slate-300">
            {categoryEntries.length} Kategori
          </span>
        </div>

        <div className="relative h-56 sm:h-64 w-full flex items-center justify-center">
          {categoryEntries.length > 0 ? (
            <Doughnut data={doughnutData} options={doughnutOptions} />
          ) : (
            <div className="text-center text-xs text-slate-400 dark:text-slate-500">
              Belum ada transaksi pengeluaran untuk ditampilkan
            </div>
          )}
        </div>
      </div>

      {/* Income vs Expense Bar */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-200/80 dark:border-white/[0.08] shadow-xs flex flex-col transition-colors">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-pink-100 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400 flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">Arus Kas Masuk vs Keluar</h3>
              <p className="text-xs text-slate-400 dark:text-slate-500">Perbandingan total keuangan</p>
            </div>
          </div>
        </div>

        <div className="relative h-56 sm:h-64 w-full flex items-center justify-center">
          <Bar data={barData} options={barOptions} />
        </div>
      </div>
    </div>
  );
};
