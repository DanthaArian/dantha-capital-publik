import { Transaction } from '../types';
import { formatRupiah, formatIndonesianDate } from './formatters';
import { getCategoryById } from './categories';

function downloadFile(filename: string, content: BlobPart, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function escapeCsvCell(value: string | number): string {
  const text = String(value);
  const safeText = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

const paymentMethodLabels: Record<Transaction['paymentMethod'], string> = {
  cash: 'Tunai',
  qris: 'QRIS',
  bank_transfer: 'Transfer bank',
  debit_card: 'Kartu debit',
  credit_card: 'Kartu kredit',
};

const bucketLabels: Record<Transaction['bucket_type'], string> = {
  OPERATIONAL: 'Operasional',
  EMERGENCY: 'Dana Darurat',
  INVESTMENT: 'Investasi',
};

export function exportTransactionsToCSV(transactions: Transaction[], filename: string): void {
  const headers = [
    'Tanggal',
    'Waktu',
    'Kategori',
    'Tipe (Pemasukan/Pengeluaran)',
    'Nominal (IDR)',
    'Metode/Kantong',
    'Catatan',
  ];
  const rows = transactions.map((transaction) => {
    const typeLabel = transaction.category === 'transfer'
      ? `Transfer ${transaction.type === 'income' ? 'Masuk' : 'Keluar'}`
      : transaction.type === 'income' ? 'Pemasukan' : 'Pengeluaran';
    const notes = [transaction.title, transaction.notes].filter(Boolean).join(' — ');
    const method = paymentMethodLabels[transaction.paymentMethod] || transaction.paymentMethod;
    const bucket = bucketLabels[transaction.bucket_type || 'OPERATIONAL'];

    return [
      transaction.date,
      transaction.time || '',
      getCategoryById(transaction.category).name,
      typeLabel,
      transaction.amount,
      `${method} / ${bucket}`,
      notes,
    ].map(escapeCsvCell).join(',');
  });

  const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
  downloadFile(filename, csvContent, 'text/csv;charset=utf-8;');
}

export function exportTransactionsToJSON(transactions: Transaction[], filename: string): void {
  downloadFile(filename, JSON.stringify(transactions, null, 2), 'application/json;charset=utf-8;');
}

export function printFinancialReport(
  transactions: Transaction[],
  totalIncome: number,
  totalExpense: number,
  monthLabel?: string,
): void {
  const netBalance = totalIncome - totalExpense;
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const html = `
    <!DOCTYPE html>
    <html lang="id">
      <head>
        <title>Laporan Pemasukan & Pengeluaran</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 30px; color: #1e293b; }
          h1 { margin-bottom: 5px; color: #0f172a; }
          .subtitle { color: #64748b; margin-bottom: 25px; font-size: 14px; }
          .summary-grid { display: flex; gap: 20px; margin-bottom: 30px; }
          .summary-card { flex: 1; padding: 15px; border-radius: 8px; background: #f8fafc; border: 1px solid #e2e8f0; }
          .summary-title { font-size: 12px; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }
          .summary-value { font-size: 20px; font-weight: bold; margin-top: 5px; }
          .income { color: #16a34a; }
          .expense { color: #dc2626; }
          .balance { color: #2563eb; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 13px; }
          th { background: #f1f5f9; text-align: left; padding: 10px; border-bottom: 2px solid #cbd5e1; }
          td { padding: 10px; border-bottom: 1px solid #e2e8f0; }
          .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; }
          .badge-inc { background: #dcfce7; color: #15803d; }
          .badge-exp { background: #fee2e2; color: #b91c1c; }
        </style>
      </head>
      <body>
        <h1>Laporan Keuangan & Rekap Struk</h1>
        <div class="subtitle">${monthLabel ? `Periode: ${monthLabel}` : `Dicetak pada: ${new Date().toLocaleDateString('id-ID', { dateStyle: 'full' })}`}</div>

        <div class="summary-grid">
          <div class="summary-card">
            <div class="summary-title">Total Pemasukan</div>
            <div class="summary-value income">${formatRupiah(totalIncome)}</div>
          </div>
          <div class="summary-card">
            <div class="summary-title">Total Pengeluaran</div>
            <div class="summary-value expense">${formatRupiah(totalExpense)}</div>
          </div>
          <div class="summary-card">
            <div class="summary-title">Saldo Bersih</div>
            <div class="summary-value balance">${formatRupiah(netBalance)}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Judul / Merchant</th>
              <th>Kategori</th>
              <th>Tipe</th>
              <th>Metode</th>
              <th style="text-align: right;">Nominal</th>
            </tr>
          </thead>
          <tbody>
            ${transactions
              .map((t) => {
                const cat = getCategoryById(t.category);
                const isInc = t.type === 'income';
                const isTransfer = t.category === 'transfer';
                return `
                <tr>
                  <td>${formatIndonesianDate(t.date)}</td>
                  <td><strong>${t.title}</strong>${t.notes ? `<br><small style="color:#64748b;">${t.notes}</small>` : ''}</td>
                  <td>${cat.name}</td>
                  <td><span class="badge ${isTransfer ? '' : isInc ? 'badge-inc' : 'badge-exp'}">${isTransfer ? `Transfer ${isInc ? 'Masuk' : 'Keluar'}` : isInc ? 'Pemasukan' : 'Pengeluaran'}</span></td>
                  <td>${t.paymentMethod.toUpperCase()}</td>
                  <td style="text-align: right; font-weight: bold; color: ${isTransfer ? '#64748b' : isInc ? '#16a34a' : '#dc2626'}">
                    ${isInc ? '+' : '-'} ${formatRupiah(t.amount)}
                  </td>
                </tr>
              `;
              })
              .join('')}
          </tbody>
        </table>
      </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 250);
}
