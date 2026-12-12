import { GoogleGenAI, Type, type Part } from '@google/genai';

export interface ApiRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

export interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): unknown;
}

const MODEL_ID = 'gemini-4-hydrogen';
const FALLBACK_MODEL_ID = 'gemini-3.5-flash-lite';

const ALLOWED_CHANNELS = new Set([
  'logo',
  'photo',
  'poster',
  'instagram-feed',
  'website',
  'packaging',
  'other',
]);

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

const MAX_BASE64_LENGTH = 14 * 1024 * 1024; // ~10 MB raw binary

function parseRequestBody(rawBody: unknown): Record<string, unknown> {
  if (!rawBody) return {};
  if (typeof rawBody === 'string') {
    try {
      const parsed = JSON.parse(rawBody);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof rawBody === 'object') {
    return rawBody as Record<string, unknown>;
  }
  return {};
}

function getEnvVar(name: string): string {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[name] || '';
}

function getSanitizedApiKey(): string {
  const raw = getEnvVar('GEMINI_API_KEY') || getEnvVar('GOOGLE_API_KEY') || '';
  const cleaned = raw.trim().replace(/^["']+|["']+$/g, '').trim();
  if (!cleaned || cleaned === 'MY_GEMINI_API_KEY') return '';
  return cleaned;
}

function getAiClient(): GoogleGenAI {
  const apiKey = getSanitizedApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function extractErrorInfo(err: unknown): { code?: number; statusText: string; message: string } {
  const errObj = err && typeof err === 'object' ? (err as Record<string, unknown>) : null;
  let code: number | undefined =
    typeof errObj?.status === 'number'
      ? errObj.status
      : typeof errObj?.code === 'number'
        ? errObj.code
        : undefined;
  let statusText = typeof errObj?.status === 'string' ? errObj.status : '';
  let message = err instanceof Error ? err.message : typeof err === 'string' ? err : '';

  const trimmed = message.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { code?: number; status?: string; message?: string };
        code?: number;
        status?: string;
        message?: string;
      };
      const inner = parsed.error || parsed;
      if (typeof inner.code === 'number') code = inner.code;
      if (typeof inner.status === 'string') statusText = inner.status;
      if (typeof inner.message === 'string') message = inner.message;
    } catch {
      // Keep original message if not valid JSON
    }
  }

  return { code, statusText, message };
}

function isTransientModelError(err: unknown): boolean {
  const { code, statusText, message } = extractErrorInfo(err);
  if (code === 429 || code === 500 || code === 502 || code === 503 || code === 504) {
    return true;
  }
  const combined = `${statusText} ${message}`;
  return /503|unavailable|high demand|overloaded|429|resource_exhausted|rate limit|quota|500|\binternal\b|502|504|etimedout|econnreset|fetch failed/i.test(
    combined
  );
}

type GenerateContentParams = Parameters<GoogleGenAI['models']['generateContent']>[0];
type GenerateContentResult = Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>;

async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: GenerateContentParams
): Promise<GenerateContentResult> {
  const primaryModel = params.model || MODEL_ID;
  const attempts: Array<{ model: string; delayMs: number }> = [
    { model: primaryModel, delayMs: 0 },
    { model: primaryModel, delayMs: 1000 },
  ];

  if (FALLBACK_MODEL_ID && FALLBACK_MODEL_ID !== primaryModel) {
    attempts.push(
      { model: FALLBACK_MODEL_ID, delayMs: 1200 },
      { model: FALLBACK_MODEL_ID, delayMs: 1800 }
    );
  }

  let lastError: unknown;
  let lastTransientError: unknown;

  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }

    try {
      return await ai.models.generateContent({
        ...params,
        model: attempt.model,
      });
    } catch (err: unknown) {
      lastError = err;
      if (isTransientModelError(err)) {
        lastTransientError = err;
        continue;
      }
      if (attempt.model !== primaryModel && lastTransientError) {
        throw lastTransientError;
      }
      throw err;
    }
  }

  throw lastTransientError || lastError;
}

function formatFriendlyServerError(
  err: unknown,
  fallbackMessage: string
): { status: number; message: string } {
  const { code, statusText, message } = extractErrorInfo(err);
  const combined = `${statusText} ${message}`;

  if (code === 503 || /503|unavailable|high demand|overloaded/i.test(combined)) {
    return {
      status: 503,
      message:
        'Server analisa sedang mengalami lonjakan trafik sementara. Sistem sudah mencoba ulang otomatis namun antrean masih padat — silakan tunggu beberapa detik lalu coba lagi.',
    };
  }

  if (code === 429 || /429|resource_exhausted|rate limit|quota/i.test(combined)) {
    return {
      status: 429,
      message:
        'Batas permintaan sementara sedang tercapai. Tunggu beberapa saat lalu coba jalankan ulang.',
    };
  }

  if (
    code === 500 ||
    code === 502 ||
    code === 504 ||
    /500|\binternal\b|502|504|etimedout|econnreset|fetch failed/i.test(combined)
  ) {
    return {
      status: 503,
      message:
        'Koneksi ke layanan pemrosesan sedang terganggu sementara. Silakan coba beberapa saat lagi.',
    };
  }

  if (/belum dikonfigurasi/i.test(combined)) {
    return {
      status: 500,
      message:
        'Variabel GEMINI_API_KEY belum terdeteksi di server. Pastikan sudah diisi di Environment Variables lalu lakukan Redeploy.',
    };
  }

  if (/reported as leaked|leaked/i.test(combined)) {
    return {
      status: 403,
      message:
        'GEMINI_API_KEY diblokir oleh Google karena pernah terdeteksi bocor. Buat kunci baru, ganti di Environment Variables Vercel, lalu Redeploy.',
    };
  }

  if (/referer|referrer|requests from referer/i.test(combined)) {
    return {
      status: 403,
      message:
        'GEMINI_API_KEY memiliki batasan HTTP Referrer (khusus browser) sehingga ditolak oleh server. Hapus batasan referrer atau buat kunci baru tanpa batasan situs, lalu Redeploy.',
    };
  }

  if (
    code === 401 ||
    /api[_ ]?key[_ ]?invalid|api key not valid|api key expired|unauthenticated/i.test(combined)
  ) {
    return {
      status: 401,
      message:
        'GEMINI_API_KEY tidak valid atau sudah kedaluwarsa. Periksa ulang nilainya di Environment Variables Vercel (tanpa tanda kutip/spasi) atau buat kunci baru lalu Redeploy.',
    };
  }

  if (code === 403 || /permission_denied|unauthorized/i.test(combined)) {
    return {
      status: 403,
      message:
        'Akses ditolak (403) oleh layanan Google untuk GEMINI_API_KEY yang terpasang. Pastikan kunci masih aktif, tidak dibatasi referrer/IP, dan Generative Language API aktif pada proyek Google Cloud Anda.',
    };
  }

  if (code === 404 || /not_found|is not found for api version/i.test(combined)) {
    return {
      status: 502,
      message:
        'Model pemrosesan tidak tersedia untuk GEMINI_API_KEY yang digunakan pada server ini. Perbarui kunci layanan atau periksa izin akses model pada akun Google Anda.',
    };
  }

  const rawOriginal = err instanceof Error ? err.message.trim() : '';
  if (!rawOriginal || rawOriginal.startsWith('{') || rawOriginal.includes('"error"')) {
    return { status: 500, message: fallbackMessage };
  }

  return { status: 400, message: rawOriginal };
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal' ||
    lower === 'metadata'
  ) {
    return true;
  }

  // IPv4 private, loopback, link-local, metadata
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  // IPv6 unique local & link-local
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
    return true;
  }

  return false;
}

function validatePublicHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error('Format URL website tidak valid.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('URL harus menggunakan protokol http:// atau https://.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL tidak boleh menyertakan kredensial.');
  }
  if (!parsed.hostname || !parsed.hostname.includes('.') || isPrivateOrBlockedHost(parsed.hostname)) {
    throw new Error('URL lokal atau jaringan internal tidak diizinkan untuk analisa.');
  }
  return parsed.toString();
}

function validateBase64Attachment(
  base64: unknown,
  mimeType: unknown,
  label: string
): { data: string; mimeType: string } | null {
  if (!base64 || typeof base64 !== 'string') return null;
  const clean = base64.replace(/^data:[^;]+;base64,/, '').trim();
  if (!clean) return null;
  if (clean.length > MAX_BASE64_LENGTH) {
    throw new Error(`Ukuran file ${label} terlalu besar (maksimal 10 MB).`);
  }
  const cleanMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : '';
  if (!ALLOWED_MIME_TYPES.has(cleanMime)) {
    throw new Error(
      `Format file ${label} tidak didukung (${cleanMime || 'kosong'}). Gunakan PNG, JPG, WEBP, atau PDF.`
    );
  }
  return { data: clean, mimeType: cleanMime };
}

function clampScore(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

const CHANNEL_GUIDANCE: Record<string, string> = {
  logo: 'Fokus pada proporsi logogram/logotype, keterbacaan pada skala kecil, kesesuaian warna dengan palet brand, karakter bentuk ikon, dan kesan kepribadian brand.',
  photo:
    'Fokus pada pencahayaan, color grading, kesesuaian latar/properti dengan arah fotografi Brand Brain, ketajaman fokus produk, dan harmoni nuansa emosional.',
  poster:
    'Fokus pada hierarki tipografi, kontras teks, penempatan logo, kepatuhan palet warna, kekuatan pesan/CTA, dan kepadatan tata letak.',
  'instagram-feed':
    'Fokus pada kohesi visual antar-postingan di grid, konsistensi tone warna & font, keseimbangan konten, daya tarik visual untuk target audiens, serta kesesuaian caption dengan Tone of Voice.',
  website:
    'Fokus pada kejelasan value proposition di above-the-fold, konsistensi warna/tipografi UI, kredibilitas pesan, keterbacaan CTA, serta kesesuaian keseluruhan pengalaman halaman dengan Brand Brain.',
  packaging:
    'Fokus pada daya tarik rak (shelf impact), keterbacaan nama merek & varian, keselarasan palet warna/finishing, hierarki informasi produk, dan konsistensi karakter brand.',
  other:
    'Fokus pada keselarasan visual, konsistensi identitas, kejelasan komunikasi, dan kecocokan dengan karakter serta audiens Brand Brain.',
};

// 0. Health check
export async function handleHealth(_req: ApiRequest, res: ApiResponse): Promise<void> {
  const configured = Boolean(getSanitizedApiKey());
  res.status(200).json({ ok: true, aiConfigured: configured });
}

// 1. Auto-Extract Client Brand Brain + Packaging & Visual Value Proposition
export async function handleExtractBrandBrain(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    const body = parseRequestBody(req.body);
    const brandName =
      typeof body.brandName === 'string' ? body.brandName.trim().slice(0, 120) : 'Brand Klien';
    const category = typeof body.category === 'string' ? body.category.trim().slice(0, 120) : '';
    const rawText = typeof body.rawText === 'string' ? body.rawText.trim().slice(0, 16000) : '';
    const rawWebsiteUrl = typeof body.websiteUrl === 'string' ? body.websiteUrl.trim() : '';
    const briefContext =
      body.briefContext && typeof body.briefContext === 'object'
        ? (body.briefContext as Record<string, unknown>)
        : null;

    const rawPdfFile =
      body.pdfFile && typeof body.pdfFile === 'object'
        ? (body.pdfFile as Record<string, unknown>)
        : null;
    const pdfAttachment = rawPdfFile
      ? validateBase64Attachment(rawPdfFile.base64, rawPdfFile.mimeType, 'dokumen PDF')
      : null;
    if (pdfAttachment && pdfAttachment.mimeType !== 'application/pdf') {
      res.status(400).json({
        ok: false,
        error: 'Slot dokumen strategi hanya menerima file berformat PDF.',
      });
      return;
    }
    const pdfName =
      rawPdfFile && typeof rawPdfFile.name === 'string'
        ? rawPdfFile.name.trim().slice(0, 120)
        : '';

    const rawVisualFiles = Array.isArray(body.visualFiles) ? body.visualFiles.slice(0, 3) : [];
    const visualAttachments: Array<{ data: string; mimeType: string; name: string }> = [];
    for (let i = 0; i < rawVisualFiles.length; i += 1) {
      const item = rawVisualFiles[i];
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const validated = validateBase64Attachment(
        rec.base64,
        rec.mimeType,
        `gambar referensi visual #${i + 1}`
      );
      if (validated) {
        if (!validated.mimeType.startsWith('image/')) {
          res.status(400).json({
            ok: false,
            error: `Slot referensi visual #${i + 1} hanya menerima gambar PNG, JPG, atau WEBP.`,
          });
          return;
        }
        visualAttachments.push({
          ...validated,
          name: typeof rec.name === 'string' ? rec.name.trim().slice(0, 120) : '',
        });
      }
    }

    // Legacy single-file compatibility fallback
    const legacyAttachment =
      !pdfAttachment && visualAttachments.length === 0
        ? validateBase64Attachment(body.fileBase64, body.fileMimeType, 'dokumen/gambar')
        : null;

    const totalBase64Chars =
      (pdfAttachment?.data.length || 0) +
      visualAttachments.reduce((sum, item) => sum + item.data.length, 0) +
      (legacyAttachment?.data.length || 0);
    if (totalBase64Chars > MAX_BASE64_LENGTH * 1.3) {
      res.status(413).json({
        ok: false,
        error: 'Total ukuran seluruh lampiran terlalu besar. Perkecil ukuran PDF atau kurangi jumlah gambar lalu coba lagi.',
      });
      return;
    }

    const hasAnyAttachment = Boolean(
      pdfAttachment || visualAttachments.length > 0 || legacyAttachment
    );

    let validatedUrl = '';
    if (rawWebsiteUrl) {
      validatedUrl = validatePublicHttpUrl(rawWebsiteUrl);
    }

    const briefSpec =
      briefContext?.packagingSpec && typeof briefContext.packagingSpec === 'object'
        ? (briefContext.packagingSpec as Record<string, unknown>)
        : null;

    const briefContextSummary = briefContext
      ? [
          briefContext.clientName ? `Klien: ${String(briefContext.clientName)}` : '',
          briefContext.notes ? `Catatan Brief: ${String(briefContext.notes)}` : '',
          Array.isArray(briefContext.lookfeel) && briefContext.lookfeel.length > 0
            ? `Look & Feel: ${briefContext.lookfeel.map(String).join(', ')}`
            : '',
          briefContext.captionStyle ? `Gaya Caption Brief: ${String(briefContext.captionStyle)}` : '',
          briefContext.targetMarketEconomy || briefContext.targetMarketAge
            ? `Target Pasar Brief: ${String(briefContext.targetMarketEconomy || '-')} / ${String(briefContext.targetMarketAge || '-')}`
            : '',
          briefSpec?.productName ? `Nama Produk: ${String(briefSpec.productName)}` : '',
          briefSpec?.tagline ? `Tagline Brief: ${String(briefSpec.tagline)}` : '',
          briefSpec?.netto ? `Netto Resmi: ${String(briefSpec.netto)}` : '',
          briefSpec?.ingredients ? `Komposisi Resmi: ${String(briefSpec.ingredients)}` : '',
          briefSpec?.nutritionFacts ? `Takaran / Nilai Gizi: ${String(briefSpec.nutritionFacts)}` : '',
          briefSpec?.bpomNumber ? `BPOM Resmi: ${String(briefSpec.bpomNumber)}` : '',
          briefSpec?.pirtNumber ? `P-IRT Resmi: ${String(briefSpec.pirtNumber)}` : '',
          briefSpec?.halalNumber ? `Halal Resmi: ${String(briefSpec.halalNumber)}` : '',
          briefSpec?.priceRange ? `Kisaran Harga: ${String(briefSpec.priceRange)}` : '',
          briefSpec?.packagingType ? `Jenis Kemasan: ${String(briefSpec.packagingType)}` : '',
          briefSpec?.targetMarketDesc
            ? `Deskripsi Target Pasar: ${String(briefSpec.targetMarketDesc)}`
            : '',
        ]
          .filter(Boolean)
          .join('\n')
      : '';

    if (!rawText && !validatedUrl && !hasAnyAttachment && !briefContextSummary) {
      res.status(400).json({
        ok: false,
        error:
          'Masukkan minimal satu sumber: Brief aktif, URL website, teks profil/catatan, dokumen PDF, atau gambar referensi visual.',
      });
      return;
    }

    const ai = getAiClient();

    // Step 1 (optional): Gather website context via urlContext tool
    let websiteContextSummary = '';
    if (validatedUrl) {
      const webResp = await generateContentWithRetry(ai, {
        model: MODEL_ID,
        contents: [
          `Pelajari halaman website berikut secara menyeluruh untuk menyusun Brand Brain dan Value Proposition kemasan klien "${brandName}": ${validatedUrl}`,
          'Rangkum fakta konkret yang terlihat: ringkasan produk/bisnis, varian ukuran/SKU (retail, hampers, atau B2B/curah), keunggulan teknis/bahan nyata, harga/nilai rasional, nomor izin resmi (BPOM/PIRT/Halal jika tertulis — jangan mengarang), cara pakai/takaran, target audiens, tone of voice, serta warna & gaya visual.',
        ].join('\n'),
        config: {
          tools: [{ urlContext: {} }],
        },
      });
      websiteContextSummary = (webResp.text || '').trim();
    }

    // Step 2: Structured Brand Brain + Packaging & Visual Value Proposition extraction
    const parts: Part[] = [];
    if (pdfAttachment) {
      parts.push({
        text: `SUMBER 1 — DOKUMEN BRANDBOOK / PROFIL USAHA (PDF${pdfName ? `: ${pdfName}` : ''}). Gunakan dokumen ini sebagai acuan utama untuk profil merek, USP, nilai inti, target audiens, pemisahan segmen SKU, daftar harga, nomor izin resmi (BPOM/P-IRT/Halal), cara pakai terukur, dan tone of voice:`,
      });
      parts.push({
        inlineData: {
          data: pdfAttachment.data,
          mimeType: pdfAttachment.mimeType,
        },
      });
    }

    visualAttachments.forEach((img, idx) => {
      parts.push({
        text: `SUMBER VISUAL ${idx + 1} — REFERENSI VISUAL NYATA (POSTER / KEMASAN / SCREENSHOT FEED${img.name ? `: ${img.name}` : ''}). Gunakan gambar ini sebagai acuan utama untuk mengekstrak 4–5 kode warna HEX dominan aktual, tipografi display & body, gaya fotografi/pencahayaan, proporsi logo, dan aturan gaya visual nyata di lapangan:`,
      });
      parts.push({
        inlineData: {
          data: img.data,
          mimeType: img.mimeType,
        },
      });
    });

    if (legacyAttachment) {
      parts.push({
        inlineData: {
          data: legacyAttachment.data,
          mimeType: legacyAttachment.mimeType,
        },
      });
    }

    const attachmentStrategyNote =
      pdfAttachment && visualAttachments.length > 0
        ? `\n=== INTEGRASI MULTI-SUMBER (PDF + ${visualAttachments.length} GAMBAR VISUAL) ===\nGabungkan kedua sumber secara saling melengkapi: ambil strategi merek, USP, target pasar, segmen SKU, harga, legalitas, dan tone of voice terutama dari DOKUMEN PDF; ambil palet warna HEX aktual, karakter tipografi display/body, gaya fotografi/pencahayaan, dan aturan gaya visual terutama dari GAMBAR REFERENSI VISUAL NYATA. Jika ada perbedaan antara panduan lama di PDF dan tampilan visual terbaru pada gambar, utamakan fakta visual terbaru untuk palet warna & arah foto lalu catat perbedaannya di knowledgeSummary.`
        : pdfAttachment
          ? '\n=== LAMPIRAN DOKUMEN PDF ===\nEkstrak strategi, profil usaha, varian SKU, legalitas, tone of voice, serta elemen visual yang tercantum pada dokumen PDF di atas.'
          : visualAttachments.length > 0
            ? `\n=== LAMPIRAN ${visualAttachments.length} GAMBAR REFERENSI VISUAL ===\nEkstrak palet warna HEX dominan aktual, tipografi, arah fotografi/pencahayaan, karakter logo, gaya visual, serta teks/klaim produk yang tampak langsung pada gambar di atas.`
            : legacyAttachment
              ? '\n=== LAMPIRAN VISUAL / DOKUMEN ===\nAnalisis juga elemen visual, warna HEX dominan, tipografi, gaya foto, logo, serta teks kemasan/poster dari lampiran di atas.'
              : '';

    parts.push({
      text: [
        `Kamu adalah Senior Brand Strategist, Packaging Copywriter, & Art Director khusus produksi Identitas Visual, Kemasan Depan/Belakang, Set Kemasan/Poster Lineup, dan Photo Studio.`,
        `Fokus mutlak: identitas visual, kemasan, dan silent selling (BUKAN artikel blog SEO).`,
        `Ekstrak dan susun profil Brand Brain + blok "Packaging & Visual Value Proposition" dalam Bahasa Indonesia yang tajam, konkret, dan langsung siap diterapkan ke Moodboard dan Studio Kemasan.`,
        '',
        `Nama Brand: ${brandName}`,
        category ? `Kategori: ${category}` : '',
        validatedUrl ? `URL Website: ${validatedUrl}` : '',
        briefContextSummary ? `\n=== DATA BRIEF & LEGALITAS PROYEK ===\n${briefContextSummary}` : '',
        websiteContextSummary ? `\n=== HASIL ANALISA WEBSITE ===\n${websiteContextSummary}` : '',
        rawText ? `\n=== TEKS / CATATAN BRANDBOOK ===\n${rawText}` : '',
        attachmentStrategyNote,
        '',
        'ATURAN KETAT EKSTRAKSI PACKAGING & VISUAL VALUE PROPOSITION:',
        '1. Pemisahan Target Segmen Kemasan (1 Varian/Kemasan = 1 Fokus Pembeli):',
        '   - Bedakan secara tegas arahan teks & fokus visual untuk: (a) retail (pemakai harian / ukuran coba / rumah tangga), (b) giftHampers (kado / hampers), dan (c) b2bWholesale (jerigen / curah / kafe / grosir).',
        '2. Formula 1 Kalimat VP & Hirarki Panel Depan (Front-of-Pack — 3 Detik Pertama):',
        '   - primaryHook (WAJIB 3–6 kata): pembeda nyata yang lolos Uji "Lalu Kenapa?". DILARANG KERAS memakai klise kosong seperti "Terbaik", "Berkualitas", "Pilihan Tepat", "Untuk Anda". Contoh tajam: "100% Sari Apel Tanpa Air · Asam Lembut" atau "Raw Forest Honey · Panen Tunggal Hutan Tropis".',
        '   - technicalProof: bukti teknis / bahan / proses singkat (contoh: "Raw & Unpasteurized · With The Mother").',
        '   - trustBadgeSlots: cantumkan nomor BPOM/PIRT/Halal yang BENAR-BENAR ada pada data klien. Jika data tidak diberikan, WAJIB tulis label "[Wajib Verifikasi Klien]" dan JANGAN PERNAH mengarang nomor izin.',
        '   - netWeightSlot: netto/berat bersih yang jelas (atau tulis "Netto: [Wajib Verifikasi Klien]" jika belum ada).',
        '3. Blok Panel Belakang & Kepatuhan Klaim (Back-of-Pack & Etika):',
        '   - measuredUsageSteps: poin cara pakai/saji TERUKUR dengan takaran pasti (mis. "Campurkan 1 sdm (15 ml) ke 200 ml air hangat/dingin", bukan instruksi kabur "campurkan sedikit"). Jika takaran klien belum jelas, beri tanda "[Wajib Verifikasi Klien]".',
        '   - ethicsDisclaimer: wajib mencegah overclaim medis ("obat", "menyembuhkan penyakit") khusus produk F&B/herbal/kesehatan, serta memberi panduan aman konsumsi/perawatan.',
        '   - verificationFlags: daftarkan semua data penting yang belum diberikan klien dengan akhiran "[Wajib Verifikasi Klien]".',
        '4. Warna: berikan 4–5 kode HEX valid 6 digit (mis. #2F3B25) yang benar-benar sesuai identitas warna nyata pada gambar/dokumen brand.',
      ]
        .filter(Boolean)
        .join('\n'),
    });

    const response = await generateContentWithRetry(ai, {
      model: MODEL_ID,
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            profileMode: {
              type: Type.STRING,
              enum: ['business', 'personal', 'community'],
            },
            brandSummary: { type: Type.STRING },
            tagline: { type: Type.STRING },
            usp: { type: Type.STRING },
            brandPromise: { type: Type.STRING },
            coreValues: { type: Type.ARRAY, items: { type: Type.STRING } },
            targetAudience: { type: Type.STRING },
            audiencePainPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
            competitors: { type: Type.ARRAY, items: { type: Type.STRING } },
            marketDifferentiator: { type: Type.STRING },
            toneOfVoice: { type: Type.STRING },
            doUseWords: { type: Type.ARRAY, items: { type: Type.STRING } },
            avoidWords: { type: Type.ARRAY, items: { type: Type.STRING } },
            samplePhrases: { type: Type.ARRAY, items: { type: Type.STRING } },
            visualStyleRules: { type: Type.STRING },
            photographyDirection: { type: Type.STRING },
            visualDonts: { type: Type.ARRAY, items: { type: Type.STRING } },
            primaryColors: { type: Type.ARRAY, items: { type: Type.STRING } },
            typographyDisplay: { type: Type.STRING },
            typographyBody: { type: Type.STRING },
            instagramHandle: { type: Type.STRING },
            knowledgeSummary: { type: Type.STRING },
            packagingVP: {
              type: Type.OBJECT,
              properties: {
                segments: {
                  type: Type.OBJECT,
                  properties: {
                    retail: { type: Type.STRING },
                    giftHampers: { type: Type.STRING },
                    b2bWholesale: { type: Type.STRING },
                  },
                  required: ['retail', 'giftHampers', 'b2bWholesale'],
                },
                vpOneLiner: { type: Type.STRING },
                frontOfPack: {
                  type: Type.OBJECT,
                  properties: {
                    primaryHook: { type: Type.STRING },
                    technicalProof: { type: Type.STRING },
                    trustBadgeSlots: { type: Type.ARRAY, items: { type: Type.STRING } },
                    netWeightSlot: { type: Type.STRING },
                  },
                  required: ['primaryHook', 'technicalProof', 'trustBadgeSlots', 'netWeightSlot'],
                },
                backOfPack: {
                  type: Type.OBJECT,
                  properties: {
                    measuredUsageSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
                    ethicsDisclaimer: { type: Type.STRING },
                    verificationFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['measuredUsageSteps', 'ethicsDisclaimer', 'verificationFlags'],
                },
              },
              required: ['segments', 'vpOneLiner', 'frontOfPack', 'backOfPack'],
            },
          },
          required: [
            'profileMode',
            'brandSummary',
            'tagline',
            'usp',
            'brandPromise',
            'coreValues',
            'targetAudience',
            'audiencePainPoints',
            'marketDifferentiator',
            'toneOfVoice',
            'doUseWords',
            'avoidWords',
            'samplePhrases',
            'visualStyleRules',
            'photographyDirection',
            'visualDonts',
            'primaryColors',
            'packagingVP',
          ],
        },
      },
    });

    const rawJson = (response.text || '').trim();
    if (!rawJson) {
      throw new Error('Model tidak mengembalikan hasil ekstraksi.');
    }

    const extracted = JSON.parse(rawJson) as Record<string, unknown>;
    res.status(200).json({
      ok: true,
      extracted: {
        ...extracted,
        websiteUrl: validatedUrl || undefined,
      },
    });
  } catch (err: unknown) {
    const { status, message } = formatFriendlyServerError(err, 'Gagal mengekstrak Brand Brain.');
    res.status(status).json({ ok: false, error: message });
  }
}

// 2. Visual & Multi-Channel Brand Audit — DUAL SCORING (Visual Identity + Silent Selling & VP Tests)
export async function handleAnalyzeBrandAudit(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    const body = parseRequestBody(req.body);
    const channel = typeof body.channel === 'string' ? body.channel.trim() : '';
    if (!ALLOWED_CHANNELS.has(channel)) {
      res.status(400).json({ ok: false, error: 'Kanal publikasi tidak valid.' });
      return;
    }

    const brandName =
      typeof body.brandName === 'string' ? body.brandName.trim().slice(0, 120) : 'Brand Klien';
    const clientName = typeof body.clientName === 'string' ? body.clientName.trim().slice(0, 120) : '';
    const category = typeof body.category === 'string' ? body.category.trim().slice(0, 120) : '';
    const assetTitle =
      typeof body.assetTitle === 'string' ? body.assetTitle.trim().slice(0, 160) : `Aset ${channel}`;
    const copyText = typeof body.copyText === 'string' ? body.copyText.trim().slice(0, 8000) : '';
    const rawWebsiteUrl = typeof body.websiteUrl === 'string' ? body.websiteUrl.trim() : '';

    const brandBrain = body.brandBrain as Record<string, unknown> | undefined;
    if (!brandBrain || typeof brandBrain !== 'object') {
      res.status(400).json({ ok: false, error: 'Data Brand Brain klien wajib tersedia sebelum analisa.' });
      return;
    }

    const packagingSpec =
      body.packagingSpec && typeof body.packagingSpec === 'object'
        ? (body.packagingSpec as Record<string, unknown>)
        : null;

    const assetAttachment = validateBase64Attachment(body.imageBase64, body.imageMimeType, 'materi audit');
    const logoAttachment = validateBase64Attachment(
      body.brandLogoBase64,
      body.brandLogoMimeType,
      'logo acuan'
    );

    let validatedUrl = '';
    if (rawWebsiteUrl) {
      validatedUrl = validatePublicHttpUrl(rawWebsiteUrl);
    }

    if (!assetAttachment && !validatedUrl && !copyText) {
      res.status(400).json({
        ok: false,
        error:
          'Unggah gambar/screenshot aset, masukkan URL website, atau sertakan teks/caption untuk dianalisa.',
      });
      return;
    }

    const ai = getAiClient();

    // Step 1 (optional): Inspect live website via urlContext when URL is provided
    let liveWebsiteReport = '';
    if (validatedUrl) {
      const webResp = await generateContentWithRetry(ai, {
        model: MODEL_ID,
        contents: [
          `Lakukan inspeksi halaman website ini untuk keperluan audit konsistensi brand & silent selling "${brandName}": ${validatedUrl}`,
          'Laporkan fakta yang terlihat pada halaman: headline utama (3 detik pertama), bukti teknis/legalitas, varian & harga/anchoring, gaya bahasa & diksi, CTA, kesan visual/warna, serta apakah segmen pembeli bercampur.',
        ].join('\n'),
        config: {
          tools: [{ urlContext: {} }],
        },
      });
      liveWebsiteReport = (webResp.text || '').trim();
    }

    const avoidWords = Array.isArray(brandBrain.avoidWords)
      ? brandBrain.avoidWords.map(String).filter(Boolean)
      : [];
    const doUseWords = Array.isArray(brandBrain.doUseWords)
      ? brandBrain.doUseWords.map(String).filter(Boolean)
      : [];
    const primaryColors = Array.isArray(brandBrain.primaryColors)
      ? brandBrain.primaryColors.map(String).filter(Boolean)
      : [];
    const visualDonts = Array.isArray(brandBrain.visualDonts)
      ? brandBrain.visualDonts.map(String).filter(Boolean)
      : [];
    const coreValues = Array.isArray(brandBrain.coreValues)
      ? brandBrain.coreValues.map(String).filter(Boolean)
      : [];

    const pkgVp =
      brandBrain.packagingVP && typeof brandBrain.packagingVP === 'object'
        ? (brandBrain.packagingVP as Record<string, unknown>)
        : null;
    const vpSegments =
      pkgVp?.segments && typeof pkgVp.segments === 'object'
        ? (pkgVp.segments as Record<string, unknown>)
        : null;
    const vpFront =
      pkgVp?.frontOfPack && typeof pkgVp.frontOfPack === 'object'
        ? (pkgVp.frontOfPack as Record<string, unknown>)
        : null;
    const vpBack =
      pkgVp?.backOfPack && typeof pkgVp.backOfPack === 'object'
        ? (pkgVp.backOfPack as Record<string, unknown>)
        : null;

    const brainBriefText = [
      `=== BRAND BRAIN ACUAN RESMI ===`,
      `Brand: ${brandName}${clientName ? ` (${clientName})` : ''}`,
      category ? `Kategori: ${category}` : '',
      `Mode Profil: ${String(brandBrain.profileMode || 'business')}`,
      `Ringkasan Brand: ${String(brandBrain.brandSummary || '-')}`,
      `Tagline Resmi: ${String(brandBrain.tagline || '-')}`,
      `USP: ${String(brandBrain.usp || '-')}`,
      `Janji Brand: ${String(brandBrain.brandPromise || '-')}`,
      `Nilai Inti: ${coreValues.join(', ') || '-'}`,
      `Target Audiens: ${String(brandBrain.targetAudience || '-')}`,
      `Pembeda Pasar: ${String(brandBrain.marketDifferentiator || '-')}`,
      `Tone of Voice: ${String(brandBrain.toneOfVoice || '-')}`,
      `Kata/Gaya Dianjurkan (Do Use): ${doUseWords.join(', ') || '-'}`,
      `Kata/Gaya Dilarang (Avoid Words): ${avoidWords.join(', ') || '-'}`,
      `Palet Warna Resmi (HEX): ${primaryColors.join(', ') || '-'}`,
      `Tipografi Display: ${String(brandBrain.typographyDisplay || '-')} | Body: ${String(brandBrain.typographyBody || '-')}`,
      `Aturan Gaya Visual: ${String(brandBrain.visualStyleRules || '-')}`,
      `Arah Fotografi & Pencahayaan: ${String(brandBrain.photographyDirection || '-')}`,
      `Larangan Visual (Visual Don'ts): ${visualDonts.join('; ') || '-'}`,
      '',
      `=== PACKAGING & VISUAL VALUE PROPOSITION ACUAN ===`,
      pkgVp?.vpOneLiner ? `Formula 1 Kalimat VP: ${String(pkgVp.vpOneLiner)}` : '',
      vpFront?.primaryHook ? `Hook Panel Depan (3-6 kata): ${String(vpFront.primaryHook)}` : '',
      vpFront?.technicalProof ? `Bukti Teknis / Material: ${String(vpFront.technicalProof)}` : '',
      Array.isArray(vpFront?.trustBadgeSlots) && vpFront.trustBadgeSlots.length > 0
        ? `Slot Trust Badge Resmi: ${vpFront.trustBadgeSlots.map(String).join(' | ')}`
        : '',
      vpFront?.netWeightSlot ? `Netto: ${String(vpFront.netWeightSlot)}` : '',
      vpSegments?.retail ? `Segmen Retail/Harian: ${String(vpSegments.retail)}` : '',
      vpSegments?.giftHampers ? `Segmen Kado/Hampers: ${String(vpSegments.giftHampers)}` : '',
      vpSegments?.b2bWholesale ? `Segmen B2B/Grosir: ${String(vpSegments.b2bWholesale)}` : '',
      vpBack?.ethicsDisclaimer ? `Batas Etika / Disclaimer: ${String(vpBack.ethicsDisclaimer)}` : '',
      packagingSpec?.bpomNumber ? `Nomor BPOM Brief: ${String(packagingSpec.bpomNumber)}` : '',
      packagingSpec?.pirtNumber ? `Nomor P-IRT Brief: ${String(packagingSpec.pirtNumber)}` : '',
      packagingSpec?.halalNumber ? `Nomor Halal Brief: ${String(packagingSpec.halalNumber)}` : '',
      packagingSpec?.priceRange ? `Kisaran Harga Brief: ${String(packagingSpec.priceRange)}` : '',
      packagingSpec?.phone ? `Kontak/WA Klien: ${String(packagingSpec.phone)}` : '',
      packagingSpec?.socialMedia ? `Sosmed/Web Klien: ${String(packagingSpec.socialMedia)}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const parts: Part[] = [];

    if (logoAttachment) {
      parts.push({
        text: 'LAMPIRAN 1 — LOGO ACUAN RESMI DARI BRAND BRAIN (sebagai pembanding identitas):',
      });
      parts.push({
        inlineData: {
          data: logoAttachment.data,
          mimeType: logoAttachment.mimeType,
        },
      });
    }

    if (assetAttachment) {
      parts.push({
        text: `LAMPIRAN MATERI YANG SEDANG DIAUDIT — Kanal: ${channel} | Judul: "${assetTitle}":`,
      });
      parts.push({
        inlineData: {
          data: assetAttachment.data,
          mimeType: assetAttachment.mimeType,
        },
      });
    }

    parts.push({
      text: [
        `Kamu adalah Principal Brand Auditor, Packaging Strategist, & Silent Selling Creative Director senior.`,
        `Tugasmu: mengaudit materi visual/kemasan/poster/photo studio/IG/website klien dengan pendekatan DUAL SCORING yang objektif, tegas, dan berbasis bukti yang benar-benar tampak pada gambar/teks:`,
        '',
        brainBriefText,
        '',
        `=== MATERI YANG DIAUDIT ===`,
        `Kanal Publikasi: ${channel}`,
        `Panduan Khusus Kanal: ${CHANNEL_GUIDANCE[channel] || CHANNEL_GUIDANCE.other}`,
        `Judul Materi: ${assetTitle}`,
        validatedUrl ? `URL Website: ${validatedUrl}` : '',
        liveWebsiteReport ? `\n=== HASIL INSPEKSI LIVE WEBSITE ===\n${liveWebsiteReport}` : '',
        copyText ? `\n=== TEKS / CAPTION / COPYWRITING MATERI ===\n${copyText}` : '',
        '',
        'ATURAN PENILAIAN DUAL SCORING (WAJIB DIPATUHI):',
        'A. SKOR 1 — KONSISTENSI IDENTITAS VISUAL (visualConsistencyScore: 0-100):',
        '   Nilai 6 dimensi visual/brand (dimensions):',
        '   - "color": Kesesuaian Palet Warna (HEX vs Brand Brain)',
        '   - "typography": Tipografi & Hierarki Visual',
        '   - "visual-style": Gaya Visual, Fotografi & Mood',
        '   - "identity": Konsistensi Logo & Identitas',
        '   - "tone-copy": Tone of Voice & Pesan',
        '   - "audience": Relevansi Target Audiens',
        '',
        'B. SKOR 2 — KEKUATAN VALUE PROPOSITION & SILENT SELLING (silentSellingScore: 0-100):',
        '   Wajib nilai 5 parameter khusus silent selling (silentSellingDimensions):',
        '   1. key "hook-3s" ("Hook 3 Detik Pertama"): Apakah area paling menonjol hanya mengulang nama brand/slogan puitis kosong (mis. "Ada Kebaikan Dalam Setiap Tetes"), atau langsung mengangkat pembeda nyata dari Brand Brain?',
        '   2. key "segment-clash" ("Pemisahan Segmen SKU / Lineup"): Cek apakah frame/poster mencampur segmen yang bertabrakan (mis. botol retail 250 ml digabung jerigen industri 30 L tanpa pemisahan peran). Set segmentClashDetected = true jika terjadi, dan isi segmentClashRecommendation dengan saran konkret pemisahan Poster Retail vs Poster B2B.',
        '   3. key "rational-value" ("Rational Value, Harga & Anchoring"): Cek kejelasan harga varian, hitung per pemakaian, atau Price Anchoring/sorotan varian paling hemat (mis. "1 Liter Rp60rb · ~Rp900/gelas · Hemat 50%"), atau apakah masih kosong sehingga memicu friction.',
        '   4. key "trust-ethics" ("Trust Signals & Kepatuhan Etika"): Deteksi ikon/teks abstrak ("Legalitas Lengkap") dan sarankan penggantian dengan Logo + Nomor Resmi BPOM/Halal/PIRT atau bukti fisik pada foto (endapan alami, sertifikat, garansi kirim). TOLAK tegas klaim medis ("obat/menyembuhkan penyakit").',
        '   5. key "cta-mobile" ("CTA & Keterbacaan Mobile"): Cek kejelasan jalur beli (Marketplace/WA/QR) dan apakah teks penting tetap terbaca di ukuran thumbnail HP.',
        '',
        'C. AUTO-CHECK "3 ALAT UJI VALUE PROPOSITION" (vpTests — masing-masing vonis wajib: "LOLOS", "SETENGAH LOLOS", atau "BELUM LOLOS"):',
        '   1. soWhat — Uji "Lalu Kenapa?" (So What?): apakah pembeli langsung menangkap alasan memilih dalam 3 detik?',
        '   2. provable — Uji "Bisa Dibantah?": apakah ada bukti terukur (angka, komposisi, izin resmi, harga, atau bukti fisik di foto)?',
        '   3. competitorCopyable — Uji "Bisa Ditiru Pesaing?": jika logo ditutup, apakah pesaing bisa menyalin teks desain yang sama persis? (LOLOS = khas & sulit ditiru pesaing; BELUM LOLOS = terlalu generik sehingga mudah ditempel ke merek lain).',
        '',
        'D. PAKET REVISI TEKS DESAIN (copyRevisionKit — Before -> After TANPA HARUS FOTO ULANG):',
        '   Berikan pasangan before (apa yang saat ini tampak/kosong di desain) dan after (copy pengganti siap tempel ke kanvas/desain) untuk:',
        '   - frontHeadline (Headline Depan — 3–6 kata kuat)',
        '   - proofSubheadline (Sub-headline Bukti Teknis/Material)',
        '   - priceVariantLabel (Label Harga / Varian & Anchoring)',
        '   - trustSignals (Trust Signals resmi — JANGAN mengarang nomor BPOM/Halal/harga; tulis "[Wajib Verifikasi Klien]" jika tidak ada di data)',
        '   - footerCta (Footer CTA jalur beli jelas untuk mobile)',
        '',
        'E. PETA ANOTASI VISUAL REDLINE (visualAnnotations — WAJIB jika ada lampiran gambar materi):',
        '   Petakan 3–5 kotak area yang PERLU DIPERBAIKI (kind: "fix") dan 1–2 kotak area yang SUDAH BAGUS & WAJIB DIPERTAHANKAN (kind: "keep") tepat di posisi elemen tersebut pada gambar materi.',
        '   Setiap item wajib menyertakan:',
        '   - kind: "fix" atau "keep"',
        '   - priority: "high" | "medium" | "low"',
        '   - areaLabel: judul singkat 2–5 kata (mis. "Headline Terlalu Puitis", "Jerigen 30L Tabrakan Segmen", "Ikon Legalitas Abstrak", "Pencahayaan & Botol Kaca")',
        '   - instruction: instruksi revisi/pertahankan konkret 1 kalimat',
        '   - box: array 4 angka [ymin, xmin, ymax, xmax] skala 0 sampai 1000 (0 = tepi atas/kiri gambar, 1000 = tepi bawah/kanan gambar) yang membungkus tepat objek/teks terkait pada gambar materi.',
        '',
        'F. KETENTUAN TAMBAHAN:',
        '   - Bahasa Indonesia profesional, tajam, berbasis bukti konkret.',
        '   - detectedColors: 3–5 HEX 6-digit dominan yang terlihat di gambar.',
        '   - avoidWordsDetected: daftar kata dari Avoid Words yang muncul di aset/teks/web.',
        '   - actionItems: 4–6 langkah revisi operasional siap dikerjakan desainer.',
      ]
        .filter(Boolean)
        .join('\n'),
    });

    const vpTestSchema = {
      type: Type.OBJECT,
      properties: {
        verdict: {
          type: Type.STRING,
          enum: ['LOLOS', 'SETENGAH LOLOS', 'BELUM LOLOS'],
        },
        reason: { type: Type.STRING },
      },
      required: ['verdict', 'reason'],
    };

    const beforeAfterSchema = {
      type: Type.OBJECT,
      properties: {
        before: { type: Type.STRING },
        after: { type: Type.STRING },
      },
      required: ['before', 'after'],
    };

    const response = await generateContentWithRetry(ai, {
      model: MODEL_ID,
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            visualConsistencyScore: { type: Type.NUMBER },
            silentSellingScore: { type: Type.NUMBER },
            overallScore: { type: Type.NUMBER },
            verdict: {
              type: Type.STRING,
              enum: ['on-brand', 'needs-adjustment', 'off-brand'],
            },
            executiveSummary: { type: Type.STRING },
            dimensions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  key: {
                    type: Type.STRING,
                    enum: ['color', 'typography', 'visual-style', 'identity', 'tone-copy', 'audience'],
                  },
                  label: { type: Type.STRING },
                  score: { type: Type.NUMBER },
                  note: { type: Type.STRING },
                },
                required: ['key', 'label', 'score', 'note'],
              },
            },
            silentSellingDimensions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  key: {
                    type: Type.STRING,
                    enum: ['hook-3s', 'segment-clash', 'rational-value', 'trust-ethics', 'cta-mobile'],
                  },
                  label: { type: Type.STRING },
                  score: { type: Type.NUMBER },
                  note: { type: Type.STRING },
                },
                required: ['key', 'label', 'score', 'note'],
              },
            },
            segmentClashDetected: { type: Type.BOOLEAN },
            segmentClashRecommendation: { type: Type.STRING },
            vpTests: {
              type: Type.OBJECT,
              properties: {
                soWhat: vpTestSchema,
                provable: vpTestSchema,
                competitorCopyable: vpTestSchema,
              },
              required: ['soWhat', 'provable', 'competitorCopyable'],
            },
            copyRevisionKit: {
              type: Type.OBJECT,
              properties: {
                frontHeadline: beforeAfterSchema,
                proofSubheadline: beforeAfterSchema,
                priceVariantLabel: beforeAfterSchema,
                trustSignals: beforeAfterSchema,
                footerCta: beforeAfterSchema,
              },
              required: [
                'frontHeadline',
                'proofSubheadline',
                'priceVariantLabel',
                'trustSignals',
                'footerCta',
              ],
            },
            detectedColors: { type: Type.ARRAY, items: { type: Type.STRING } },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            deviations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                  area: { type: Type.STRING },
                  issue: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                },
                required: ['severity', 'area', 'issue', 'evidence'],
              },
            },
            avoidWordsDetected: { type: Type.ARRAY, items: { type: Type.STRING } },
            actionItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  detail: { type: Type.STRING },
                  priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                },
                required: ['title', 'detail', 'priority'],
              },
            },
            visualAnnotations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  kind: { type: Type.STRING, enum: ['fix', 'keep'] },
                  priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                  areaLabel: { type: Type.STRING },
                  instruction: { type: Type.STRING },
                  box: {
                    type: Type.ARRAY,
                    items: { type: Type.NUMBER },
                  },
                },
                required: ['kind', 'priority', 'areaLabel', 'instruction', 'box'],
              },
            },
          },
          required: [
            'visualConsistencyScore',
            'silentSellingScore',
            'overallScore',
            'verdict',
            'executiveSummary',
            'dimensions',
            'silentSellingDimensions',
            'segmentClashDetected',
            'segmentClashRecommendation',
            'vpTests',
            'copyRevisionKit',
            'detectedColors',
            'strengths',
            'deviations',
            'avoidWordsDetected',
            'actionItems',
          ],
        },
      },
    });

    const rawJson = (response.text || '').trim();
    if (!rawJson) {
      throw new Error('Model tidak mengembalikan hasil audit.');
    }

    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const visualConsistencyScore = clampScore(parsed.visualConsistencyScore ?? parsed.overallScore);
    const silentSellingScore = clampScore(parsed.silentSellingScore ?? parsed.overallScore);
    const overallScore = Math.round((visualConsistencyScore + silentSellingScore) / 2);
    const verdict =
      overallScore >= 80 ? 'on-brand' : overallScore >= 60 ? 'needs-adjustment' : 'off-brand';

    const combinedLowerText = `${copyText}\n${liveWebsiteReport}`.toLowerCase();
    const deterministicHits = avoidWords.filter(
      w => w.length >= 2 && combinedLowerText.includes(w.toLowerCase())
    );
    const modelHits = Array.isArray(parsed.avoidWordsDetected)
      ? parsed.avoidWordsDetected.map(String).filter(Boolean)
      : [];
    const mergedAvoidHits = Array.from(new Set([...modelHits, ...deterministicHits]));

    const rawDimensions = Array.isArray(parsed.dimensions) ? parsed.dimensions : [];
    const normalizedDimensions = rawDimensions.map((d: Record<string, unknown>) => ({
      key: String(d.key || 'visual-style'),
      label: String(d.label || 'Dimensi'),
      score: clampScore(d.score),
      note: String(d.note || ''),
    }));

    const rawSilentDims = Array.isArray(parsed.silentSellingDimensions)
      ? parsed.silentSellingDimensions
      : [];
    const normalizedSilentDims = rawSilentDims.map((d: Record<string, unknown>) => ({
      key: String(d.key || 'hook-3s'),
      label: String(d.label || 'Silent Selling'),
      score: clampScore(d.score),
      note: String(d.note || ''),
    }));

    const rawActions = Array.isArray(parsed.actionItems) ? parsed.actionItems : [];
    const normalizedActions = rawActions.map((a: Record<string, unknown>, idx: number) => ({
      id: `act_${Date.now()}_${idx}`,
      title: String(a.title || 'Perbaikan Visual'),
      detail: String(a.detail || ''),
      priority: a.priority === 'high' || a.priority === 'low' ? a.priority : 'medium',
      done: false,
    }));

    const rawColors = Array.isArray(parsed.detectedColors) ? parsed.detectedColors : [];
    const normalizedColors = rawColors
      .map(String)
      .map(c => c.trim())
      .filter(c => /^#?[0-9a-fA-F]{6}$/.test(c))
      .map(c => (c.startsWith('#') ? c.toUpperCase() : `#${c.toUpperCase()}`))
      .slice(0, 6);

    const sanitizeAnnotations = (raw: unknown) => {
      if (!Array.isArray(raw)) return [];
      const items = raw
        .map((item: Record<string, unknown>, idx: number) => {
          const rawBox = Array.isArray(item.box) ? item.box.map(Number) : [];
          if (rawBox.length < 4 || rawBox.some(v => !Number.isFinite(v))) return null;
          const clampCoord = (n: number) => Math.max(0, Math.min(1000, Math.round(n)));
          let [ymin, xmin, ymax, xmax] = rawBox.slice(0, 4).map(clampCoord);
          if (ymax < ymin) [ymin, ymax] = [ymax, ymin];
          if (xmax < xmin) [xmin, xmax] = [xmax, xmin];
          if (ymax - ymin < 35) ymax = Math.min(1000, ymin + 45);
          if (xmax - xmin < 35) xmax = Math.min(1000, xmin + 45);
          return {
            id: `ann_${Date.now()}_${idx}`,
            pinNumber: idx + 1,
            kind: item.kind === 'keep' ? 'keep' : 'fix',
            priority: item.priority === 'high' || item.priority === 'low' ? item.priority : 'medium',
            areaLabel: String(item.areaLabel || 'Area Revisi').slice(0, 60),
            instruction: String(item.instruction || ''),
            box: [ymin, xmin, ymax, xmax] as [number, number, number, number],
          };
        })
        .filter(Boolean);
      items.sort((a, b) => (a!.kind === b!.kind ? 0 : a!.kind === 'fix' ? -1 : 1));
      return items.slice(0, 8).map((it, idx) => ({ ...it!, pinNumber: idx + 1 }));
    };

    const normalizedAnnotations = assetAttachment
      ? sanitizeAnnotations(parsed.visualAnnotations)
      : [];

    res.status(200).json({
      ok: true,
      audit: {
        overallScore,
        visualConsistencyScore,
        silentSellingScore,
        verdict,
        executiveSummary: String(parsed.executiveSummary || ''),
        dimensions: normalizedDimensions,
        silentSellingDimensions: normalizedSilentDims,
        segmentClashDetected: Boolean(parsed.segmentClashDetected),
        segmentClashRecommendation: String(parsed.segmentClashRecommendation || ''),
        vpTests: parsed.vpTests || undefined,
        copyRevisionKit: parsed.copyRevisionKit || undefined,
        visualAnnotations: normalizedAnnotations,
        detectedColors: normalizedColors,
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
        deviations: Array.isArray(parsed.deviations) ? parsed.deviations : [],
        avoidWordsDetected: mergedAvoidHits,
        actionItems: normalizedActions,
        validatedUrl: validatedUrl || undefined,
      },
    });
  } catch (err: unknown) {
    const { status, message } = formatFriendlyServerError(
      err,
      'Gagal menjalankan analisa visual brand.'
    );
    res.status(status).json({ ok: false, error: message });
  }
}

// 3. Visual Redline Annotations (On-Demand for Existing Audits)
export async function handleAnnotateBrandAudit(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    const body = parseRequestBody(req.body);
    const brandName = String(body.brandName || '').trim().slice(0, 120);
    const assetTitle = String(body.assetTitle || 'Aset Visual').trim().slice(0, 140);
    const imageAttachment = validateBase64Attachment(
      body.imageBase64,
      body.imageMimeType,
      'materi redline'
    );
    if (!imageAttachment || !imageAttachment.mimeType.startsWith('image/')) {
      res.status(400).json({ ok: false, error: 'Gambar aset diperlukan untuk memetakan anotasi redline.' });
      return;
    }

    const executiveSummary = String(body.executiveSummary || '').trim().slice(0, 2000);
    const segmentClashRecommendation = String(body.segmentClashRecommendation || '').trim().slice(0, 1000);
    const strengths = Array.isArray(body.strengths) ? body.strengths.map(String).slice(0, 6) : [];
    const actionItems = Array.isArray(body.actionItems)
      ? body.actionItems
          .slice(0, 6)
          .map((a: Record<string, unknown>) => `- ${String(a.title || '')}: ${String(a.detail || '')}`)
      : [];
    const kit =
      body.copyRevisionKit && typeof body.copyRevisionKit === 'object'
        ? (body.copyRevisionKit as Record<string, { before?: string; after?: string }>)
        : null;

    const kitSummary = kit
      ? Object.entries(kit)
          .map(([k, v]) => `- ${k}: BEFORE "${v?.before || '-'}" -> AFTER "${v?.after || '-'}"`)
          .join('\n')
      : '';

    const ai = getAiClient();
    const response = await generateContentWithRetry(ai, {
      model: MODEL_ID,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                data: imageAttachment.data,
                mimeType: imageAttachment.mimeType,
              },
            },
            {
              text: [
                `Kamu adalah Art Director & Packaging Auditor yang membuat PETA ANOTASI REDLINE di atas gambar desain "${assetTitle}" milik brand "${brandName}".`,
                executiveSummary ? `Ringkasan Audit: ${executiveSummary}` : '',
                segmentClashRecommendation ? `Tabrakan Segmen SKU: ${segmentClashRecommendation}` : '',
                kitSummary ? `Paket Revisi Copy:\n${kitSummary}` : '',
                actionItems.length > 0 ? `Checklist Perbaikan:\n${actionItems.join('\n')}` : '',
                strengths.length > 0 ? `Kekuatan Visual untuk Dipertahankan:\n- ${strengths.join('\n- ')}` : '',
                '',
                'TUGAS:',
                '- Petakan 4–5 kotak area yang PERLU DIPERBAIKI (kind: "fix") tepat pada posisi elemen bermasalah di gambar (misalnya area headline atas, produk/jerigen yang tabrakan segmen, area ikon legalitas bawah, area footer/CTA, atau area harga yang kosong).',
                '- Petakan 1–2 kotak area yang SUDAH BAGUS & WAJIB DIPERTAHANKAN (kind: "keep"), misalnya produk utama / pencahayaan / logo yang sudah sangat sesuai.',
                '- Koordinat box wajib [ymin, xmin, ymax, xmax] dalam skala 0 sampai 1000 (0 = tepi atas/kiri, 1000 = tepi bawah/kanan).',
                '- Buat areaLabel singkat (2–5 kata) dan instruction konkret 1 kalimat dalam Bahasa Indonesia (sebutkan langsung penggantinya bila ada).',
              ]
                .filter(Boolean)
                .join('\n'),
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            annotations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  kind: { type: Type.STRING, enum: ['fix', 'keep'] },
                  priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                  areaLabel: { type: Type.STRING },
                  instruction: { type: Type.STRING },
                  box: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                },
                required: ['kind', 'priority', 'areaLabel', 'instruction', 'box'],
              },
            },
          },
          required: ['annotations'],
        },
      },
    });

    const rawJson = (response.text || '').trim();
    const parsed = JSON.parse(rawJson || '{}') as { annotations?: unknown };
    const rawArr = Array.isArray(parsed.annotations) ? parsed.annotations : [];
    const sanitized = rawArr
      .map((item: Record<string, unknown>, idx: number) => {
        const rawBox = Array.isArray(item.box) ? item.box.map(Number) : [];
        if (rawBox.length < 4 || rawBox.some(v => !Number.isFinite(v))) return null;
        const clampCoord = (n: number) => Math.max(0, Math.min(1000, Math.round(n)));
        let [ymin, xmin, ymax, xmax] = rawBox.slice(0, 4).map(clampCoord);
        if (ymax < ymin) [ymin, ymax] = [ymax, ymin];
        if (xmax < xmin) [xmin, xmax] = [xmax, xmin];
        if (ymax - ymin < 35) ymax = Math.min(1000, ymin + 45);
        if (xmax - xmin < 35) xmax = Math.min(1000, xmin + 45);
        return {
          id: `ann_${Date.now()}_${idx}`,
          pinNumber: idx + 1,
          kind: item.kind === 'keep' ? 'keep' : 'fix',
          priority: item.priority === 'high' || item.priority === 'low' ? item.priority : 'medium',
          areaLabel: String(item.areaLabel || 'Area Revisi').slice(0, 60),
          instruction: String(item.instruction || ''),
          box: [ymin, xmin, ymax, xmax] as [number, number, number, number],
        };
      })
      .filter(Boolean);

    sanitized.sort((a, b) => (a!.kind === b!.kind ? 0 : a!.kind === 'fix' ? -1 : 1));
    const finalAnnotations = sanitized.slice(0, 8).map((it, idx) => ({ ...it!, pinNumber: idx + 1 }));

    res.status(200).json({ ok: true, annotations: finalAnnotations });
  } catch (err: unknown) {
    const { status, message } = formatFriendlyServerError(
      err,
      'Gagal memetakan anotasi visual redline.'
    );
    res.status(status).json({ ok: false, error: message });
  }
}

// ============================================================================
// 4. QUICK AUDIT TERBATAS (/coba) — Public Follower Access Gate & Dual Audit
// ============================================================================

const QUICK_AUDIT_ALLOWED_CHANNELS = new Set(['packaging', 'poster', 'instagram-feed']);
const QUICK_AUDIT_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const VERIFY_THROTTLE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_VERIFY_FAILURES_PER_WINDOW = 12;

interface RateEntry {
  count: number;
  resetAt: number;
}

const quickAuditUsageByIp = new Map<string, RateEntry>();
const quickAuditVerifyFailByIp = new Map<string, RateEntry>();

function constantTimeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i += 1) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function getClientIp(req: ApiRequest): string {
  const rawForwarded = req.headers?.['x-forwarded-for'] || req.headers?.['X-Forwarded-For'];
  const firstForwarded = Array.isArray(rawForwarded)
    ? rawForwarded[0]
    : typeof rawForwarded === 'string'
      ? rawForwarded.split(',')[0]
      : '';
  const realIp = req.headers?.['x-real-ip'] || req.headers?.['X-Real-Ip'];
  const realIpStr = Array.isArray(realIp) ? realIp[0] : typeof realIp === 'string' ? realIp : '';
  const remote = req.socket?.remoteAddress || '';
  const picked = (firstForwarded || realIpStr || remote || 'unknown').trim().slice(0, 80);
  return picked || 'unknown';
}

function pruneMapIfNeeded(map: Map<string, RateEntry>, now: number): void {
  if (map.size < 1500) return;
  for (const [key, entry] of map.entries()) {
    if (entry.resetAt <= now) {
      map.delete(key);
    }
  }
  if (map.size >= 2000) {
    map.clear();
  }
}

function getQuickAuditRuntimeConfig() {
  const rawCodes = getEnvVar('QUICK_AUDIT_ACCESS_CODE').trim();
  const upperRaw = rawCodes.toUpperCase();
  const isExplicitlyClosed =
    upperRaw === 'CLOSED' || upperRaw === 'OFF' || upperRaw === 'DISABLED' || upperRaw === '0';

  const activeCodes = isExplicitlyClosed
    ? []
    : (rawCodes || 'OBEE-B1')
        .split(',')
        .map(c => c.trim().replace(/^["']+|["']+$/g, '').toUpperCase())
        .filter(Boolean);

  const batchLabel =
    getEnvVar('QUICK_AUDIT_BATCH_LABEL').trim().slice(0, 80) ||
    'Batch 1 · Akses Terbatas Followers';

  const parsedMax = Number(getEnvVar('QUICK_AUDIT_MAX_ATTEMPTS').trim());
  const maxAttempts =
    Number.isFinite(parsedMax) && parsedMax >= 1 ? Math.min(5, Math.round(parsedMax)) : 2;

  const rawWa = getEnvVar('QUICK_AUDIT_WHATSAPP').trim();
  const whatsappNumber = rawWa.replace(/[^\d]/g, '').slice(0, 18);

  const rawIg = getEnvVar('QUICK_AUDIT_INSTAGRAM').trim().replace(/^@+/, '');
  const instagramHandle =
    rawIg.replace(/[^a-zA-Z0-9._]/g, '').slice(0, 40) || 'obeecreatives';

  return {
    enabled: !isExplicitlyClosed && activeCodes.length > 0,
    activeCodes,
    batchLabel,
    maxAttempts,
    whatsappNumber,
    instagramHandle,
  };
}

function isValidQuickAuditCode(inputCode: string, activeCodes: string[]): boolean {
  const normalized = inputCode.trim().toUpperCase();
  if (!normalized || normalized.length > 64) return false;
  let matched = false;
  for (const code of activeCodes) {
    if (constantTimeEqual(normalized, code)) {
      matched = true;
    }
  }
  return matched;
}

function getIpUsageCount(ipKey: string, now: number): number {
  const entry = quickAuditUsageByIp.get(ipKey);
  if (!entry || entry.resetAt <= now) {
    if (entry) quickAuditUsageByIp.delete(ipKey);
    return 0;
  }
  return entry.count;
}

function incrementIpUsage(ipKey: string, now: number): number {
  pruneMapIfNeeded(quickAuditUsageByIp, now);
  const existing = quickAuditUsageByIp.get(ipKey);
  if (!existing || existing.resetAt <= now) {
    quickAuditUsageByIp.set(ipKey, { count: 1, resetAt: now + QUICK_AUDIT_WINDOW_MS });
    return 1;
  }
  existing.count += 1;
  return existing.count;
}

// 4a. Public Quick Audit Config (never exposes access codes)
export async function handleQuickAuditConfig(req: ApiRequest, res: ApiResponse): Promise<void> {
  const cfg = getQuickAuditRuntimeConfig();
  const now = Date.now();
  const ip = getClientIp(req);
  const usedCount = getIpUsageCount(ip, now);
  const remainingAttempts = Math.max(0, cfg.maxAttempts - usedCount);

  res.status(200).json({
    ok: true,
    enabled: cfg.enabled,
    batchLabel: cfg.batchLabel,
    maxAttempts: cfg.maxAttempts,
    remainingAttempts,
    whatsappNumber: cfg.whatsappNumber,
    instagramHandle: cfg.instagramHandle,
    serviceReady: Boolean(getSanitizedApiKey()),
  });
}

// 4b. Verify Quick Audit Access Code
export async function handleQuickAuditVerify(req: ApiRequest, res: ApiResponse): Promise<void> {
  const cfg = getQuickAuditRuntimeConfig();
  if (!cfg.enabled) {
    res.status(403).json({
      ok: false,
      closed: true,
      error:
        'Kuota akses batch saat ini sudah penuh. Silakan daftar antrean batch berikutnya melalui WhatsApp atau DM Instagram kami.',
    });
    return;
  }

  const now = Date.now();
  const ip = getClientIp(req);
  const failEntry = quickAuditVerifyFailByIp.get(ip);
  if (failEntry && failEntry.resetAt > now && failEntry.count >= MAX_VERIFY_FAILURES_PER_WINDOW) {
    res.status(429).json({
      ok: false,
      error: 'Terlalu banyak percobaan kode yang salah. Tunggu beberapa menit lalu coba lagi.',
    });
    return;
  }

  const body = parseRequestBody(req.body);
  const accessCode = typeof body.accessCode === 'string' ? body.accessCode.trim() : '';
  if (!accessCode) {
    res.status(400).json({
      ok: false,
      error: 'Masukkan kode akses yang Anda terima melalui DM Instagram.',
    });
    return;
  }

  if (!isValidQuickAuditCode(accessCode, cfg.activeCodes)) {
    pruneMapIfNeeded(quickAuditVerifyFailByIp, now);
    if (!failEntry || failEntry.resetAt <= now) {
      quickAuditVerifyFailByIp.set(ip, { count: 1, resetAt: now + VERIFY_THROTTLE_WINDOW_MS });
    } else {
      failEntry.count += 1;
    }
    res.status(401).json({
      ok: false,
      error: 'Kode akses tidak cocok atau sudah tidak berlaku. Periksa kembali kode dari DM Instagram Anda.',
    });
    return;
  }

  quickAuditVerifyFailByIp.delete(ip);
  const usedCount = getIpUsageCount(ip, now);
  const remainingAttempts = Math.max(0, cfg.maxAttempts - usedCount);

  res.status(200).json({
    ok: true,
    batchLabel: cfg.batchLabel,
    maxAttempts: cfg.maxAttempts,
    remainingAttempts,
  });
}

// 4c. Standalone Public Quick Audit (No Full Brand Brain PDF Required)
export async function handleQuickAuditAnalyze(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    const cfg = getQuickAuditRuntimeConfig();
    if (!cfg.enabled) {
      res.status(403).json({
        ok: false,
        closed: true,
        error:
          'Kuota akses batch saat ini sudah penuh. Silakan hubungi WhatsApp atau DM Instagram kami untuk antrean batch berikutnya.',
      });
      return;
    }

    const body = parseRequestBody(req.body);
    const accessCode = typeof body.accessCode === 'string' ? body.accessCode.trim() : '';
    if (!isValidQuickAuditCode(accessCode, cfg.activeCodes)) {
      res.status(401).json({
        ok: false,
        error: 'Kode akses tidak valid. Masukkan ulang kode akses dari DM Instagram Anda.',
      });
      return;
    }

    const now = Date.now();
    const ip = getClientIp(req);
    const usedCount = getIpUsageCount(ip, now);
    if (usedCount >= cfg.maxAttempts) {
      res.status(429).json({
        ok: false,
        quotaExceeded: true,
        remainingAttempts: 0,
        maxAttempts: cfg.maxAttempts,
        error: `Kuota percobaan gratis Anda (${cfg.maxAttempts}x audit) untuk batch ini sudah terpakai. Hubungi kami via WhatsApp untuk audit lengkap berbasis Brand Brain.`,
      });
      return;
    }

    const channel = typeof body.channel === 'string' ? body.channel.trim() : 'packaging';
    if (!QUICK_AUDIT_ALLOWED_CHANNELS.has(channel)) {
      res.status(400).json({
        ok: false,
        error: 'Pilih jenis materi: Kemasan & Mockup, Poster Promo, atau Konten Instagram.',
      });
      return;
    }

    const productName =
      typeof body.productName === 'string' ? body.productName.trim().slice(0, 120) : '';
    if (!productName) {
      res.status(400).json({
        ok: false,
        error: 'Masukkan nama produk atau merek Anda terlebih dahulu.',
      });
      return;
    }

    const targetAudience =
      typeof body.targetAudience === 'string' ? body.targetAudience.trim().slice(0, 260) : '';
    const keyBenefit =
      typeof body.keyBenefit === 'string' ? body.keyBenefit.trim().slice(0, 400) : '';

    const assetAttachment = validateBase64Attachment(
      body.imageBase64,
      body.imageMimeType,
      'gambar kemasan/poster'
    );
    if (!assetAttachment || !assetAttachment.mimeType.startsWith('image/')) {
      res.status(400).json({
        ok: false,
        error: 'Unggah 1 foto kemasan, poster, atau konten berformat PNG, JPG, atau WEBP.',
      });
      return;
    }

    const ai = getAiClient();

    const parts: Part[] = [
      {
        text: `MATERI DESAIN YANG DIAUDIT — Kanal: ${channel} | Produk/Brand: "${productName}":`,
      },
      {
        inlineData: {
          data: assetAttachment.data,
          mimeType: assetAttachment.mimeType,
        },
      },
      {
        text: [
          'Kamu adalah Principal Brand Auditor, Packaging Strategist, & Silent Selling Creative Director senior dari studio desain profesional.',
          'Konteks: ini adalah QUICK AUDIT publik (pemilik brand belum melampirkan dokumen Brand Brain lengkap). Nilailah desain secara tajam, adil, objektif, dan sangat operasional berdasarkan bukti nyata yang terlihat pada gambar serta konteks singkat berikut:',
          '',
          `Nama Produk / Brand: ${productName}`,
          `Kanal Materi: ${channel}`,
          `Fokus Kanal: ${CHANNEL_GUIDANCE[channel] || CHANNEL_GUIDANCE.packaging}`,
          targetAudience ? `Target Pembeli: ${targetAudience}` : 'Target Pembeli: (Simpulkan dari tampilan visual produk)',
          keyBenefit ? `Keunggulan / Info Utama dari Pemilik Brand: ${keyBenefit}` : '',
          '',
          'ATURAN PENILAIAN DUAL SCORING (WAJIB DIPATUHI):',
          'A. SKOR 1 — ESTETIKA & IDENTITAS VISUAL (visualConsistencyScore: 0-100):',
          '   Nilai 6 dimensi kualitas & kohesi visual desain ini (dimensions):',
          '   - "color": Harmoni & Kontras Palet Warna',
          '   - "typography": Tipografi & Hierarki Baca',
          '   - "visual-style": Gaya Visual, Fotografi & Mood',
          '   - "identity": Kejelasan Logo & Daya Ingat Merek',
          '   - "tone-copy": Gaya Bahasa & Kejelasan Pesan',
          '   - "audience": Kecocokan dengan Target Pembeli',
          '',
          'B. SKOR 2 — VALUE PROPOSITION & SILENT SELLING (silentSellingScore: 0-100):',
          '   Nilai 5 parameter daya jual tanpa pramuniaga (silentSellingDimensions):',
          '   1. key "hook-3s" ("Hook 3 Detik Pertama"): Apakah mata langsung menangkap alasan memilih produk ini dalam 3 detik, atau hanya memajang nama brand & slogan klise?',
          '   2. key "segment-clash" ("Fokus Segmen & Lineup SKU"): Apakah desain fokus pada 1 segmen pembeli yang jelas, atau mencampur segmen yang saling bertabrakan (mis. ritel estetik dicampur grosir/curah)? Set segmentClashDetected = true jika terjadi tabrakan segmen.',
          '   3. key "rational-value" ("Nilai Rasional, Harga & Anchoring"): Cek kejelasan varian/isi bersih, alasan harga/nilai ekonomis, atau anchoring yang membantu pembeli cepat mengambil keputusan.',
          '   4. key "trust-ethics" ("Trust Signals & Kepatuhan Etika"): Cek bukti kepercayaan konkret (izin edar BPOM/P-IRT/Halal, komposisi, bukti bahan di visual) dan pastikan bebas klaim berlebihan/medis terlarang. Jika klaim masih abstrak ("Legalitas Lengkap" tanpa nomor), sorot untuk diperbaiki.',
          '   5. key "cta-mobile" ("CTA & Keterbacaan Mobile/Rak"): Cek keterbacaan teks penting pada layar ponsel atau jarak rak 1–2 meter, serta kejelasan jalur pembelian bila materi berupa poster/konten.',
          '',
          'C. AUTO-CHECK "3 ALAT UJI VALUE PROPOSITION" (vpTests — vonis wajib: "LOLOS", "SETENGAH LOLOS", atau "BELUM LOLOS"):',
          '   1. soWhat — Uji "Lalu Kenapa?" (So What?)',
          '   2. provable — Uji "Bisa Dibantah?"',
          '   3. competitorCopyable — Uji "Bisa Ditiru Pesaing?" (LOLOS = khas & sulit disalin kompetitor; BELUM LOLOS = generik/mudah ditiru).',
          '',
          'D. PAKET REVISI TEKS DESAIN (copyRevisionKit — Before -> After TANPA HARUS FOTO ULANG):',
          '   Berikan pasangan before dan after siap pakai untuk: frontHeadline (3-6 kata tajam), proofSubheadline, priceVariantLabel, trustSignals (JANGAN mengarang nomor izin BPOM/Halal/harga; tulis "[Wajib Verifikasi Brand]" jika tidak terlihat di gambar), dan footerCta.',
          '',
          'E. PETA ANOTASI VISUAL REDLINE (visualAnnotations — WAJIB):',
          '   Petakan 3–5 kotak area yang PERLU DIPERBAIKI (kind: "fix") dan 1–2 kotak area yang SUDAH BAGUS & DIPERTAHANKAN (kind: "keep") pada koordinat [ymin, xmin, ymax, xmax] skala 0–1000.',
          '',
          'F. KETENTUAN BAHASA & FORMAT:',
          '   - Bahasa Indonesia lugas, objektif, konstruktif, dan mudah dipahami pemilik UMKM/desainer.',
          '   - DILARANG menyebut kata "AI" dalam isi laporan.',
          '   - detectedColors: 4–5 HEX 6-digit dominan dari gambar.',
          '   - actionItems: 4–5 langkah revisi prioritas yang langsung bisa dikerjakan.',
        ]
          .filter(Boolean)
          .join('\n'),
      },
    ];

    const vpTestSchema = {
      type: Type.OBJECT,
      properties: {
        verdict: {
          type: Type.STRING,
          enum: ['LOLOS', 'SETENGAH LOLOS', 'BELUM LOLOS'],
        },
        reason: { type: Type.STRING },
      },
      required: ['verdict', 'reason'],
    };

    const beforeAfterSchema = {
      type: Type.OBJECT,
      properties: {
        before: { type: Type.STRING },
        after: { type: Type.STRING },
      },
      required: ['before', 'after'],
    };

    const response = await generateContentWithRetry(ai, {
      model: MODEL_ID,
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            visualConsistencyScore: { type: Type.NUMBER },
            silentSellingScore: { type: Type.NUMBER },
            overallScore: { type: Type.NUMBER },
            verdict: {
              type: Type.STRING,
              enum: ['on-brand', 'needs-adjustment', 'off-brand'],
            },
            executiveSummary: { type: Type.STRING },
            dimensions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  key: {
                    type: Type.STRING,
                    enum: ['color', 'typography', 'visual-style', 'identity', 'tone-copy', 'audience'],
                  },
                  label: { type: Type.STRING },
                  score: { type: Type.NUMBER },
                  note: { type: Type.STRING },
                },
                required: ['key', 'label', 'score', 'note'],
              },
            },
            silentSellingDimensions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  key: {
                    type: Type.STRING,
                    enum: ['hook-3s', 'segment-clash', 'rational-value', 'trust-ethics', 'cta-mobile'],
                  },
                  label: { type: Type.STRING },
                  score: { type: Type.NUMBER },
                  note: { type: Type.STRING },
                },
                required: ['key', 'label', 'score', 'note'],
              },
            },
            segmentClashDetected: { type: Type.BOOLEAN },
            segmentClashRecommendation: { type: Type.STRING },
            vpTests: {
              type: Type.OBJECT,
              properties: {
                soWhat: vpTestSchema,
                provable: vpTestSchema,
                competitorCopyable: vpTestSchema,
              },
              required: ['soWhat', 'provable', 'competitorCopyable'],
            },
            copyRevisionKit: {
              type: Type.OBJECT,
              properties: {
                frontHeadline: beforeAfterSchema,
                proofSubheadline: beforeAfterSchema,
                priceVariantLabel: beforeAfterSchema,
                trustSignals: beforeAfterSchema,
                footerCta: beforeAfterSchema,
              },
              required: [
                'frontHeadline',
                'proofSubheadline',
                'priceVariantLabel',
                'trustSignals',
                'footerCta',
              ],
            },
            detectedColors: { type: Type.ARRAY, items: { type: Type.STRING } },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            deviations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                  area: { type: Type.STRING },
                  issue: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                },
                required: ['severity', 'area', 'issue', 'evidence'],
              },
            },
            actionItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  detail: { type: Type.STRING },
                  priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                },
                required: ['title', 'detail', 'priority'],
              },
            },
            visualAnnotations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  kind: { type: Type.STRING, enum: ['fix', 'keep'] },
                  priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                  areaLabel: { type: Type.STRING },
                  instruction: { type: Type.STRING },
                  box: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                },
                required: ['kind', 'priority', 'areaLabel', 'instruction', 'box'],
              },
            },
          },
          required: [
            'visualConsistencyScore',
            'silentSellingScore',
            'overallScore',
            'verdict',
            'executiveSummary',
            'dimensions',
            'silentSellingDimensions',
            'segmentClashDetected',
            'segmentClashRecommendation',
            'vpTests',
            'copyRevisionKit',
            'detectedColors',
            'strengths',
            'deviations',
            'actionItems',
            'visualAnnotations',
          ],
        },
      },
    });

    const rawJson = (response.text || '').trim();
    if (!rawJson) {
      throw new Error('Sistem tidak mengembalikan hasil audit.');
    }

    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const visualConsistencyScore = clampScore(parsed.visualConsistencyScore ?? parsed.overallScore);
    const silentSellingScore = clampScore(parsed.silentSellingScore ?? parsed.overallScore);
    const overallScore = Math.round((visualConsistencyScore + silentSellingScore) / 2);
    const verdict =
      overallScore >= 80 ? 'on-brand' : overallScore >= 60 ? 'needs-adjustment' : 'off-brand';

    const rawDimensions = Array.isArray(parsed.dimensions) ? parsed.dimensions : [];
    const normalizedDimensions = rawDimensions.map((d: Record<string, unknown>) => ({
      key: String(d.key || 'visual-style'),
      label: String(d.label || 'Dimensi'),
      score: clampScore(d.score),
      note: String(d.note || ''),
    }));

    const rawSilentDims = Array.isArray(parsed.silentSellingDimensions)
      ? parsed.silentSellingDimensions
      : [];
    const normalizedSilentDims = rawSilentDims.map((d: Record<string, unknown>) => ({
      key: String(d.key || 'hook-3s'),
      label: String(d.label || 'Silent Selling'),
      score: clampScore(d.score),
      note: String(d.note || ''),
    }));

    const rawActions = Array.isArray(parsed.actionItems) ? parsed.actionItems : [];
    const normalizedActions = rawActions.map((a: Record<string, unknown>, idx: number) => ({
      id: `qact_${Date.now()}_${idx}`,
      title: String(a.title || 'Perbaikan Visual'),
      detail: String(a.detail || ''),
      priority: a.priority === 'high' || a.priority === 'low' ? a.priority : 'medium',
      done: false,
    }));

    const rawColors = Array.isArray(parsed.detectedColors) ? parsed.detectedColors : [];
    const normalizedColors = rawColors
      .map(String)
      .map(c => c.trim())
      .filter(c => /^#?[0-9a-fA-F]{6}$/.test(c))
      .map(c => (c.startsWith('#') ? c.toUpperCase() : `#${c.toUpperCase()}`))
      .slice(0, 6);

    const rawAnns = Array.isArray(parsed.visualAnnotations) ? parsed.visualAnnotations : [];
    const sanitizedAnns = rawAnns
      .map((item: Record<string, unknown>, idx: number) => {
        const rawBox = Array.isArray(item.box) ? item.box.map(Number) : [];
        if (rawBox.length < 4 || rawBox.some(v => !Number.isFinite(v))) return null;
        const clampCoord = (n: number) => Math.max(0, Math.min(1000, Math.round(n)));
        let [ymin, xmin, ymax, xmax] = rawBox.slice(0, 4).map(clampCoord);
        if (ymax < ymin) [ymin, ymax] = [ymax, ymin];
        if (xmax < xmin) [xmin, xmax] = [xmax, xmin];
        if (ymax - ymin < 35) ymax = Math.min(1000, ymin + 45);
        if (xmax - xmin < 35) xmax = Math.min(1000, xmin + 45);
        return {
          id: `qann_${Date.now()}_${idx}`,
          pinNumber: idx + 1,
          kind: item.kind === 'keep' ? 'keep' : 'fix',
          priority: item.priority === 'high' || item.priority === 'low' ? item.priority : 'medium',
          areaLabel: String(item.areaLabel || 'Area Revisi').slice(0, 60),
          instruction: String(item.instruction || ''),
          box: [ymin, xmin, ymax, xmax] as [number, number, number, number],
        };
      })
      .filter(Boolean);
    sanitizedAnns.sort((a, b) => (a!.kind === b!.kind ? 0 : a!.kind === 'fix' ? -1 : 1));
    const normalizedAnnotations = sanitizedAnns
      .slice(0, 7)
      .map((it, idx) => ({ ...it!, pinNumber: idx + 1 }));

    const nextUsed = incrementIpUsage(ip, now);
    const remainingAttempts = Math.max(0, cfg.maxAttempts - nextUsed);

    res.status(200).json({
      ok: true,
      remainingAttempts,
      maxAttempts: cfg.maxAttempts,
      audit: {
        overallScore,
        visualConsistencyScore,
        silentSellingScore,
        verdict,
        executiveSummary: String(parsed.executiveSummary || ''),
        dimensions: normalizedDimensions,
        silentSellingDimensions: normalizedSilentDims,
        segmentClashDetected: Boolean(parsed.segmentClashDetected),
        segmentClashRecommendation: String(parsed.segmentClashRecommendation || ''),
        vpTests: parsed.vpTests || undefined,
        copyRevisionKit: parsed.copyRevisionKit || undefined,
        visualAnnotations: normalizedAnnotations,
        detectedColors: normalizedColors,
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
        deviations: Array.isArray(parsed.deviations) ? parsed.deviations : [],
        avoidWordsDetected: [],
        actionItems: normalizedActions,
      },
    });
  } catch (err: unknown) {
    const { status, message } = formatFriendlyServerError(
      err,
      'Gagal menjalankan Quick Audit pada desain ini.'
    );
    res.status(status).json({ ok: false, error: message });
  }
}
