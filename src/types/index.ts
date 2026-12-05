export type TransactionType = 'income' | 'expense';

export type TransactionBucket = 'OPERATIONAL' | 'EMERGENCY' | 'INVESTMENT';

export type PaymentMethod = 'cash' | 'qris' | 'bank_transfer' | 'debit_card' | 'credit_card';

export interface Category {
  id: string;
  name: string;
  icon: string; // Lucide icon name
  color: string; // Tailwind color class or hex
  type: TransactionType | 'both';
}

export interface ReceiptItem {
  name: string;
  price: number;
  qty?: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  bucket_type: TransactionBucket;
  is_locked: boolean;
  title: string;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  notes?: string;
  paymentMethod: PaymentMethod;
  receiptImage?: string; // Base64 data URL
  items?: ReceiptItem[];
  createdAt: number;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  dueDate?: string;
  dueTime?: string;
  isCompleted: boolean;
  priority?: TaskPriority;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type TaskPriority = 'low' | 'medium' | 'high';

export interface Note {
  id: string;
  title: string;
  content: string;
  category?: NoteCategory;
  isPinned?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type NoteCategory = 'Keuangan' | 'Kuliah/Kerja' | 'Ide' | 'Pribadi';

export interface ReceiptScanResult {
  merchantName: string;
  totalAmount: number;
  date: string;
  detectedCategory: string;
  items: ReceiptItem[];
  rawText: string;
  paymentMethod?: PaymentMethod;
  confidence: number;
}
