import { ReceiptScanResult, PaymentMethod } from '../types';
import { getTodayDateString } from './formatters';

export async function parseReceiptWithGemini(
  base64Image: string,
  apiKey: string
): Promise<ReceiptScanResult> {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('API Key Google Gemini belum diatur.');
  }

  // Clean data url prefix if present (e.g. data:image/jpeg;base64,...)
  let mimeType = 'image/jpeg';
  let cleanBase64 = base64Image;

  if (base64Image.startsWith('data:')) {
    const parts = base64Image.split(',');
    const mimeMatch = parts[0].match(/:(.*?);/);
    if (mimeMatch) {
      mimeType = mimeMatch[1];
    }
    cleanBase64 = parts[1];
  }

  const prompt = `
Anda adalah asisten AI pembaca struk belanja dan nota di Indonesia.
Analisis foto struk berikut dan ekstrak informasinya dalam format JSON murni tanpa markdown/penjelasan tambahan.
Schema JSON yang wajib dihasilkan:
{
  "merchantName": "Nama toko / restoran / minimarket",
  "totalAmount": 150000,
  "date": "YYYY-MM-DD",
  "detectedCategory": "food | groceries | transport | bills | health | entertainment | shopping | education | other",
  "paymentMethod": "cash | qris | bank_transfer | debit_card | credit_card",
  "items": [
    { "name": "Nama Produk/Barang", "price": 15000, "qty": 1 }
  ]
}
Catatan:
- Pastikan totalAmount adalah angka murni (misal 50000, bukan string "Rp 50.000").
- Jika tanggal tidak terbaca, gunakan tanggal hari ini "${getTodayDateString()}".
- Jika nama merchant tidak terbaca, gunakan "Toko / Resto".
`;

  const requestBody = {
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType,
              data: cleanBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
    },
  };

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey.trim()}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const errorMsg = errorData.error?.message || `HTTP ${response.status}: Gagal memproses gambar dengan Gemini`;
    throw new Error(errorMsg);
  }

  const data = await response.json();
  const textOutput = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!textOutput) {
    throw new Error('Tidak ada respon teks dari model AI');
  }

  try {
    const parsed = JSON.parse(textOutput);
    return {
      merchantName: parsed.merchantName || 'Toko / Resto',
      totalAmount: typeof parsed.totalAmount === 'number' ? parsed.totalAmount : 0,
      date: parsed.date || getTodayDateString(),
      detectedCategory: parsed.detectedCategory || 'groceries',
      paymentMethod: (parsed.paymentMethod as PaymentMethod) || 'cash',
      items: Array.isArray(parsed.items) ? parsed.items : [],
      rawText: textOutput,
      confidence: 98,
    };
  } catch (err) {
    console.error('Failed to parse Gemini JSON output:', textOutput, err);
    throw new Error('Gagal mengonversi jawaban AI ke data terstruktur');
  }
}
