import { Note, Task, Transaction } from '../types';
import { getTodayDateString } from './formatters';

const STORAGE_KEY_API_KEY = 'masacika_gemini_api_key';

function getUserStorageKey(collection: string, userId: string): string {
  return `dantha_capital_${userId}_${collection}`;
}

function getStoredCollection<T>(key: string): T[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed as T[] : [];
  } catch (error) {
    console.error(`Failed reading ${key} from localStorage:`, error);
    return [];
  }
}

function saveCollection<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch (error) {
    console.error(`Failed saving ${key} to localStorage:`, error);
  }
}

export function getStoredTasks(userId: string): Task[] {
  return getStoredCollection<Task>(getUserStorageKey('tasks_v1', userId));
}

export function saveTasksToStorage(tasks: Task[], userId: string): void {
  saveCollection(getUserStorageKey('tasks_v1', userId), tasks);
}

export function getStoredNotes(userId: string): Note[] {
  return getStoredCollection<Note>(getUserStorageKey('notes_v1', userId));
}

export function saveNotesToStorage(notes: Note[], userId: string): void {
  saveCollection(getUserStorageKey('notes_v1', userId), notes);
}

// Realistic sample transactions for initial Indonesian demo
export const SAMPLE_TRANSACTIONS: Transaction[] = [
  {
    id: 'tx_sample_1',
    type: 'income',
    bucket_type: 'OPERATIONAL',
    is_locked: false,
    title: 'Gaji Pokok Bulanan',
    amount: 8500000,
    category: 'salary',
    date: getTodayDateString(),
    time: '09:00',
    notes: 'Transfer payroll gaji perusahaan',
    paymentMethod: 'bank_transfer',
    createdAt: Date.now() - 86400000 * 5,
  },
  {
    id: 'tx_sample_2',
    type: 'income',
    bucket_type: 'OPERATIONAL',
    is_locked: false,
    title: 'Proyek Desain Web Freelance',
    amount: 2750000,
    category: 'business',
    date: getTodayDateString(),
    time: '14:30',
    notes: 'Pembayaran DP pembuatan landing page',
    paymentMethod: 'bank_transfer',
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'tx_sample_3',
    type: 'expense',
    bucket_type: 'OPERATIONAL',
    is_locked: false,
    title: 'Belanja Bulanan Superindo',
    amount: 384500,
    category: 'groceries',
    date: getTodayDateString(),
    time: '18:20',
    notes: 'Bahan masakan, susu, minyak goreng & sabun',
    paymentMethod: 'qris',
    items: [
      { name: 'Minyak Goreng 2L', price: 34500, qty: 1 },
      { name: 'Beras Premium 5kg', price: 74000, qty: 1 },
      { name: 'Susu UHT Full Cream', price: 21000, qty: 2 },
      { name: 'Dada Ayam Fillet 1kg', price: 58000, qty: 1 },
    ],
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'tx_sample_4',
    type: 'expense',
    bucket_type: 'OPERATIONAL',
    is_locked: false,
    title: 'Bensin Pertamax SPBU Pertamina',
    amount: 150000,
    category: 'transport',
    date: getTodayDateString(),
    time: '07:45',
    notes: 'Isi full tank motor / mobil',
    paymentMethod: 'cash',
    createdAt: Date.now() - 86400000 * 1,
  },
  {
    id: 'tx_sample_5',
    type: 'expense',
    bucket_type: 'OPERATIONAL',
    is_locked: false,
    title: 'Kopi Kenangan & Roti',
    amount: 42000,
    category: 'food',
    date: getTodayDateString(),
    time: '13:10',
    notes: 'Kopi Kenangan Mantan + Roti Coklat Klasik',
    paymentMethod: 'qris',
    createdAt: Date.now() - 3600000 * 4,
  },
  {
    id: 'tx_sample_6',
    type: 'expense',
    bucket_type: 'OPERATIONAL',
    is_locked: false,
    title: 'Token Listrik PLN',
    amount: 202500,
    category: 'bills',
    date: getTodayDateString(),
    time: '20:15',
    notes: 'Beli token via mobile banking',
    paymentMethod: 'bank_transfer',
    createdAt: Date.now() - 3600000 * 12,
  },
];

export function getStoredTransactions(userId: string): Transaction[] {
  const storageKey = getUserStorageKey('transactions_v1', userId);
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((transaction): transaction is Record<string, unknown> =>
        typeof transaction === 'object' && transaction !== null && !Array.isArray(transaction))
      .map((transaction) => ({
        ...transaction,
        bucket_type: transaction.bucket_type ?? 'OPERATIONAL',
        is_locked: transaction.is_locked ?? false,
      })) as Transaction[];
  } catch (e) {
    console.error('Failed reading transactions from localStorage:', e);
    return [];
  }
}

export function saveTransactionsToStorage(transactions: Transaction[], userId: string): void {
  try {
    localStorage.setItem(getUserStorageKey('transactions_v1', userId), JSON.stringify(transactions));
  } catch (e) {
    console.error('Failed saving transactions to localStorage:', e);
  }
}

export function getGeminiApiKey(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_API_KEY)?.trim()
      || import.meta.env.VITE_GEMINI_API_KEY?.trim()
      || '';
  } catch (error) {
    console.error('Failed reading Gemini API Key:', error);
    return import.meta.env.VITE_GEMINI_API_KEY?.trim() || '';
  }
}

export function saveGeminiApiKey(apiKey: string): void {
  localStorage.setItem(STORAGE_KEY_API_KEY, apiKey.trim());
}
