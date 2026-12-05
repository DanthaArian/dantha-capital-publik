import { Category } from '../types';

export const DEFAULT_CATEGORIES: Category[] = [
  // Pengeluaran (Expense)
  {
    id: 'food',
    name: 'Makanan & Minuman',
    icon: 'UtensilsCrossed',
    color: '#f97316', // orange
    type: 'expense',
  },
  {
    id: 'groceries',
    name: 'Belanja & Supermarket',
    icon: 'ShoppingCart',
    color: '#06b6d4', // cyan
    type: 'expense',
  },
  {
    id: 'transport',
    name: 'Transportasi & Bensin',
    icon: 'Car',
    color: '#3b82f6', // blue
    type: 'expense',
  },
  {
    id: 'bills',
    name: 'Tagihan & Utilitas',
    icon: 'Zap',
    color: '#eab308', // yellow
    type: 'expense',
  },
  {
    id: 'health',
    name: 'Kesehatan & Obat',
    icon: 'HeartPulse',
    color: '#ef4444', // red
    type: 'expense',
  },
  {
    id: 'entertainment',
    name: 'Hiburan & Hobi',
    icon: 'Gamepad2',
    color: '#D6AE52',
    type: 'expense',
  },
  {
    id: 'shopping',
    name: 'Pakaian & Belanja',
    icon: 'ShoppingBag',
    color: '#ec4899', // pink
    type: 'expense',
  },
  {
    id: 'education',
    name: 'Pendidikan & Kursus',
    icon: 'GraduationCap',
    color: '#64748b',
    type: 'expense',
  },

  // Pemasukan (Income)
  {
    id: 'salary',
    name: 'Gaji Pokok',
    icon: 'Briefcase',
    color: '#10b981', // emerald
    type: 'income',
  },
  {
    id: 'business',
    name: 'Usaha & Penjualan',
    icon: 'Store',
    color: '#14b8a6', // teal
    type: 'income',
  },
  {
    id: 'bonus',
    name: 'Bonus & Hadiah',
    icon: 'Gift',
    color: '#D6AE52',
    type: 'income',
  },
  {
    id: 'investment',
    name: 'Investasi & Dividen',
    icon: 'TrendingUp',
    color: '#059669', // green
    type: 'income',
  },
  {
    id: 'transfer',
    name: 'Transfer Antar-Kantong',
    icon: 'ArrowLeftRight',
    color: '#D6AE52',
    type: 'both',
  },

  // Lainnya (Both)
  {
    id: 'other',
    name: 'Lainnya',
    icon: 'HelpCircle',
    color: '#64748b', // slate
    type: 'both',
  },
];

export function getCategoryById(id: string, customCategories: Category[] = []): Category {
  const all = [...DEFAULT_CATEGORIES, ...customCategories];
  return (
    all.find((cat) => cat.id.toLowerCase() === id.toLowerCase() || cat.name.toLowerCase() === id.toLowerCase()) || {
      id: 'other',
      name: id || 'Lainnya',
      icon: 'HelpCircle',
      color: '#64748b',
      type: 'both',
    }
  );
}
