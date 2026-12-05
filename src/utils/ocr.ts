import { createWorker } from 'tesseract.js';
import { ReceiptScanResult, ReceiptItem, PaymentMethod } from '../types';
import { getTodayDateString } from './formatters';

/**
 * Preprocesses an image to optimize it for receipt OCR:
 * 1. Resizes down if too huge (to avoid browser freeze)
 * 2. Converts to high-contrast grayscale
 * 3. Applies basic binarization/sharpening to make thermal receipt text crisp
 */
export async function preprocessReceiptImage(imageSource: string | File): Promise<{
  processedImageUrl: string;
  originalImageUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const img = new Image();

    const handleLoad = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            processedImageUrl: img.src,
            originalImageUrl: img.src,
          });
          return;
        }

        // Limit dimensions for memory & speed while keeping crisp detail
        const maxDimension = 1800;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        canvas.width = width;
        canvas.height = height;

        // Draw original scaled image
        ctx.drawImage(img, 0, 0, width, height);
        const originalImageUrl = canvas.toDataURL('image/jpeg', 0.85);

        // Get pixel data for contrast enhancement
        const imgData = ctx.getImageData(0, 0, width, height);
        const data = imgData.data;

        // Calculate average brightness
        let totalBrightness = 0;
        for (let i = 0; i < data.length; i += 4) {
          // Standard luma weights
          const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          totalBrightness += gray;
        }
        const avgBrightness = totalBrightness / (data.length / 4);

        // Contrast adjustment factor (contrast boost of ~30-40%)
        const contrast = 1.35;
        const intercept = 128 * (1 - contrast);

        for (let i = 0; i < data.length; i += 4) {
          // Grayscale
          let gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

          // Auto-adjust if receipt is too dark or light
          if (avgBrightness < 100) {
            gray = Math.min(255, gray * 1.25);
          }

          // Apply contrast
          gray = contrast * gray + intercept;

          // Soft thresholding / sharpening to enhance thermal paper ink
          if (gray < 110) {
            gray = Math.max(0, gray * 0.7); // Darken text
          } else if (gray > 160) {
            gray = Math.min(255, gray * 1.15 + 20); // Whiten paper background
          }

          const finalVal = Math.max(0, Math.min(255, gray));
          data[i] = finalVal;
          data[i + 1] = finalVal;
          data[i + 2] = finalVal;
        }

        ctx.putImageData(imgData, 0, 0);
        const processedImageUrl = canvas.toDataURL('image/jpeg', 0.9);

        resolve({
          processedImageUrl,
          originalImageUrl,
        });
      } catch (err) {
        console.error('Preprocessing error:', err);
        resolve({
          processedImageUrl: img.src,
          originalImageUrl: img.src,
        });
      }
    };

    img.onload = handleLoad;
    img.onerror = (err) => reject(err);

    if (typeof imageSource === 'string') {
      img.src = imageSource;
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target?.result as string;
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(imageSource);
    }
  });
}

/**
 * Perform OCR using Tesseract.js with progress reporting
 */
export async function performReceiptOCR(
  imageSource: string,
  onProgress?: (progress: number, statusText: string) => void
): Promise<{ text: string; confidence: number }> {
  try {
    if (onProgress) onProgress(10, 'Menyiapkan modul OCR...');

    // Use English + Indonesian if possible, or 'ind+eng'
    const worker = await createWorker('ind+eng', 1, {
      logger: (m) => {
        if (m.status === 'recognizing text' && onProgress) {
          const pct = Math.round(m.progress * 80) + 15;
          onProgress(pct, `Membaca teks struk (${Math.round(m.progress * 100)}%)...`);
        }
      },
    });

    if (onProgress) onProgress(30, 'Memindai karakter dan angka...');
    const result = await worker.recognize(imageSource);

    if (onProgress) onProgress(95, 'Menganalisis data struk...');
    await worker.terminate();

    return {
      text: result.data.text || '',
      confidence: result.data.confidence || 0,
    };
  } catch (error) {
    console.warn('OCR with ind+eng failed, falling back to eng:', error);
    try {
      // Fallback to standard eng
      const worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text' && onProgress) {
            const pct = Math.round(m.progress * 80) + 15;
            onProgress(pct, `Membaca teks struk (${Math.round(m.progress * 100)}%)...`);
          }
        },
      });
      const result = await worker.recognize(imageSource);
      await worker.terminate();
      return {
        text: result.data.text || '',
        confidence: result.data.confidence || 0,
      };
    } catch (fallbackError) {
      console.error('OCR Fallback error:', fallbackError);
      throw fallbackError;
    }
  }
}

/**
 * Intelligent parser specifically tuned for Indonesian store receipts
 */
export function parseIndonesianReceiptText(rawText: string): ReceiptScanResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const cleanText = rawText.toUpperCase();

  // 1. Merchant Detection
  const merchantName = detectMerchant(lines, cleanText);

  // 2. Total Amount Extraction
  const totalAmount = extractTotalAmount(lines, cleanText);

  // 3. Date Extraction
  const detectedDate = extractDate(cleanText);

  // 4. Payment Method Detection
  const paymentMethod = detectPaymentMethod(cleanText);

  // 5. Category Detection
  const detectedCategory = detectCategory(merchantName, cleanText);

  // 6. Parsed Line Items (Best-effort extraction)
  const items = extractLineItems(lines);

  return {
    merchantName,
    totalAmount,
    date: detectedDate,
    detectedCategory,
    items,
    rawText,
    paymentMethod,
    confidence: totalAmount > 0 ? 85 : 50,
  };
}

// Known merchants in Indonesia
const KNOWN_MERCHANTS: { name: string; category: string; aliases: string[] }[] = [
  { name: 'Indomaret', category: 'groceries', aliases: ['INDOMARET', 'INDO MARET', 'INDOMARCO'] },
  { name: 'Alfamart', category: 'groceries', aliases: ['ALFAMART', 'ALFA MART', 'SUMBER ALFARIA'] },
  { name: 'Alfamidi', category: 'groceries', aliases: ['ALFAMIDI', 'MIDI UTAMA'] },
  { name: 'Super Indo', category: 'groceries', aliases: ['SUPER INDO', 'SUPERINDO', 'LION SUPER INDO'] },
  { name: 'Transmart', category: 'groceries', aliases: ['TRANSMART', 'CARREFOUR'] },
  { name: 'Hypermart', category: 'groceries', aliases: ['HYPERMART', 'MATAHARI PUTRA PRIMA'] },
  { name: 'Hero Supermarket', category: 'groceries', aliases: ['HERO SUPERMARKET', 'HERO'] },
  { name: 'Circle K', category: 'groceries', aliases: ['CIRCLE K', 'CIRCLE-K'] },
  { name: 'Pertamina SPBU', category: 'transport', aliases: ['PERTAMINA', 'SPBU', 'PERTALITE', 'PERTAMAX', 'PASTI PAS'] },
  { name: 'Shell', category: 'transport', aliases: ['SHELL', 'SHELL INDONESIA'] },
  { name: 'Starbucks', category: 'food', aliases: ['STARBUCKS', 'STARBUCKS COFFEE'] },
  { name: 'Kopi Kenangan', category: 'food', aliases: ['KOPI KENANGAN', 'KENANGAN'] },
  { name: 'Janji Jiwa', category: 'food', aliases: ['JANJI JIWA', 'KOPI JANJI JIWA'] },
  { name: 'Point Coffee', category: 'food', aliases: ['POINT COFFEE', 'POINT CAFE'] },
  { name: 'Fore Coffee', category: 'food', aliases: ['FORE COFFEE', 'FORE'] },
  { name: 'Mixue', category: 'food', aliases: ['MIXUE', 'ICE CREAM & TEA'] },
  { name: 'McDonald\'s', category: 'food', aliases: ['MCDONALD', 'MCDONALDS', 'MC DONALD', 'REKSO NASIONAL FOOD'] },
  { name: 'KFC', category: 'food', aliases: ['KFC', 'KENTUCKY FRIED CHICKEN', 'FAST FOOD INDONESIA'] },
  { name: 'Burger King', category: 'food', aliases: ['BURGER KING'] },
  { name: 'Pizza Hut', category: 'food', aliases: ['PIZZA HUT', 'SARI MELATI KENCANA'] },
  { name: 'HokBen', category: 'food', aliases: ['HOKBEN', 'HOKA HOKA BENTO'] },
  { name: 'Richeese Factory', category: 'food', aliases: ['RICHEESE', 'RICHEESE FACTORY'] },
  { name: 'Solaria', category: 'food', aliases: ['SOLARIA'] },
  { name: 'Apotek Kimia Farma', category: 'health', aliases: ['KIMIA FARMA', 'APOTEK KIMIA'] },
  { name: 'Apotek K-24', category: 'health', aliases: ['APOTEK K-24', 'K24', 'K-24'] },
  { name: 'Guardian', category: 'health', aliases: ['GUARDIAN', 'GUARDIAN PHARMACY'] },
  { name: 'Watsons', category: 'health', aliases: ['WATSONS', 'WATSON'] },
  { name: 'Cinema XXI', category: 'entertainment', aliases: ['CINEMA XXI', 'XXI', '21 CINEPLEX', 'PREMIERE'] },
  { name: 'CGV Cinemas', category: 'entertainment', aliases: ['CGV', 'CGV CINEMAS', 'BLITZMEGAPLEX'] },
  { name: 'Uniqlo', category: 'shopping', aliases: ['UNIQLO', 'FAST RETAILING'] },
  { name: 'H&M', category: 'shopping', aliases: ['H&M', 'HENNES & MAURITZ'] },
  { name: 'Gramedia', category: 'education', aliases: ['GRAMEDIA', 'TOKO GRAMEDIA'] },
];

function detectMerchant(lines: string[], cleanText: string): string {
  // Check known merchants first
  for (const km of KNOWN_MERCHANTS) {
    for (const alias of km.aliases) {
      if (cleanText.includes(alias)) {
        return km.name;
      }
    }
  }

  // Fallback: look at top 5 non-empty lines for plausible store header
  const ignorePatterns = [
    /SELAMAT\s+DATANG/i,
    /TERIMA\s+KASIH/i,
    /NPWP/i,
    /STRUK/i,
    /INVOICE/i,
    /BON\s+PEMBELIAN/i,
    /JL\./i,
    /JALAN/i,
    /TELP/i,
    /NO\s*:\s*\d+/i,
    /^\d+$/,
    /KASIR/i,
    /KOTA/i,
  ];

  for (let i = 0; i < Math.min(lines.length, 6); i++) {
    const line = lines[i].trim();
    if (line.length >= 3 && line.length <= 40) {
      const isIgnored = ignorePatterns.some((pattern) => pattern.test(line));
      if (!isIgnored) {
        // Clean characters
        return line.replace(/[^\w\s&'-]/g, '').trim();
      }
    }
  }

  return 'Toko / Resto';
}

function extractTotalAmount(lines: string[], _cleanText: string): number {
  // Primary keywords indicating grand total
  const totalKeywords = [
    'TOTAL BAYAR',
    'GRAND TOTAL',
    'TOTAL BELANJA',
    'TOTAL AKHIR',
    'TOTAL HARGA',
    'TOTAL JUAL',
    'HARGA JUAL',
    'TOTAL',
    'TAGIHAN',
    'JUMLAH BAYAR',
    'SUBTOTAL',
    'JUMLAH',
    'NETTO',
    'TUNAI',
    'CASH',
  ];

  const foundTotals: { amount: number; priority: number }[] = [];

  // Check line by line
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].toUpperCase();

    for (let k = 0; k < totalKeywords.length; k++) {
      const kw = totalKeywords[k];
      if (line.includes(kw)) {
        // Try to extract number on this line or the immediate next line
        const parsedNum = parseAmountFromLine(line, kw);
        if (parsedNum > 0) {
          foundTotals.push({ amount: parsedNum, priority: 100 - k * 3 });
        } else if (i + 1 < lines.length) {
          const nextNum = parseAmountFromLine(lines[i + 1].toUpperCase(), '');
          if (nextNum > 0) {
            foundTotals.push({ amount: nextNum, priority: 90 - k * 3 });
          }
        }
      }
    }
  }

  if (foundTotals.length > 0) {
    // Sort by priority, then by amount
    foundTotals.sort((a, b) => b.priority - a.priority || b.amount - a.amount);
    return foundTotals[0].amount;
  }

  // Fallback: Look for the most reasonable highest price in the receipt
  const allAmounts: number[] = [];
  for (const line of lines) {
    // Avoid phone numbers, barcodes, dates
    if (line.match(/\b(08\d{8,11}|19\d{2}|20\d{2}|[0-9]{10,})\b/)) continue;

    const matches = line.match(/(?:RP\.?\s*)?([0-9]{1,3}(?:[.,][0-9]{3})*(?:[.,][0-9]{2})?|[0-9]{4,8})\b/gi);
    if (matches) {
      for (const m of matches) {
        const val = cleanRawNumber(m);
        // Realistic transaction in IDR between 1.000 and 50.000.000
        if (val >= 1000 && val <= 50000000) {
          allAmounts.push(val);
        }
      }
    }
  }

  if (allAmounts.length > 0) {
    // Return max amount found
    return Math.max(...allAmounts);
  }

  return 0;
}

function parseAmountFromLine(line: string, keyword: string): number {
  let target = line;
  if (keyword) {
    const idx = line.indexOf(keyword);
    target = line.substring(idx + keyword.length);
  }

  // Match rupiah patterns: Rp 45.000, 45,000, 45000, 45.000,00, etc.
  const regex = /(?:RP\.?\s*)?([0-9]{1,3}(?:[.,][0-9]{3})+(?:[.,][0-9]{2})?|[0-9]{4,8})\b/i;
  const match = target.match(regex);
  if (match && match[1]) {
    return cleanRawNumber(match[1]);
  }
  return 0;
}

function cleanRawNumber(str: string): number {
  let s = str.replace(/[^\d.,]/g, '').trim();

  // If ends with ,00 or .00 (cents), strip them
  if (s.endsWith(',00') || s.endsWith('.00')) {
    s = s.slice(0, -3);
  }

  // Indonesian format usually uses dots as thousand separator: 45.000
  // Or commas: 45,000
  s = s.replace(/[.,]/g, '');
  const parsed = parseInt(s, 10);
  return isNaN(parsed) ? 0 : parsed;
}

function extractDate(text: string): string {
  // Regex 1: DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dateRegex1 = /\b([0-3]?[0-9])[\/\.-]([0-1]?[0-9])[\/\.-](20\d{2}|\d{2})\b/;
  const match1 = text.match(dateRegex1);
  if (match1) {
    const day = match1[1].padStart(2, '0');
    const month = match1[2].padStart(2, '0');
    let year = match1[3];
    if (year.length === 2) year = '20' + year;
    return `${year}-${month}-${day}`;
  }

  // Regex 2: YYYY-MM-DD
  const dateRegex2 = /\b(20\d{2})-([0-1][0-9])-([0-3][0-9])\b/;
  const match2 = text.match(dateRegex2);
  if (match2) {
    return `${match2[1]}-${match2[2]}-${match2[3]}`;
  }

  // Regex 3: DD Mmm YYYY (e.g., 27 SEP 2026 or 27 SEPTEMBER 2026)
  const monthMap: Record<string, string> = {
    JAN: '01',
    FEB: '02',
    MAR: '03',
    APR: '04',
    MEI: '05',
    MAY: '05',
    JUN: '06',
    JUL: '07',
    AGS: '08',
    AUG: '08',
    AGU: '08',
    SEP: '09',
    OKT: '10',
    OCT: '10',
    NOV: '11',
    DES: '12',
    DEC: '12',
  };

  const dateRegex3 = /\b([0-3]?[0-9])\s+([A-Z]{3,9})\s+(20\d{2}|\d{2})\b/i;
  const match3 = text.match(dateRegex3);
  if (match3) {
    const day = match3[1].padStart(2, '0');
    const monthKey = match3[2].substring(0, 3).toUpperCase();
    let year = match3[3];
    if (year.length === 2) year = '20' + year;
    if (monthMap[monthKey]) {
      return `${year}-${monthMap[monthKey]}-${day}`;
    }
  }

  return getTodayDateString();
}

function detectPaymentMethod(text: string): PaymentMethod {
  if (/\b(QRIS|GOPAY|OVO|DANA|SHOPEEPAY|LINKAJA)\b/i.test(text)) {
    return 'qris';
  }
  if (/\b(DEBIT|KARTU DEBIT|BCA DEBIT|MANDIRI DEBIT|BRI DEBIT)\b/i.test(text)) {
    return 'debit_card';
  }
  if (/\b(KREDIT|CREDIT|VISA|MASTERCARD|JCB)\b/i.test(text)) {
    return 'credit_card';
  }
  if (/\b(TRANSFER|M-BANKING|MOBILE BANKING|VA|VIRTUAL ACCOUNT)\b/i.test(text)) {
    return 'bank_transfer';
  }
  return 'cash';
}

function detectCategory(merchant: string, text: string): string {
  // Check merchant match first
  for (const km of KNOWN_MERCHANTS) {
    if (km.name.toLowerCase() === merchant.toLowerCase()) {
      return km.category;
    }
  }

  // Keyword clues in receipt body
  const foodClues = [
    'MAKAN', 'MINUM', 'RESTO', 'CAFE', 'KOPI', 'COFFEE', 'TEA', 'BURGER', 'AYAM', 'NASI',
    'MIE', 'BAKSO', 'SOTO', 'KITCHEN', 'WARUNG', 'BAKERY', 'ROTI', 'PIZZA', 'BEVERAGE',
  ];
  if (foodClues.some((w) => text.includes(w))) return 'food';

  const groceryClues = ['SUPERMARKET', 'MINIMARKET', 'SABUN', 'SHAMPOO', 'MINYAK', 'BERAS', 'GULA', 'TISSUE', 'INDOMARET', 'ALFAMART'];
  if (groceryClues.some((w) => text.includes(w))) return 'groceries';

  const transportClues = ['BENSIN', 'PERTAMINA', 'SPBU', 'PERTALITE', 'PERTAMAX', 'SOLAR', 'PARKIR', 'TOLL', 'GRAB', 'GOJEK'];
  if (transportClues.some((w) => text.includes(w))) return 'transport';

  const healthClues = ['OBAT', 'FARMASI', 'APOTEK', 'PHARMACY', 'KLINIK', 'DOKTER', 'KESEHATAN', 'MEDIS', 'TABLET', 'KAPSUL'];
  if (healthClues.some((w) => text.includes(w))) return 'health';

  const billClues = ['PLN', 'LISTRIK', 'PDAM', 'AIR', 'WIFI', 'INDIHOME', 'PULSA', 'PAKET DATA', 'TAGIHAN'];
  if (billClues.some((w) => text.includes(w))) return 'bills';

  const entertainmentClues = ['CINEMA', 'TIKET', 'BIOSKOP', 'GAME', 'WISATA', 'BILLIARD', 'KARAOKE'];
  if (entertainmentClues.some((w) => text.includes(w))) return 'entertainment';

  const shoppingClues = ['FASHION', 'BAJU', 'CELANA', 'SEPATU', 'TAS', 'CLOTHING', 'MALL', 'BUTIK'];
  if (shoppingClues.some((w) => text.includes(w))) return 'shopping';

  return 'groceries';
}

function extractLineItems(lines: string[]): ReceiptItem[] {
  const items: ReceiptItem[] = [];
  const skipWords = [
    'TOTAL', 'SUBTOTAL', 'GRAND TOTAL', 'KASIR', 'CHANGE', 'KEMBALIAN', 'TUNAI',
    'CASH', 'DEBIT', 'KARTU', 'TERIMA KASIH', 'NPWP', 'STRUK', 'HARGA JUAL', 'PPN', 'TAX',
  ];

  for (const line of lines) {
    const upper = line.toUpperCase();
    if (skipWords.some((w) => upper.includes(w))) continue;

    // Pattern: Item name followed by or near a price
    const match = line.match(/^([A-Za-z0-9\s&/.%+-]{3,35})\s+([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]{4,7})$/);
    if (match) {
      const name = match[1].trim();
      const price = cleanRawNumber(match[2]);
      if (price > 0 && price < 10000000 && name.length >= 3) {
        items.push({ name, price });
      }
    }
  }

  return items.slice(0, 10); // Return up to top 10 items
}
