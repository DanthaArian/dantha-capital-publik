import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  DollarSign,
  Calendar,
  Clock,
  FileText,
  CreditCard,
  Image as ImageIcon,
  Receipt,
  Sparkles,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Transaction, TransactionType, TransactionBucket, PaymentMethod, Category, ReceiptItem } from '../types';
import { DEFAULT_CATEGORIES, getCategoryById } from '../utils/categories';
import { CategoryIcon } from './CategoryIcon';
import {
  formatRupiah,
  formatNumberWithDots,
  formatNumberWithDotsAndCursor,
  parseRupiahInput,
  getTodayDateString,
  getCurrentTimeString,
  generateId,
} from '../utils/formatters';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (transaction: Transaction) => void;
  initialData?: Partial<Transaction> | null;
  customCategories?: Category[];
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  customCategories = [],
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [bucketType, setBucketType] = useState<TransactionBucket>('OPERATIONAL');
  const [emergencyConfirmed, setEmergencyConfirmed] = useState<boolean>(false);
  const [title, setTitle] = useState<string>('');
  const [amountStr, setAmountStr] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('groceries');
  const [date, setDate] = useState<string>(getTodayDateString());
  const [time, setTime] = useState<string>(getCurrentTimeString());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState<string>('');
  const [receiptImage, setReceiptImage] = useState<string | undefined>(undefined);
  const [items, setItems] = useState<ReceiptItem[]>([]);
  const [newItemName, setNewItemName] = useState<string>('');
  const [newItemPrice, setNewItemPrice] = useState<string>('');

  const allCategories = [...DEFAULT_CATEGORIES, ...customCategories].filter((category) => category.id !== 'transfer');
  const filteredCategories = allCategories.filter((c) => c.type === type || c.type === 'both');

  useEffect(() => {
    if (isOpen) {
      setEmergencyConfirmed(false);
      if (initialData) {
        setType(initialData.type || 'expense');
        setBucketType(initialData.bucket_type || 'OPERATIONAL');
        setTitle(initialData.title || '');
        setAmountStr(initialData.amount ? formatNumberWithDots(initialData.amount) : '');
        setCategoryId(initialData.category || (initialData.type === 'income' ? 'salary' : 'groceries'));
        setDate(initialData.date || getTodayDateString());
        setTime(initialData.time || getCurrentTimeString());
        setPaymentMethod(initialData.paymentMethod || 'cash');
        setNotes(initialData.notes || '');
        setReceiptImage(initialData.receiptImage);
        setItems(initialData.items ? [...initialData.items] : []);
      } else {
        // Reset form for fresh transaction
        setType('expense');
        setBucketType('OPERATIONAL');
        setTitle('');
        setAmountStr('');
        setCategoryId('groceries');
        setDate(getTodayDateString());
        setTime(getCurrentTimeString());
        setPaymentMethod('cash');
        setNotes('');
        setReceiptImage(undefined);
        setItems([]);
      }
    }
  }, [isOpen, initialData]);

  // Adjust category if type changes and current category is not allowed
  const handleTypeChange = (newType: TransactionType) => {
    setType(newType);
    setEmergencyConfirmed(false);
    if (newType === 'expense' && bucketType === 'INVESTMENT') {
      setBucketType('OPERATIONAL');
    }
    const validCats = allCategories.filter((c) => c.type === newType || c.type === 'both');
    if (!validCats.some((c) => c.id === categoryId)) {
      setCategoryId(validCats[0]?.id || 'other');
    }
  };

  const handleQuickAddAmount = (addValue: number) => {
    const current = parseRupiahInput(amountStr);
    const updated = current + addValue;
    setAmountStr(formatNumberWithDots(updated));
  };

  const handleFormattedNumberChange = (
    event: React.ChangeEvent<HTMLInputElement>,
    setValue: (value: string) => void,
  ) => {
    const input = event.currentTarget;
    const { value, cursorPosition } = formatNumberWithDotsAndCursor(
      input.value,
      input.selectionStart ?? input.value.length,
    );
    setValue(value);
    window.requestAnimationFrame(() => {
      if (input.isConnected && document.activeElement === input) {
        input.setSelectionRange(cursorPosition, cursorPosition);
      }
    });
  };

  const handleAddItem = () => {
    if (!newItemName.trim()) return;
    const price = parseRupiahInput(newItemPrice);
    setItems((prev) => [...prev, { name: newItemName.trim(), price: price > 0 ? price : 0 }]);
    setNewItemName('');
    setNewItemPrice('');
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalAmount = parseRupiahInput(amountStr);

    if (finalAmount <= 0) {
      alert('Silakan masukkan nominal transaksi yang valid.');
      return;
    }

    if (!title.trim()) {
      alert('Silakan isi judul atau keterangan transaksi.');
      return;
    }

    if (type === 'expense' && bucketType === 'EMERGENCY' && !emergencyConfirmed) {
      alert('Centang konfirmasi sebelum mencatat pengeluaran dari Dana Darurat.');
      return;
    }

    const transaction: Transaction = {
      id: initialData?.id || generateId(),
      type,
      bucket_type: bucketType,
      is_locked: bucketType === 'INVESTMENT',
      title: title.trim(),
      amount: finalAmount,
      category: categoryId,
      date,
      time,
      paymentMethod,
      notes: notes.trim() || undefined,
      receiptImage,
      items: items.length > 0 ? items : undefined,
      createdAt: initialData?.createdAt || Date.now(),
    };

    onSave(transaction);

    // Trigger sweet celebration confetti
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 },
      });
    } catch {}

    onClose();
  };

  if (!isOpen) return null;

  const currentNumericAmount = parseRupiahInput(amountStr);
  const availableBuckets: TransactionBucket[] = type === 'income'
    ? ['OPERATIONAL', 'EMERGENCY', 'INVESTMENT']
    : ['OPERATIONAL', 'EMERGENCY'];
  const requiresEmergencyConfirmation = type === 'expense' && bucketType === 'EMERGENCY';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50 dark:bg-black/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full sm:max-w-xl bg-white dark:bg-[#1C1C1E] sm:rounded-2xl rounded-t-3xl shadow-2xl border-t sm:border border-slate-200 dark:border-zinc-700 overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[92vh] sm:my-auto transition-colors">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 dark:border-zinc-700 bg-slate-50/50 dark:bg-[#2C2C2E]/50">
          {/* Drag Handle on Mobile */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-9 h-1 rounded-full bg-slate-300 dark:bg-zinc-600 sm:hidden" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {initialData?.id ? 'Ubah Transaksi' : 'Catat Transaksi Baru'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {receiptImage ? 'Data terisi dari hasil pemindaian struk' : 'Masukkan rincian keuangan Anda'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {/* Income / Expense Tabs */}
          <div className="grid grid-cols-2 gap-2 bg-slate-100 dark:bg-[#2C2C2E] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                type === 'expense'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                type === 'income'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Pemasukan
            </button>
          </div>

          {/* Bucket selection */}
          <div>
            <label htmlFor="transaction-bucket" className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1">
              {type === 'income' ? 'Masukkan ke Kantong' : 'Sumber Dana'}
            </label>
            <select
              id="transaction-bucket"
              value={bucketType}
              onChange={(event) => {
                setBucketType(event.target.value as TransactionBucket);
                setEmergencyConfirmed(false);
              }}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-[#ec4899] font-medium text-slate-900 dark:text-white"
            >
              {availableBuckets.map((bucket) => (
                <option key={bucket} value={bucket}>
                  {bucket === 'OPERATIONAL'
                    ? 'Uang Operasional'
                    : bucket === 'EMERGENCY'
                      ? 'Dana Darurat'
                      : 'Saham/Kripto'}
                </option>
              ))}
            </select>
            {type === 'expense' && (
              <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                Kantong Saham/Kripto tidak tersedia untuk pengeluaran.
              </p>
            )}
            {requiresEmergencyConfirmation && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
              >
                <p className="text-xs font-semibold">
                  Penggunaan Dana Darurat sebaiknya hanya untuk kebutuhan mendesak.
                </p>
                <label htmlFor="emergency-confirmation" className="mt-2 flex items-start gap-2 text-xs">
                  <input
                    id="emergency-confirmation"
                    type="checkbox"
                    checked={emergencyConfirmed}
                    required
                    onChange={(event) => setEmergencyConfirmed(event.target.checked)}
                    className="mt-0.5 accent-amber-600"
                  />
                  <span>Saya mengonfirmasi pengeluaran ini untuk kebutuhan darurat mendesak</span>
                </label>
              </div>
            )}
          </div>

          {/* Amount Input with Live Rupiah Preview */}
          <div className="bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-2xl p-4">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              Nominal Transaksi (Rp)
            </label>
            <div className="relative flex items-center">
              <span className="text-xl sm:text-2xl font-bold text-slate-400 dark:text-slate-500 mr-2">Rp</span>
              <input
                type="text"
                autoFocus
                inputMode="numeric"
                required
                value={amountStr}
                onChange={(event) => handleFormattedNumberChange(event, setAmountStr)}
                placeholder="0"
                className={`w-full text-2xl sm:text-3xl font-extrabold bg-transparent border-0 focus:outline-none tracking-tight ${
                  type === 'expense' ? 'text-rose-600 dark:text-[#FF453A]' : 'text-emerald-600 dark:text-[#30D158]'
                }`}
              />
            </div>

            {/* Quick Add Buttons */}
            <div className="flex flex-wrap gap-1.5 mt-3 pt-2 border-t border-slate-200 dark:border-zinc-700">
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold self-center mr-1">Cepat:</span>
              {[10000, 20000, 50000, 100000, 200000, 500000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleQuickAddAmount(val)}
                  className="px-2 py-0.5 text-[11px] font-medium bg-white dark:bg-[#3A3A3C] hover:bg-slate-200/70 dark:hover:bg-zinc-600 border border-slate-200 dark:border-zinc-600 rounded-md text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  +{val >= 1000000 ? `${val / 1000000}jt` : `${val / 1000}rb`}
                </button>
              ))}
            </div>
          </div>

          {/* Title / Merchant */}
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1">
              Judul / Tempat / Keterangan
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'expense' ? 'Contoh: Indomaret, Solaria, Kopi Kenangan' : 'Contoh: Gaji Bulanan, Bonus Project'}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-[#ec4899] font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          {/* Category Picker */}
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1.5">
              Pilih Kategori
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto pr-1">
              {filteredCategories.map((cat) => {
                const isSelected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#ec4899] bg-[#ec4899]/10 dark:bg-[#ec4899]/20 text-[#ec4899] ring-2 ring-[#ec4899]/20'
                        : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#2C2C2E] hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                    >
                      <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
                    </div>
                    <span className="truncate">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                Tanggal
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-[#ec4899] text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                Waktu
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-[#ec4899] text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1 flex items-center gap-1">
              <CreditCard className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              Metode Pembayaran
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {[
                { id: 'cash', label: 'Tunai' },
                { id: 'qris', label: 'QRIS' },
                { id: 'bank_transfer', label: 'Transfer' },
                { id: 'debit_card', label: 'Debit' },
                { id: 'credit_card', label: 'Kredit' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id as PaymentMethod)}
                  className={`py-1.5 px-2 text-xs font-semibold rounded-lg border transition-all text-center cursor-pointer ${
                    paymentMethod === m.id
                      ? 'border-[#ec4899] bg-[#ec4899]/10 dark:bg-[#ec4899]/20 text-[#ec4899]'
                      : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Receipt Image Attachment Preview if present */}
          {receiptImage && (
            <div className="bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-xl p-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src={receiptImage}
                  alt="Struk Lampiran"
                  className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-zinc-700 shadow-2xs"
                />
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1">
                    <Receipt className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Struk Belanja Terlampir
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Foto tersimpan bersama catatan transaksi
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptImage(undefined)}
                title="Hapus Lampiran Struk"
                className="p-1.5 text-rose-500 dark:text-[#FF453A] hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Rincian Item (Receipt Items) Optional */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Rincian Barang / Item ({items.length})
              </label>
            </div>

            {items.length > 0 && (
              <div className="space-y-1 mb-2 max-h-32 overflow-y-auto">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between bg-slate-50 dark:bg-[#2C2C2E] px-3 py-1.5 rounded-lg text-xs border border-slate-100 dark:border-zinc-700"
                  >
                    <span className="text-slate-800 dark:text-slate-200 truncate">{item.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">{formatRupiah(item.price)}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-slate-400 dark:text-slate-500 hover:text-rose-500 dark:hover:text-[#FF453A] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quick add single item */}
            <div className="flex gap-2">
              <input
                type="text"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder="Nama barang..."
                className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-lg focus:outline-[#ec4899] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
              <input
                type="text"
                inputMode="numeric"
                value={newItemPrice}
                onChange={(event) => handleFormattedNumberChange(event, setNewItemPrice)}
                placeholder="Harga (Rp)..."
                className="w-24 px-3 py-1.5 text-xs bg-white dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-lg focus:outline-[#ec4899] font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={handleAddItem}
                className="px-2.5 py-1.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1">
              Catatan Tambahan (Opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan belanja, keperluan khusus, atau nomor struk..."
              className="w-full px-3 py-2 text-xs bg-white dark:bg-[#2C2C2E] border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-[#ec4899] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          {/* Submit Actions */}
          <div className="pt-3 border-t border-slate-200 dark:border-zinc-700 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={requiresEmergencyConfirmation && !emergencyConfirmed}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#ec4899] hover:bg-[#db2777] text-white font-semibold text-xs shadow-md transition-all active:scale-98 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#ec4899] disabled:active:scale-100"
            >
              <Sparkles className="w-4 h-4 text-white/80" />
              <span>Simpan Transaksi ({currentNumericAmount > 0 ? formatRupiah(currentNumericAmount) : 'Rp 0'})</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
