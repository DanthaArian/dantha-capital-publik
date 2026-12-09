import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, MessageCircle, TrendingDown, TrendingUp } from 'lucide-react';
import type { Transaction } from '../types';
import { getCategoryById } from '../utils/categories';
import { formatCompactRupiah, formatRupiah, getTodayDateString } from '../utils/formatters';
import type { AdvisorPersona } from '../utils/aiAssistant';

interface MonthlyExpenseChartProps {
  transactions: Transaction[];
  persona: AdvisorPersona;
  onEvaluate: (prompt: string) => void;
}

const CATEGORY_COLORS = [
  '#ec4899',
  '#f43f5e',
  '#fb923c',
  '#facc15',
  '#34d399',
  '#38bdf8',
  '#a3e635',
  '#f472b6',
];

function shiftMonth(month: string, amount: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(year, monthNumber - 1 + amount, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' })
    .format(new Date(year, monthNumber - 1, 1));
}

export function MonthlyExpenseChart({ transactions, persona, onEvaluate }: MonthlyExpenseChartProps) {
  const today = getTodayDateString();
  const currentMonth = today.slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const monthTransactions = useMemo(() => transactions.filter((transaction) => (
    transaction.type === 'expense'
    && transaction.category !== 'transfer'
    && transaction.date.slice(0, 7) === selectedMonth
  )), [transactions, selectedMonth]);
  const previousMonthTransactions = useMemo(() => transactions.filter((transaction) => (
    transaction.type === 'expense'
    && transaction.category !== 'transfer'
    && transaction.date.slice(0, 7) === shiftMonth(selectedMonth, -1)
  )), [transactions, selectedMonth]);

  const total = monthTransactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  const previousTotal = previousMonthTransactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  const percentChange = previousTotal > 0
    ? Math.round(Math.abs((total - previousTotal) / previousTotal) * 100)
    : null;
  const categoryBreakdown = useMemo(() => {
    const groups = new Map<string, Transaction[]>();
    for (const transaction of monthTransactions) {
      groups.set(transaction.category, [...(groups.get(transaction.category) || []), transaction]);
    }
    return [...groups.entries()]
      .map(([category, items], index) => ({
        category,
        items,
        amount: items.reduce((sum, item) => sum + item.amount, 0),
        color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
        info: getCategoryById(category),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthTransactions]);

  const dayCount = new Date(
    Number(selectedMonth.slice(0, 4)),
    Number(selectedMonth.slice(5, 7)),
    0,
  ).getDate();
  const visibleDayCount = selectedMonth === currentMonth ? Number(today.slice(8, 10)) : dayCount;
  const dailyTotals = Array.from({ length: visibleDayCount }, (_, index) => (
    monthTransactions
      .filter((transaction) => Number(transaction.date.slice(8, 10)) === index + 1)
      .reduce((sum, transaction) => sum + transaction.amount, 0)
  ));
  const maxDailyTotal = Math.max(...dailyTotals, 1);
  const selectedBreakdown = categoryBreakdown.find((item) => item.category === selectedCategory);
  const largestTransactions = selectedBreakdown
    ? [...selectedBreakdown.items].sort((a, b) => b.amount - a.amount).slice(0, 5)
    : [];
  const circumference = 2 * Math.PI * 42;
  const personaName = persona.charAt(0).toUpperCase() + persona.slice(1);

  const handleEvaluate = () => {
    const details = categoryBreakdown
      .map(({ info, amount, items }) => `- ${info.name}: ${formatRupiah(amount)} (${items.length} transaksi)`)
      .join('\n');
    onEvaluate(
      `Tolong evaluasi pengeluaran saya pada ${formatMonth(selectedMonth)} berdasarkan data berikut. `
      + `Total pengeluaran konsumsi ${formatRupiah(total)} dari ${monthTransactions.length} transaksi. `
      + `Bulan sebelumnya ${formatRupiah(previousTotal)}. Rincian kategori:\n${details || '- Belum ada transaksi pengeluaran.'}`,
    );
  };

  return (
    <section className="rounded-3xl border border-rose-500/15 bg-[#171719] p-4 text-white shadow-lg sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-rose-300">Pengeluaran</p>
          <h2 className="mt-1 text-lg font-bold">Evaluasi Bulanan</h2>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-rose-500/20 bg-black/20 p-1">
          <button
            type="button"
            onClick={() => { setSelectedMonth((month) => shiftMonth(month, -1)); setSelectedCategory(null); }}
            aria-label="Bulan sebelumnya"
            title="Bulan Sebelumnya"
            className="flex h-9 items-center justify-center gap-1 rounded-full px-2 text-rose-200 transition hover:bg-rose-500/15"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden text-[10px] sm:inline">Bulan Sebelumnya</span>
          </button>
          <span className="min-w-32 text-center text-sm font-semibold capitalize">{formatMonth(selectedMonth)}</span>
          <button
            type="button"
            onClick={() => { setSelectedMonth((month) => shiftMonth(month, 1)); setSelectedCategory(null); }}
            aria-label="Bulan berikutnya"
            title="Bulan Berikutnya"
            disabled={selectedMonth >= currentMonth}
            className="flex h-9 items-center justify-center gap-1 rounded-full px-2 text-rose-200 transition hover:bg-rose-500/15 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <span className="hidden text-[10px] sm:inline">Bulan Berikutnya</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="rounded-2xl border border-white/5 bg-black/20 p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs text-zinc-400">Total konsumsi</p>
              <p className="mt-1 text-2xl font-bold tracking-tight">{formatRupiah(total)}</p>
            </div>
            <p className={`inline-flex items-center gap-1 text-xs font-semibold ${total <= previousTotal ? 'text-emerald-300' : 'text-rose-300'}`}>
              {percentChange === null
                ? 'Belum ada data bulan lalu'
                : (
                  <>
                    {total <= previousTotal
                      ? <TrendingDown className="h-4 w-4" />
                      : <TrendingUp className="h-4 w-4" />}
                    {total <= previousTotal ? 'Turun' : 'Naik'} {percentChange}% dari bulan lalu
                  </>
                )}
            </p>
          </div>

          <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative h-40 w-40 shrink-0" aria-label="Diagram donat pengeluaran berdasarkan kategori">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img">
                <circle cx="50" cy="50" r="42" fill="none" stroke="#27272a" strokeWidth="12" />
                {categoryBreakdown.map((item, index) => {
                  const segmentLength = total > 0 ? (item.amount / total) * circumference : 0;
                  const previousAmount = categoryBreakdown
                    .slice(0, index)
                    .reduce((sum, previous) => sum + previous.amount, 0);
                  const offset = total > 0 ? (previousAmount / total) * circumference : 0;
                  return (
                    <circle
                      key={item.category}
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke={item.color}
                      strokeWidth={selectedCategory === item.category ? 15 : 12}
                      strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
                      strokeDashoffset={-offset}
                      className="cursor-pointer transition-all"
                      onClick={() => setSelectedCategory(item.category)}
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] text-zinc-400">Total</span>
                <span className="max-w-[7rem] truncate text-sm font-bold">{formatCompactRupiah(total)}</span>
              </div>
            </div>
            <div className="max-h-44 min-w-0 flex-1 space-y-1 overflow-y-auto">
              {categoryBreakdown.length === 0 && (
                <p className="py-4 text-center text-xs text-zinc-500">Belum ada pengeluaran konsumsi bulan ini.</p>
              )}
              {categoryBreakdown.map((item) => (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => setSelectedCategory((current) => current === item.category ? null : item.category)}
                  aria-pressed={selectedCategory === item.category}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/5 ${
                    selectedCategory === item.category ? 'bg-rose-500/10 ring-1 ring-rose-500/30' : ''
                  }`}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="min-w-0 flex-1 truncate text-xs text-zinc-300">{item.info.name}</span>
                  <span className="shrink-0 text-right">
                    <span className="block text-xs font-semibold">{formatRupiah(item.amount)}</span>
                    <span className="text-[10px] text-zinc-500">
                      {total > 0 && item.amount > 0 && Math.round((item.amount / total) * 100) === 0
                        ? '<1%'
                        : `${total > 0 ? Math.round((item.amount / total) * 100) : 0}%`} · {item.items.length} transaksi
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/5 bg-black/20 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Tren pengeluaran harian</p>
              <p className="text-xs text-zinc-500">Tanggal 1–{visibleDayCount}</p>
            </div>
            <span className="text-xs text-zinc-400">{monthTransactions.length} transaksi</span>
          </div>
          <div className="mt-5 flex h-32 items-end gap-1 border-b border-white/10">
            {dailyTotals.map((amount, index) => (
              <div key={index} className="group relative flex h-full min-w-0 flex-1 items-end">
                <div
                  title={`${index + 1}: ${formatRupiah(amount)}`}
                  className={`w-full rounded-t-sm transition-colors ${amount > 0 ? 'bg-gradient-to-t from-pink-600 to-rose-400 group-hover:from-pink-400 group-hover:to-rose-300' : 'bg-white/5'}`}
                  style={{ height: `${amount > 0 ? Math.max(5, (amount / maxDailyTotal) * 100) : 2}%` }}
                />
                {((index + 1) % 5 === 1 || index === 0 || index === dayCount - 1) && (
                  <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[9px] text-zinc-500">{index + 1}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {selectedBreakdown && (
        <div className="mt-5 rounded-2xl border border-rose-500/20 bg-rose-950/15 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">{selectedBreakdown.info.name}</h3>
              <p className="mt-0.5 text-xs text-zinc-400">Transaksi terbesar pada {formatMonth(selectedMonth)}</p>
            </div>
            <button
              type="button"
              onClick={handleEvaluate}
              className="inline-flex min-h-10 items-center gap-2 rounded-full bg-gradient-to-br from-pink-500 to-rose-600 px-4 text-xs font-bold text-white transition hover:brightness-110"
            >
              <MessageCircle className="h-4 w-4" />
              Minta {personaName} Evaluasi Bulan Ini
            </button>
          </div>
          <div className="mt-3 divide-y divide-white/5">
            {largestTransactions.map((transaction) => (
              <div key={transaction.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{transaction.title}</p>
                  <p className="text-[10px] text-zinc-500">{transaction.date}</p>
                </div>
                <span className="shrink-0 text-xs font-semibold">{formatRupiah(transaction.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
