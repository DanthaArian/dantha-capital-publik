import { useState } from 'react';
import { CalendarCheck, MessageCircle, TrendingUp } from 'lucide-react';
import type { Task, Transaction } from '../types';
import { askFinancialAdvisor, sanitizeAdvisorResponse } from '../utils/aiAssistant';
import type { AdvisorPersona } from '../utils/aiAssistant';
import { formatDateRange, formatRupiah, getTodayDateString } from '../utils/formatters';

interface WeeklyFinancialRecapProps {
  transactions: Transaction[];
  tasks: Task[];
  operationalBalance: number;
  emergencyBalance: number;
  investmentBalance: number;
  totalNetWorth: number;
  persona: AdvisorPersona;
  userId: string;
}

function shiftDate(date: string, days: number): string {
  const shifted = new Date(`${date}T00:00:00.000Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

function clampPercentage(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export function WeeklyFinancialRecap({
  transactions,
  tasks,
  operationalBalance,
  emergencyBalance,
  investmentBalance,
  totalNetWorth,
  persona,
  userId,
}: WeeklyFinancialRecapProps) {
  const today = getTodayDateString();
  const dayOfMonth = Number(today.slice(-2));
  const periodLength = dayOfMonth <= 3 ? dayOfMonth : 7;
  const periodStart = shiftDate(today, -(periodLength - 1));
  const previousPeriodStart = shiftDate(periodStart, -periodLength);
  const previousPeriodEnd = shiftDate(periodStart, -1);
  const isBeginningOfMonth = dayOfMonth <= 3;

  const summarizePeriod = (start: string, end: string) => transactions.reduce(
    (totals, transaction) => {
      if (transaction.date < start || transaction.date > end || transaction.category === 'transfer') return totals;
      if (transaction.type === 'income') totals.income += transaction.amount;
      else totals.expense += transaction.amount;
      return totals;
    },
    { income: 0, expense: 0 },
  );
  const currentPeriod = summarizePeriod(periodStart, today);
  const previousPeriod = summarizePeriod(previousPeriodStart, previousPeriodEnd);
  const currentNet = currentPeriod.income - currentPeriod.expense;
  const previousNet = previousPeriod.income - previousPeriod.expense;
  const completedTasks = tasks.filter((task) => task.isCompleted).length;
  const todoProgress = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const emergencyShare = totalNetWorth > 0 ? clampPercentage((emergencyBalance / totalNetWorth) * 100) : 0;
  const investmentShare = totalNetWorth > 0 ? clampPercentage((investmentBalance / totalNetWorth) * 100) : 0;

  const [comment, setComment] = useState('');
  const [isLoadingComment, setIsLoadingComment] = useState(false);
  const [commentError, setCommentError] = useState('');
  const personaName = 'Masacika';

  const requestComment = async () => {
    const cacheKey = `dashboard_recap_comment_${userId}_${today}_${persona}`;
    setCommentError('');
    setIsLoadingComment(true);
    try {
      const cachedComment = window.localStorage.getItem(cacheKey);
      if (cachedComment) {
        setComment(cachedComment);
        return;
      }

      const response = await askFinancialAdvisor([{
        role: 'user',
        text: `Beri komentar singkat 2–3 kalimat tentang rekap ${isBeginningOfMonth ? 'awal bulan' : '7 hari terakhir'} ini. Bandingkan arus kas sekarang (${formatRupiah(currentNet)}) dengan periode sebelumnya (${formatRupiah(previousNet)}), saldo Dana Darurat ${formatRupiah(emergencyBalance)}, Saham/Kripto ${formatRupiah(investmentBalance)}, dan progres To-do ${completedTasks}/${tasks.length}. Jangan mengarang target, angka, transaksi, atau kondisi pasar. Gunakan hanya data aplikasi yang tersedia, tanpa asterisk.`,
      }], {
        operationalBalance,
        emergencyBalance,
        investmentBalance,
        totalNetWorth,
        transactions,
        tasks,
      });
      const cleanComment = sanitizeAdvisorResponse(response);
      setComment(cleanComment);
      try {
        window.localStorage.setItem(cacheKey, cleanComment);
      } catch (error) {
        setCommentError(error instanceof Error ? `Komentar tidak dapat di-cache: ${error.message}` : 'Komentar tidak dapat di-cache.');
      }
    } catch (error) {
      setCommentError(error instanceof Error ? error.message : 'Komentar advisor gagal dimuat.');
    } finally {
      setIsLoadingComment(false);
    }
  };

  const renderBalanceProgress = (label: string, balance: number, percentage: number) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-zinc-300">{label}</span>
        <span className="text-right font-medium text-amber-100">
          {formatRupiah(balance)} <span className="text-zinc-500">({Math.round(percentage)}% dari total)</span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-amber-300" style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );

  return (
    <section className="rounded-3xl border border-amber-300/20 bg-[#15130F] p-4 text-white shadow-[0_8px_24px_rgba(0,0,0,0.18)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-amber-200">
            <TrendingUp className="h-4 w-4" />
            <h2 className="text-sm font-bold">Rekap Keuangan &amp; Agenda</h2>
          </div>
          <p className="mt-1 text-[11px] text-zinc-400">
            {isBeginningOfMonth ? 'Awal bulan' : '7 hari terakhir'} · {formatDateRange(periodStart, today)}
          </p>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-zinc-300">
          <CalendarCheck className="h-3.5 w-3.5 text-amber-300" />
          {completedTasks}/{tasks.length} To-do selesai · {todoProgress}%
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
          <p className="text-xs font-semibold text-zinc-200">Arus kas</p>
          <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-zinc-500">Pemasukan</p>
              <p className="mt-1 font-semibold text-emerald-300">{formatRupiah(currentPeriod.income)}</p>
            </div>
            <div>
              <p className="text-zinc-500">Pengeluaran</p>
              <p className="mt-1 font-semibold text-rose-300">{formatRupiah(currentPeriod.expense)}</p>
            </div>
            <div>
              <p className="text-zinc-500">Bersih periode ini</p>
              <p className="mt-1 font-semibold text-amber-100">{formatRupiah(currentNet)}</p>
            </div>
            <div>
              <p className="text-zinc-500">Bersih periode lalu</p>
              <p className="mt-1 font-semibold text-zinc-300">{formatRupiah(previousNet)}</p>
            </div>
          </div>
        </div>
        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
          {renderBalanceProgress('Dana Darurat', emergencyBalance, emergencyShare)}
          {renderBalanceProgress('Saham/Kripto', investmentBalance, investmentShare)}
        </div>
      </div>

      <div className="mt-4 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={() => void requestComment()}
          disabled={isLoadingComment}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-300/25 bg-amber-300/10 px-3 text-xs font-semibold text-amber-100 transition hover:bg-amber-300/15 disabled:cursor-wait disabled:opacity-60"
        >
          <MessageCircle className="h-4 w-4" />
          {isLoadingComment ? 'Meminta komentar…' : `Minta Komentar ${personaName}`}
        </button>
        {comment && <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">{comment}</p>}
        {commentError && <p role="status" className="mt-2 text-xs text-amber-200">{commentError}</p>}
      </div>
    </section>
  );
}
