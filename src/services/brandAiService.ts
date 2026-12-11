import {
  BrandAuditChannel,
  BrandAuditRecord,
  BrandBrainProfile,
  BriefProject,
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

export async function checkAiServerHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, aiConfigured: false };
    return (await res.json()) as { ok: boolean; aiConfigured: boolean };
  } catch {
    return { ok: false, aiConfigured: false };
  }
}

export async function extractBrandBrainViaAi(
  payload: ExtractBrandBrainRequest
): Promise<ExtractBrandBrainResponse> {
  const res = await fetch('/api/brand-brain/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as ExtractBrandBrainResponse;
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Gagal mengekstrak Brand Brain dengan AI.');
  }
  return data;
}

export async function analyzeBrandAssetViaAi(
  payload: AnalyzeBrandAssetRequest
): Promise<AnalyzeBrandAssetResponse> {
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
      imageBase64: payload.imageBase64,
      imageMimeType: payload.imageMimeType,
      brandLogoBase64: payload.brandLogoBase64,
      brandLogoMimeType: payload.brandLogoMimeType,
      websiteUrl: payload.websiteUrl,
      copyText: payload.copyText,
    }),
  });
  const data = (await res.json()) as AnalyzeBrandAssetResponse;
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Gagal menjalankan analisa visual brand.');
  }
  return data;
}
