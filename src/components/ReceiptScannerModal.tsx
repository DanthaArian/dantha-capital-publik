import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Camera,
  Upload,
  RefreshCw,
  Sparkles,
  CheckCircle,
  AlertTriangle,
  RotateCw,
  FileText,
  DollarSign,
  Calendar,
  Store,
  Tag,
  ArrowRight,
  Info,
} from 'lucide-react';
import { ReceiptScanResult } from '../types';
import { preprocessReceiptImage, performReceiptOCR, parseIndonesianReceiptText } from '../utils/ocr';
import { parseReceiptWithGemini } from '../utils/gemini';
import {
  formatRupiah,
  formatNumberWithDots,
  formatNumberWithDotsAndCursor,
  parseRupiahInput,
} from '../utils/formatters';

interface ReceiptScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanComplete: (result: ReceiptScanResult, imageBase64: string) => void;
  geminiApiKey: string;
}

export const ReceiptScannerModal: React.FC<ReceiptScannerModalProps> = ({
  isOpen,
  onClose,
  onScanComplete,
  geminiApiKey,
}) => {
  const [activeTab, setActiveTab] = useState<'camera' | 'upload'>('upload');
  const [useGemini, setUseGemini] = useState<boolean>(Boolean(geminiApiKey));
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [rotation, setRotation] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [ocrStatus, setOcrStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Scanned result for quick review
  const [scanResult, setScanResult] = useState<ReceiptScanResult | null>(null);
  const [editableMerchant, setEditableMerchant] = useState<string>('');
  const [editableAmount, setEditableAmount] = useState<string>('');
  const [editableDate, setEditableDate] = useState<string>('');
  const [showRawText, setShowRawText] = useState<boolean>(false);

  const handleEditableAmountChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const { value, cursorPosition } = formatNumberWithDotsAndCursor(
      input.value,
      input.selectionStart ?? input.value.length,
    );
    setEditableAmount(value);
    window.requestAnimationFrame(() => {
      if (input.isConnected && document.activeElement === input) {
        input.setSelectionRange(cursorPosition, cursorPosition);
      }
    });
  };

  // Camera stream references
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      resetState();
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && activeTab === 'camera' && !imagePreview) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, activeTab, imagePreview]);

  const resetState = () => {
    setImagePreview(null);
    setRotation(0);
    setIsProcessing(false);
    setOcrProgress(0);
    setOcrStatus('');
    setErrorMessage(null);
    setScanResult(null);
    setEditableMerchant('');
    setEditableAmount('');
    setEditableDate('');
    setShowRawText(false);
  };

  const startCamera = async () => {
    try {
      setErrorMessage(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.warn('Camera error:', err);
      setErrorMessage(
        'Tidak dapat mengakses kamera. Pastikan izin kamera telah diberikan atau gunakan opsi Unggah Gambar.'
      );
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setImagePreview(dataUrl);
    stopCamera();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setImagePreview(event.target?.result as string);
      setErrorMessage(null);
    };
    reader.readAsDataURL(file);
  };

  // Rotate preview 90 deg if photo was taken sideways
  const handleRotate = () => {
    if (!imagePreview) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.height;
      canvas.height = img.width;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((90 * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);

      setImagePreview(canvas.toDataURL('image/jpeg', 0.9));
      setRotation((r) => (r + 90) % 360);
    };
    img.src = imagePreview;
  };

  // Generate a realistic Indonesian receipt on canvas for instant testing without camera
  const handleGenerateSampleReceipt = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 850;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Paper background
    ctx.fillStyle = '#fbfbfa';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Thermal paper texture faint border
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

    ctx.fillStyle = '#1e293b';
    ctx.textAlign = 'center';

    // Header
    ctx.font = 'bold 24px monospace';
    ctx.fillText('INDOMARET', 300, 70);
    ctx.font = '14px monospace';
    ctx.fillText('PT. INDOMARCO PRISMATAMA', 300, 95);
    ctx.fillText('JL. SUDIRMAN NO. 45, JAKARTA', 300, 115);
    ctx.fillText('TELP: 021-5551234  NPWP: 01.345.678.9', 300, 135);

    ctx.fillText('=========================================', 300, 160);
    ctx.textAlign = 'left';
    ctx.font = '14px monospace';
    const today = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    ctx.fillText(`TGL: ${today} 14:25   KASIR: BUDI`, 40, 185);
    ctx.fillText('NO STRUK: IDM-9948271', 40, 205);
    ctx.textAlign = 'center';
    ctx.fillText('-----------------------------------------', 300, 230);

    // Items
    ctx.textAlign = 'left';
    ctx.font = '14px monospace';
    const items = [
      { name: 'INDOMILK UHT 950ML', price: '18.500' },
      { name: 'ROTI TAWAR SARI ROTI', price: '16.000' },
      { name: 'MINYAK GOR TROPICAL 2L', price: '38.000' },
      { name: 'INDOMIE GRG SPESIAL 5X', price: '15.500' },
      { name: 'AQUA AIR MINERAL 600ML', price: '4.000' },
    ];

    let y = 260;
    items.forEach((item) => {
      ctx.fillText(item.name, 40, y);
      ctx.textAlign = 'right';
      ctx.fillText(item.price, 560, y);
      ctx.textAlign = 'left';
      y += 35;
    });

    ctx.textAlign = 'center';
    ctx.fillText('-----------------------------------------', 300, y + 10);

    // Totals
    y += 45;
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('TOTAL BELANJA', 40, y);
    ctx.textAlign = 'right';
    ctx.fillText('Rp 92.000', 560, y);

    y += 30;
    ctx.font = '14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('METODE: QRIS', 40, y);
    ctx.textAlign = 'right';
    ctx.fillText('Rp 92.000', 560, y);

    // Footer
    y += 60;
    ctx.textAlign = 'center';
    ctx.font = '13px monospace';
    ctx.fillText('TERIMA KASIH TELAH BERBELANJA', 300, y);
    ctx.fillText('LAYANAN KONSUMEN: 1500-280', 300, y + 22);

    const sampleUrl = canvas.toDataURL('image/jpeg', 0.95);
    setImagePreview(sampleUrl);
  };

  const handleStartScan = async () => {
    if (!imagePreview) return;
    setIsProcessing(true);
    setErrorMessage(null);
    setOcrProgress(5);
    setOcrStatus('Mempersiapkan gambar struk...');

    try {
      let finalResult: ReceiptScanResult;

      if (useGemini && geminiApiKey.trim()) {
        setOcrProgress(30);
        setOcrStatus('Menganalisis struk dengan Google Gemini AI...');
        finalResult = await parseReceiptWithGemini(imagePreview, geminiApiKey);
        setOcrProgress(100);
        setOcrStatus('Selesai!');
      } else {
        // Step 1: Preprocess image for maximum contrast
        setOcrProgress(15);
        setOcrStatus('Meningkatkan kontras dan kecerahan teks...');
        const { processedImageUrl } = await preprocessReceiptImage(imagePreview);

        // Step 2: Run Tesseract OCR
        const { text } = await performReceiptOCR(processedImageUrl, (pct, status) => {
          setOcrProgress(pct);
          setOcrStatus(status);
        });

        // Step 3: Heuristic parsing tuned for Indonesian receipts
        setOcrProgress(95);
        setOcrStatus('Mengekstrak total, tanggal, dan nama toko...');
        finalResult = parseIndonesianReceiptText(text);
      }

      setScanResult(finalResult);
      setEditableMerchant(finalResult.merchantName);
      setEditableAmount(formatNumberWithDots(finalResult.totalAmount));
      setEditableDate(finalResult.date);
    } catch (err: any) {
      console.error('Scan failed:', err);
      setErrorMessage(
        err.message || 'Gagal memproses struk. Silakan coba lagi atau sesuaikan pencahayaan foto.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplyResult = () => {
    if (!scanResult || !imagePreview) return;

    const parsedAmount = parseRupiahInput(editableAmount);

    const updatedResult: ReceiptScanResult = {
      ...scanResult,
      merchantName: editableMerchant.trim() || 'Toko / Resto',
      totalAmount: parsedAmount > 0 ? parsedAmount : scanResult.totalAmount,
      date: editableDate || scanResult.date,
    };

    onScanComplete(updatedResult, imagePreview);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col my-auto max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Pindai Foto Struk Otomatis</h2>
              <p className="text-xs text-slate-500">
                Ekstrak nominal, nama toko, tanggal, dan item secara langsung
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {/* Method Selector Tabs if no image selected yet */}
          {!imagePreview && (
            <div className="space-y-4">
              <div className="flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all ${
                    activeTab === 'upload'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  Unggah File / Galeri
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('camera')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all ${
                    activeTab === 'camera'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  Kamera Langsung
                </button>
              </div>

              {/* Upload Dropzone */}
              {activeTab === 'upload' && (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-2xl p-8 text-center cursor-pointer transition-colors bg-slate-50 hover:bg-emerald-50/20 group"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Upload className="w-7 h-7" />
                  </div>
                  <h4 className="text-sm font-semibold text-slate-800 mb-1">
                    Pilih Foto Struk atau Ambil dari Kamera
                  </h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                    Format gambar didukung: JPG, PNG, WEBP. Pastikan tulisan pada struk terlihat jelas dan cukup cahaya.
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleGenerateSampleReceipt();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50 hover:border-slate-300 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    Coba dengan Contoh Struk Indomaret
                  </button>
                </div>
              )}

              {/* Live Camera View */}
              {activeTab === 'camera' && (
                <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[4/3] flex items-center justify-center">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {/* Camera Guidelines */}
                  <div className="absolute inset-8 border-2 border-dashed border-emerald-400/70 rounded-xl pointer-events-none flex flex-col justify-between p-3">
                    <span className="text-[11px] text-emerald-300 bg-slate-900/70 backdrop-blur-xs px-2 py-0.5 rounded-md self-start">
                      Arahkan struk ke dalam kotak
                    </span>
                    <span className="text-[11px] text-emerald-300 bg-slate-900/70 backdrop-blur-xs px-2 py-0.5 rounded-md self-end">
                      Posisikan tegak & fokus
                    </span>
                  </div>

                  {/* Shutter Button */}
                  <div className="absolute bottom-4 inset-x-0 flex justify-center">
                    <button
                      type="button"
                      onClick={capturePhoto}
                      className="w-16 h-16 rounded-full bg-white border-4 border-emerald-500 shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-full bg-emerald-600" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Image Selected Preview & Pre-Scan Review */}
          {imagePreview && !scanResult && (
            <div className="space-y-4">
              <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3] max-h-72 flex items-center justify-center border border-slate-200">
                <img
                  src={imagePreview}
                  alt="Preview Struk"
                  className="max-h-full max-w-full object-contain"
                />

                {/* Processing Overlay with Laser Beam Animation */}
                {isProcessing && (
                  <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-white text-center">
                    <div className="w-full h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent absolute top-0 animate-pulse" />
                    <RefreshCw className="w-10 h-10 text-emerald-400 animate-spin mb-3" />
                    <span className="text-sm font-semibold">{ocrStatus || 'Memproses struk...'}</span>
                    <div className="w-48 h-2 bg-slate-700 rounded-full mt-3 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                        style={{ width: `${ocrProgress}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-300 mt-1">{ocrProgress}%</span>
                  </div>
                )}

                {/* Floating controls */}
                {!isProcessing && (
                  <div className="absolute top-2 right-2 flex gap-1.5">
                    <button
                      onClick={handleRotate}
                      title="Putar 90 Derajat"
                      className="p-2 rounded-lg bg-black/60 hover:bg-black/80 text-white backdrop-blur-xs transition-colors"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                    <button
                      onClick={resetState}
                      title="Ganti Foto"
                      className="p-2 rounded-lg bg-black/60 hover:bg-black/80 text-white backdrop-blur-xs transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* OCR Engine Preference */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">
                      {useGemini && geminiApiKey ? 'Mode AI Vision (Google Gemini)' : 'Mode OCR Lokal (Tesseract.js)'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {useGemini && geminiApiKey
                        ? 'Ekstraksi tingkat lanjut via AI multimodal.'
                        : 'Pemindaian 100% lokal, cepat & gratis tanpa perlu internet.'}
                    </span>
                  </div>
                </div>

                {geminiApiKey && (
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={useGemini}
                      onChange={(e) => setUseGemini(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                    />
                    Gunakan Gemini
                  </label>
                )}
              </div>

              {/* Scan Trigger Button */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={resetState}
                  disabled={isProcessing}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
                >
                  Batal / Ganti
                </button>
                <button
                  type="button"
                  onClick={handleStartScan}
                  disabled={isProcessing}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-md shadow-emerald-600/25 transition-all active:scale-98 disabled:opacity-50 cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Sedang Membaca Teks...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Mulai Pindai Struk Sekarang</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Scan Results Review */}
          {scanResult && (
            <div className="space-y-4">
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-emerald-900">
                      Struk Berhasil Dipindai!
                    </h4>
                    <p className="text-[11px] text-emerald-700">
                      Periksa dan sesuaikan data di bawah jika diperlukan sebelum dimasukkan ke form pencatatan.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Toko / Merchant */}
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block mb-1 flex items-center gap-1">
                    <Store className="w-3.5 h-3.5 text-slate-400" />
                    Nama Toko / Tempat
                  </label>
                  <input
                    type="text"
                    value={editableMerchant}
                    onChange={(e) => setEditableMerchant(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-emerald-500 font-medium"
                    placeholder="Contoh: Indomaret, Solaria"
                  />
                </div>

                {/* Total Nominal */}
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block mb-1 flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5 text-slate-400" />
                    Total Bayar (Rp)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs font-semibold text-slate-400">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={editableAmount}
                      onChange={handleEditableAmountChange}
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-emerald-500 font-bold text-slate-900"
                      placeholder="0"
                    />
                  </div>
                </div>

                {/* Tanggal */}
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block mb-1 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Tanggal Transaksi
                  </label>
                  <input
                    type="date"
                    value={editableDate}
                    onChange={(e) => setEditableDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-emerald-500"
                  />
                </div>

                {/* Kategori Terdeteksi */}
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block mb-1 flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5 text-slate-400" />
                    Kategori Terdeteksi
                  </label>
                  <div className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-xl text-slate-700 capitalize font-medium">
                    {scanResult.detectedCategory}
                  </div>
                </div>
              </div>

              {/* Detected Items if any */}
              {scanResult.items && scanResult.items.length > 0 && (
                <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/50">
                  <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block mb-2">
                    Rincian Barang yang Terbaca ({scanResult.items.length} item)
                  </span>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {scanResult.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-white border border-slate-100"
                      >
                        <span className="text-slate-700 truncate">{item.name}</span>
                        <span className="font-semibold text-slate-900 ml-2 whitespace-nowrap">
                          {formatRupiah(item.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* View Raw OCR text accordion */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowRawText(!showRawText)}
                  className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{showRawText ? 'Sembunyikan' : 'Lihat'} Teks Asli OCR</span>
                </button>
                {showRawText && (
                  <pre className="mt-2 p-3 bg-slate-900 text-slate-200 text-[11px] rounded-xl font-mono overflow-x-auto max-h-36 whitespace-pre-wrap">
                    {scanResult.rawText || 'Tidak ada teks.'}
                  </pre>
                )}
              </div>

              {/* Confirmation actions */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetState}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Foto Ulang
                </button>
                <button
                  type="button"
                  onClick={handleApplyResult}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-md shadow-emerald-600/25 transition-all active:scale-98 cursor-pointer"
                >
                  <span>Gunakan Data Ini & Simpan Transaksi</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Error Message */}
          {errorMessage && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start gap-2.5 text-rose-700 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Terjadi Kesalahan:</span>
                <p className="mt-0.5">{errorMessage}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
