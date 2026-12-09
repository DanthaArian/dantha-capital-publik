// Format number into Indonesian Rupiah (e.g., 50000 -> "Rp 50.000")
export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

// Format number with dots as thousands separator (e.g., 50000 -> "50.000")
export function formatNumberWithDots(value: number | string): string {
  if (value === undefined || value === null || value === '') return '';
  const num = typeof value === 'number' ? value : parseInt(value.toString().replace(/\D/g, ''), 10);
  if (isNaN(num)) return '';
  return num.toLocaleString('id-ID');
}

export function formatNumberWithDotsAndCursor(
  value: string,
  cursorPosition: number,
): { value: string; cursorPosition: number } {
  const formatted = formatNumberWithDots(value);
  const digitsBeforeCursor = value.slice(0, cursorPosition).replace(/\D/g, '').length;
  if (digitsBeforeCursor === 0) return { value: formatted, cursorPosition: 0 };

  let digitsSeen = 0;
  for (let index = 0; index < formatted.length; index += 1) {
    if (/\d/.test(formatted[index])) digitsSeen += 1;
    if (digitsSeen === digitsBeforeCursor) {
      return { value: formatted, cursorPosition: index + 1 };
    }
  }

  return { value: formatted, cursorPosition: formatted.length };
}

// Parse string with formatting back to pure number (e.g., "Rp 50.000" -> 50000)
export function parseRupiahInput(value: string): number {
  const cleaned = value.replace(/[^\d]/g, '');
  const parsed = parseInt(cleaned, 10);
  return isNaN(parsed) ? 0 : parsed;
}

// Format date into Indonesian readable format (e.g., "2026-09-27" -> "27 Sep 2026")
export function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const [year, month, day] = dateStr.split('-').map(Number);
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)
      || month < 1 || month > 12 || day < 1 || day > new Date(year, month, 0).getDate()) return dateStr;
    const date = new Date(year, month - 1, day);
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return dateStr;
  }
}

export function formatDateRange(start: string, end: string): string {
  return `${formatIndonesianDate(start)} – ${formatIndonesianDate(end)}`;
}

// Get today's date in YYYY-MM-DD
export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Get current time in HH:mm
export function getCurrentTimeString(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

// Generate simple unique ID
export function generateId(): string {
  return 'tx_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 7);
}

// Compact Rupiah formatting for Calendar Badges and compact widgets (e.g. 1.000.000 -> "1 jt", 200.000 -> "200 rb")
export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '');
    return `${val} M`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${val} jt`;
  }
  if (abs >= 1_000) {
    const val = Math.round(abs / 1_000);
    return `${val} rb`;
  }
  return abs.toLocaleString('id-ID');
}

export const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function getMonthName(monthIndex: number): string {
  return INDONESIAN_MONTHS[monthIndex] || '';
}

export function formatMonthYear(year: number, month: number): string {
  return `${INDONESIAN_MONTHS[month - 1]} ${year}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}
