import React, { useState } from 'react';
import { X, Download, ZoomIn, ZoomOut, RotateCw, Calendar, Tag, Store, CreditCard } from 'lucide-react';
import { Transaction } from '../types';
import { formatRupiah, formatIndonesianDate } from '../utils/formatters';
import { getCategoryById } from '../utils/categories';

interface ReceiptPreviewModalProps {
  isOpen: boolean;
  transaction: Transaction | null;
  onClose: () => void;
}

export const ReceiptPreviewModal: React.FC<ReceiptPreviewModalProps> = ({ isOpen, transaction, onClose }) => {
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);

  if (!isOpen || !transaction || !transaction.receiptImage) return null;

  const category = getCategoryById(transaction.category);

  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.25, 2.5));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.5));
  const handleRotate = () => setRotation((r) => (r + 90) % 360);

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = transaction.receiptImage!;
    link.download = `Struk_${transaction.title.replace(/\s+/g, '_')}_${transaction.date}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-hidden">
      <div className="relative w-full max-w-4xl bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-800 overflow-hidden flex flex-col max-h-[94vh]">
        {/* Top bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white truncate max-w-xs sm:max-w-md">
                {transaction.title}
              </h3>
              <span className="text-xs text-slate-400">
                {formatIndonesianDate(transaction.date)} {transaction.time && `• ${transaction.time}`}
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleZoomOut}
              title="Perkecil"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono text-slate-400 px-1">{Math.round(zoom * 100)}%</span>
            <button
              onClick={handleZoomIn}
              title="Perbesar"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={handleRotate}
              title="Putar Foto"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              onClick={handleDownload}
              title="Unduh Foto Struk"
              className="p-2 rounded-lg bg-emerald-600/80 hover:bg-emerald-600 text-white transition-colors ml-1"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              title="Tutup"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Image Display Area with Pan/Zoom & Details sidebar */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Main Photo viewport */}
          <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-950/60 min-h-[300px]">
            <div
              className="transition-transform duration-200"
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
              }}
            >
              <img
                src={transaction.receiptImage}
                alt="Foto Struk"
                className="max-h-[70vh] rounded-lg shadow-xl object-contain pointer-events-none"
              />
            </div>
          </div>

          {/* Details Sidebar */}
          <div className="w-full md:w-80 p-5 bg-slate-900 border-t md:border-t-0 md:border-l border-slate-800 space-y-4 overflow-y-auto">
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Total Transaksi
              </span>
              <span className="text-2xl font-extrabold text-emerald-400">
                {formatRupiah(transaction.amount)}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-800">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" /> Kategori
                </span>
                <span className="font-semibold text-slate-200">{category.name}</span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-slate-800">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5" /> Pembayaran
                </span>
                <span className="font-semibold uppercase text-slate-200">{transaction.paymentMethod}</span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-slate-800">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Waktu
                </span>
                <span className="font-semibold text-slate-200">
                  {transaction.date} {transaction.time}
                </span>
              </div>
            </div>

            {/* Itemized list if scanned */}
            {transaction.items && transaction.items.length > 0 && (
              <div className="pt-2">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                  Daftar Barang ({transaction.items.length})
                </span>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {transaction.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-xs py-1 px-2.5 rounded-lg bg-slate-800/60 border border-slate-800"
                    >
                      <span className="text-slate-300 truncate max-w-[140px]">{item.name}</span>
                      <span className="font-mono text-emerald-400 font-semibold">
                        {formatRupiah(item.price)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {transaction.notes && (
              <div className="pt-2">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                  Catatan
                </span>
                <p className="text-xs text-slate-300 bg-slate-800/40 p-2.5 rounded-lg border border-slate-800">
                  {transaction.notes}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
