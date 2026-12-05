import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Shield, Wallet } from 'lucide-react';
import { formatRupiah } from '../utils/formatters';

interface SummaryCardsProps {
  operationalBalance: number;
  emergencyBalance: number;
  investmentBalance: number;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({
  operationalBalance,
  emergencyBalance,
  investmentBalance,
}) => {
  const totalBalance = operationalBalance + emergencyBalance + investmentBalance;
  const [isTotalBalanceVisible, setIsTotalBalanceVisible] = useState(true);
  const cards = [
    {
      label: 'Uang Operasional',
      description: 'Kebutuhan harian',
      balance: operationalBalance,
      icon: Wallet,
      iconColor: 'text-[#ec4899]',
      iconBackground: 'bg-[#ec4899]/15',
      isInvestment: false,
    },
    {
      label: 'Dana Darurat',
      description: 'Cadangan mendesak',
      balance: emergencyBalance,
      icon: Shield,
      iconColor: 'text-[#FF9500]',
      iconBackground: 'bg-[#FF9500]/15',
      isInvestment: false,
    },
    {
      label: 'Saham/Kripto',
      description: 'Investasi & trading • Diproteksi dari harian',
      balance: investmentBalance,
      icon: Lock,
      iconColor: 'text-[#D6AE52]',
      iconBackground: 'bg-[#D6AE52]/15',
      isInvestment: true,
    },
  ];

  return (
    <div className="mb-5 sm:mb-6">
      <div className="mb-3.5 sm:mb-4 rounded-3xl bg-gradient-to-br from-[#1E1A12] via-[#3A2D12] to-[#17130A] p-4 sm:p-7 text-white shadow-[0_8px_24px_rgba(214,174,82,0.16)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] sm:text-xs font-semibold tracking-[0.16em] text-white/75 uppercase">
              Total Kekayaan (Net Worth)
            </div>
            <div className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight">
              {isTotalBalanceVisible ? formatRupiah(totalBalance) : 'Rp ••••••••'}
            </div>
            <p className="mt-2 text-xs sm:text-sm font-medium text-white/80">
              Gabungan seluruh kantong (Operasional, Darurat, &amp; Saham/Kripto)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsTotalBalanceVisible((isVisible) => !isVisible)}
            aria-label={isTotalBalanceVisible ? 'Sembunyikan saldo total' : 'Tampilkan saldo total'}
            aria-pressed={!isTotalBalanceVisible}
            title={isTotalBalanceVisible ? 'Sembunyikan saldo' : 'Tampilkan saldo'}
            className="shrink-0 rounded-2xl bg-white/15 p-3 transition-colors hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white cursor-pointer active:scale-95"
          >
            {isTotalBalanceVisible
              ? <Eye className="h-5 w-5 sm:h-6 sm:w-6" />
              : <EyeOff className="h-5 w-5 sm:h-6 sm:w-6" />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          if (card.isInvestment) {
            return (
              <div
                key={card.label}
                className="col-span-2 md:col-span-1 bg-white dark:bg-[#1C1C1E] rounded-3xl p-3.5 sm:p-6 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.03)] flex items-center justify-between gap-3 transition-colors md:flex-col md:items-stretch"
              >
                <div className="flex min-w-0 items-center gap-2.5 md:mb-2 md:justify-between">
                  <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-2xl ${card.iconBackground} ${card.iconColor} flex items-center justify-center shrink-0 md:order-2`}>
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <div className="min-w-0 md:order-1">
                    <span className="text-[9px] sm:text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-500 uppercase leading-tight">
                      {card.label}
                    </span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-medium md:hidden">
                      {card.description}
                    </span>
                  </div>
                </div>
                <div className={`text-base sm:text-3xl font-bold tracking-tight whitespace-nowrap ${card.balance >= 0 ? 'text-slate-900 dark:text-white' : 'text-[#FF3B30] dark:text-[#FF453A]'}`}>
                  {formatRupiah(card.balance)}
                </div>
                <div className="hidden md:block text-xs text-slate-500 dark:text-slate-400 font-medium pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                  {card.description}
                </div>
              </div>
            );
          }

          return (
            <div
              key={card.label}
              className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-3.5 sm:p-6 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_2px_8px_rgba(0,0,0,0.03)] flex flex-col transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[9px] sm:text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-500 uppercase leading-tight">
                  {card.label}
                </span>
                <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-2xl ${card.iconBackground} ${card.iconColor} flex items-center justify-center shrink-0`}>
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
              </div>
              <div className={`text-lg sm:text-3xl font-bold tracking-tight mb-1.5 sm:mb-2 ${card.balance >= 0 ? 'text-slate-900 dark:text-white' : 'text-[#FF3B30] dark:text-[#FF453A]'}`}>
                {formatRupiah(card.balance)}
              </div>
              <div className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium pt-1.5 sm:pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                {card.description}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
