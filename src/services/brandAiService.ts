import {
  BrandAuditChannel,
  BrandAuditRecord,
  BrandBrainProfile,
  BriefProject,
  VisualAuditAnnotation,
} from '../types';

export interface ExtractBrandBrainRequest {
  brandName: string;
  category?: string;
  websiteUrl?: string;
  rawText?: string;
  briefContext?: {
    clientName?: string;
    notes?: string;
    lookfeel?: string[];
    captionStyle?: string;
    targetMarketEconomy?: string;
    targetMarketAge?: string;
    packagingSpec?: BriefProject['packagingSpec'];
  };
  fileBase64?: string;
  fileMimeType?: string;
  pdfFile?: {
    name?: string;
    base64: string;
    mimeType: 'application/pdf';
  };
  visualFiles?: Array<{
    name?: string;
    base64: string;
    mimeType: string;
  }>;
}

export interface ExtractBrandBrainResponse {
  ok: boolean;
  extracted?: Partial<BrandBrainProfile> & { knowledgeSummary?: string };
  error?: string;
}

export interface AnalyzeBrandAssetRequest {
  brief: BriefProject;
  brandBrain: BrandBrainProfile;
  channel: BrandAuditChannel;
  assetTitle: string;
  imageBase64?: string;
  imageMimeType?: string;
  brandLogoBase64?: string;
  brandLogoMimeType?: string;
  websiteUrl?: string;
  copyText?: string;
}

export interface AnalyzeBrandAssetResponse {
  ok: boolean;
  audit?: Omit<BrandAuditRecord, 'id' | 'channel' | 'assetTitle' | 'assetPreviewUrl' | 'analyzedAt'> & {
    validatedUrl?: string;
  };
  error?: string;
}

export interface AnnotateBrandAssetRequest {
  brandName: string;
  assetTitle: string;
  imageBase64: string;
  imageMimeType: string;
  executiveSummary?: string;
  segmentClashRecommendation?: string;
  copyRevisionKit?: BrandAuditRecord['copyRevisionKit'];
  actionItems?: BrandAuditRecord['actionItems'];
  strengths?: string[];
}

export interface AnnotateBrandAssetResponse {
  ok: boolean;
  annotations?: VisualAuditAnnotation[];
  error?: string;
}

// Keep image payloads comfortably below Vercel's 4.5 MB serverless body limit while keeping crisp detail
const MAX_OPTIMIZED_IMAGE_B64_CHARS = 1_800_000;

async function optimizeImageBase64ForUpload(
  base64?: string,
  mimeType?: string,
  maxEdge = 1600
): Promise<{ base64?: string; mimeType?: string }> {
  if (!base64 || !mimeType) return { base64, mimeType };
  const cleanMime = mimeType.trim().toLowerCase();
  if (!cleanMime.startsWith('image/')) {
    return { base64, mimeType: cleanMime };
  }

  const cleanB64 = base64.replace(/^data:[^;]+;base64,/, '').trim();
  if (cleanB64.length <= MAX_OPTIMIZED_IMAGE_B64_CHARS || typeof document === 'undefined') {
    return { base64: cleanB64, mimeType: cleanMime };
  }

  try {
    const dataUrl = `data:${cleanMime};base64,${cleanB64}`;
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = dataUrl;
    });

    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || maxEdge) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || maxEdge) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { base64: cleanB64, mimeType: cleanMime };

    // Fill light neutral background before JPEG export in case source PNG has transparency
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let encoded = canvas.toDataURL('image/jpeg', 0.84);
    let stripped = encoded.replace(/^data:image\/jpeg;base64,/, '');
    if (stripped.length > MAX_OPTIMIZED_IMAGE_B64_CHARS) {
      encoded = canvas.toDataURL('image/jpeg', 0.72);
      stripped = encoded.replace(/^data:image\/jpeg;base64,/, '');
    }

    return { base64: stripped, mimeType: 'image/jpeg' };
  } catch {
    return { base64: cleanB64, mimeType: cleanMime };
  }
}

async function parseApiJsonResponse<T extends { ok?: boolean; error?: string }>(
  res: Response,
  fallbackMessage: string
): Promise<T> {
  const rawText = await res.text();
  const trimmed = rawText.trim();

  if (!trimmed) {
    if (res.status === 413) {
      throw new Error(
        'Ukuran file terlalu besar untuk dikirim ke server. Gunakan gambar atau PDF di bawah 3 MB lalu coba lagi.'
      );
    }
    if (res.status === 504) {
      throw new Error(
        'Waktu tunggu server habis saat memproses materi. Perkecil ukuran file atau coba ulang beberapa saat lagi.'
      );
    }
    if (res.status === 404 || res.status === 405) {
      throw new Error(
        'Layanan server API belum aktif pada deployment ini. Pastikan perubahan terbaru sudah di-deploy ulang.'
      );
    }
    throw new Error(`${fallbackMessage} (Server mengembalikan respons kosong — HTTP ${res.status}).`);
  }

  try {
    const parsed = JSON.parse(trimmed) as T;
    if (!res.ok || parsed.ok === false) {
      throw new Error(parsed.error || fallbackMessage);
    }
    return parsed;
  } catch (err: unknown) {
    // Re-throw structured errors raised right above
    if (err instanceof Error && !(err instanceof SyntaxError)) {
      throw err;
    }

    if (res.status === 413 || /payload_too_large|entity too large|request entity/i.test(trimmed)) {
      throw new Error(
        'Ukuran file terlalu besar untuk dikirim ke server. Gunakan gambar atau PDF di bawah 3 MB lalu coba lagi.'
      );
    }
    if (res.status === 504 || /invocation_timeout|gateway timeout|timed out/i.test(trimmed)) {
      throw new Error(
        'Waktu tunggu server habis saat memproses materi. Perkecil ukuran file atau coba ulang beberapa saat lagi.'
      );
    }
    if (/^<!doctype|^<html/i.test(trimmed)) {
      throw new Error(
        'Permintaan ke server API dialihkan ke halaman web. Pastikan routing API pada Vercel sudah ter-deploy ulang.'
      );
    }
    throw new Error(`${fallbackMessage} (Respons server tidak valid — HTTP ${res.status}).`);
  }
}

export async function checkAiServerHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, aiConfigured: false };
    const text = await res.text();
    if (!text.trim()) return { ok: false, aiConfigured: false };
    return JSON.parse(text) as { ok: boolean; aiConfigured: boolean };
  } catch {
    return { ok: false, aiConfigured: false };
  }
}

export async function extractBrandBrainViaAi(
  payload: ExtractBrandBrainRequest
): Promise<ExtractBrandBrainResponse> {
  const optimizedLegacyFile = await optimizeImageBase64ForUpload(
    payload.fileBase64,
    payload.fileMimeType,
    1600
  );

  const optimizedVisuals = payload.visualFiles && payload.visualFiles.length > 0
    ? await Promise.all(
        payload.visualFiles.slice(0, 3).map(async item => {
          const opt = await optimizeImageBase64ForUpload(item.base64, item.mimeType, 1280);
          return {
            name: item.name,
            base64: opt.base64 || item.base64,
            mimeType: opt.mimeType || item.mimeType,
          };
        })
      )
    : undefined;

  const bodyJson = JSON.stringify({
    ...payload,
    fileBase64: optimizedLegacyFile.base64,
    fileMimeType: optimizedLegacyFile.mimeType,
    pdfFile: payload.pdfFile,
    visualFiles: optimizedVisuals,
  });

  if (bodyJson.length > 4_300_000) {
    throw new Error(
      'Total ukuran file PDF dan gambar gabungan melebihi batas pengiriman server (±3,2 MB). Kompres file PDF atau kurangi jumlah gambar lalu coba lagi.'
    );
  }

  const res = await fetch('/api/brand-brain/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: bodyJson,
  });

  return parseApiJsonResponse<ExtractBrandBrainResponse>(
    res,
    'Gagal mengekstrak Brand Brain secara otomatis.'
  );
}

export async function analyzeBrandAssetViaAi(
  payload: AnalyzeBrandAssetRequest
): Promise<AnalyzeBrandAssetResponse> {
  const [optimizedAsset, optimizedLogo] = await Promise.all([
    optimizeImageBase64ForUpload(payload.imageBase64, payload.imageMimeType, 1600),
    optimizeImageBase64ForUpload(payload.brandLogoBase64, payload.brandLogoMimeType, 800),
  ]);

  const res = await fetch('/api/brand-audit/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      brandName: payload.brief.brandName,
      clientName: payload.brief.clientName,
      category: payload.brief.category,
      packagingSpec: payload.brief.packagingSpec,
      brandBrain: payload.brandBrain,
      channel: payload.channel,
      assetTitle: payload.assetTitle,
      imageBase64: optimizedAsset.base64,
      imageMimeType: optimizedAsset.mimeType,
      brandLogoBase64: optimizedLogo.base64,
      brandLogoMimeType: optimizedLogo.mimeType,
      websiteUrl: payload.websiteUrl,
      copyText: payload.copyText,
    }),
  });

  return parseApiJsonResponse<AnalyzeBrandAssetResponse>(
    res,
    'Gagal menjalankan analisa visual brand.'
  );
}

export async function annotateBrandAssetViaAi(
  payload: AnnotateBrandAssetRequest
): Promise<AnnotateBrandAssetResponse> {
  const optimizedAsset = await optimizeImageBase64ForUpload(
    payload.imageBase64,
    payload.imageMimeType,
    1600
  );

  const res = await fetch('/api/brand-audit/annotate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      imageBase64: optimizedAsset.base64 || payload.imageBase64,
      imageMimeType: optimizedAsset.mimeType || payload.imageMimeType,
    }),
  });

  return parseApiJsonResponse<AnnotateBrandAssetResponse>(
    res,
    'Gagal memetakan anotasi visual redline.'
  );
}

// ============================================================================
// Quick Audit Terbatas (/coba) Client Helpers
// ============================================================================

export interface QuickAuditPublicConfig {
  ok: boolean;
  enabled: boolean;
  batchLabel: string;
  maxAttempts: number;
  remainingAttempts: number;
  whatsappNumber: string;
  instagramHandle: string;
  serviceReady: boolean;
}

export interface QuickAuditVerifyResponse {
  ok: boolean;
  closed?: boolean;
  batchLabel?: string;
  maxAttempts?: number;
  remainingAttempts?: number;
  error?: string;
}

export interface QuickAuditAnalyzeRequest {
  accessCode: string;
  channel: 'packaging' | 'poster' | 'instagram-feed';
  productName: string;
  targetAudience?: string;
  keyBenefit?: string;
  imageBase64: string;
  imageMimeType: string;
}

export interface QuickAuditAnalyzeResponse {
  ok: boolean;
  closed?: boolean;
  quotaExceeded?: boolean;
  remainingAttempts?: number;
  maxAttempts?: number;
  audit?: Omit<BrandAuditRecord, 'id' | 'channel' | 'assetTitle' | 'assetPreviewUrl' | 'analyzedAt'>;
  error?: string;
}

export async function fetchQuickAuditConfig(): Promise<QuickAuditPublicConfig> {
  const res = await fetch('/api/quick-audit/config', { cache: 'no-store' });
  return parseApiJsonResponse<QuickAuditPublicConfig>(
    res,
    'Gagal memuat status halaman Quick Audit.'
  );
}

export async function verifyQuickAuditCode(accessCode: string): Promise<QuickAuditVerifyResponse> {
  const res = await fetch('/api/quick-audit/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accessCode: accessCode.trim() }),
  });
  return parseApiJsonResponse<QuickAuditVerifyResponse>(
    res,
    'Kode akses tidak valid.'
  );
}

export async function runQuickAuditAnalysis(
  payload: QuickAuditAnalyzeRequest
): Promise<QuickAuditAnalyzeResponse> {
  const optimized = await optimizeImageBase64ForUpload(
    payload.imageBase64,
    payload.imageMimeType,
    1400
  );

  const bodyJson = JSON.stringify({
    accessCode: payload.accessCode.trim(),
    channel: payload.channel,
    productName: payload.productName.trim(),
    targetAudience: payload.targetAudience?.trim() || '',
    keyBenefit: payload.keyBenefit?.trim() || '',
    imageBase64: optimized.base64 || payload.imageBase64,
    imageMimeType: optimized.mimeType || payload.imageMimeType,
  });

  if (bodyJson.length > 4_300_000) {
    throw new Error(
      'Ukuran gambar terlalu besar untuk dikirim ke server. Pilih gambar di bawah 3 MB lalu coba lagi.'
    );
  }

  const res = await fetch('/api/quick-audit/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: bodyJson,
  });

  return parseApiJsonResponse<QuickAuditAnalyzeResponse>(
    res,
    'Gagal menjalankan Quick Audit pada desain Anda.'
  );
}

