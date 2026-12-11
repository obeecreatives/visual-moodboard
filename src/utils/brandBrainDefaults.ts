import {
  BrandAuditChannel,
  BrandBrainProfile,
  BriefProject,
  PackagingValueProposition,
} from '../types';
import { normalizeHex } from './colorSpecs';

export interface ChannelMeta {
  id: BrandAuditChannel;
  label: string;
  shortLabel: string;
  description: string;
  placeholderTitle: string;
  supportsUrlPrimary?: boolean;
}

export const AUDIT_CHANNELS: ChannelMeta[] = [
  {
    id: 'logo',
    label: 'Logo & Identitas',
    shortLabel: 'Logo',
    description: 'Logogram, logotype, monogram, variasi warna & proporsi',
    placeholderTitle: 'Contoh: Logo Utama Versi Gelap v2',
  },
  {
    id: 'photo',
    label: 'Foto Produk & Editorial',
    shortLabel: 'Foto',
    description: 'Foto katalog, lifestyle, pencahayaan, properti & color grading',
    placeholderTitle: 'Contoh: Hero Shot Produk di Meja Kayu',
  },
  {
    id: 'poster',
    label: 'Poster, Banner & Flyer',
    shortLabel: 'Poster',
    description: 'Materi promosi cetak/digital, headline, CTA & hierarki layout',
    placeholderTitle: 'Contoh: Poster Promo Launching Varian Baru',
  },
  {
    id: 'instagram-feed',
    label: 'Feed Instagram (Grid / Post)',
    shortLabel: 'IG Feed',
    description: 'Screenshot grid profil, carousel, atau unggahan feed & caption',
    placeholderTitle: 'Contoh: Screenshot Grid 9 Post Instagram Q4',
  },
  {
    id: 'website',
    label: 'Halaman Website / Landing Page',
    shortLabel: 'Website',
    description: 'Analisa URL website dan/atau screenshot tampilan halaman penuh',
    placeholderTitle: 'Contoh: Homepage & Hero Section Website Resmi',
    supportsUrlPrimary: true,
  },
  {
    id: 'packaging',
    label: 'Kemasan & Mockup Produk',
    shortLabel: 'Kemasan',
    description: 'Desain pouch, botol, box, label & keselarasan dengan DNA brand',
    placeholderTitle: 'Contoh: Mockup Kemasan Depan Pouch 250g',
  },
  {
    id: 'other',
    label: 'Media Publikasi Lainnya',
    shortLabel: 'Lainnya',
    description: 'Pitch deck, katalog PDF, merchandise, menu, atau signage toko',
    placeholderTitle: 'Contoh: Slide Presentasi Company Profile',
  },
];

export const AUDIT_CHANNEL_MAP: Record<BrandAuditChannel, ChannelMeta> = AUDIT_CHANNELS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BrandAuditChannel, ChannelMeta>
);

export function createDefaultPackagingVP(brief?: Partial<BriefProject>): PackagingValueProposition {
  const brandName = brief?.brandName || 'Brand Klien';
  const spec = brief?.packagingSpec;
  const verificationFlags: string[] = [];

  const trustBadgeSlots: string[] = [];
  if (spec?.bpomNumber?.trim()) {
    trustBadgeSlots.push(spec.bpomNumber.trim());
  } else {
    trustBadgeSlots.push('Nomor BPOM: [Wajib Verifikasi Klien]');
    verificationFlags.push('Nomor BPOM belum tersedia [Wajib Verifikasi Klien]');
  }
  if (spec?.pirtNumber?.trim()) {
    trustBadgeSlots.push(spec.pirtNumber.trim());
  } else {
    trustBadgeSlots.push('Nomor P-IRT: [Wajib Verifikasi Klien]');
    verificationFlags.push('Nomor P-IRT belum tersedia [Wajib Verifikasi Klien]');
  }
  if (spec?.halalNumber?.trim()) {
    trustBadgeSlots.push(`HALAL ${spec.halalNumber.trim()}`);
  } else {
    trustBadgeSlots.push('Nomor Sertifikat Halal: [Wajib Verifikasi Klien]');
    verificationFlags.push('Nomor Sertifikat Halal belum tersedia [Wajib Verifikasi Klien]');
  }

  const netWeightSlot = spec?.netto?.trim()
    ? `Netto: ${spec.netto.trim()}`
    : 'Netto / Berat Bersih: [Wajib Verifikasi Klien]';
  if (!spec?.netto?.trim()) {
    verificationFlags.push('Berat bersih (Netto) per varian [Wajib Verifikasi Klien]');
  }

  const technicalProof = spec?.ingredients?.trim()
    ? spec.ingredients.trim()
    : 'Bukti bahan / proses teknis utama [Wajib Verifikasi Klien]';

  const primaryHook = spec?.tagline?.trim()
    ? spec.tagline.trim()
    : `${brandName} · Pembeda Utama [Wajib Verifikasi Klien]`;

  return {
    segments: {
      retail: `Kemasan harian / ukuran coba untuk ${spec?.targetMarketDesc || 'pembeli rumah tangga'} — tonjolkan manfaat langsung, porsi per saji, dan harga per pakai.`,
      giftHampers: `Edisi kado / hampers untuk momen spesial — tonjolkan presentasi box/finishing premium, cerita asal bahan, dan kartu ucapan tanpa harga grosir.`,
      b2bWholesale: `Kemasan curah / refill / karton untuk kafe, reseller, atau HORECA — tonjolkan efisiensi biaya per saji, konsistensi pasokan, dan MOQ [Wajib Verifikasi Klien].`,
    },
    vpOneLiner: `Untuk ${spec?.targetMarketDesc || 'pembeli yang mengutamakan kejelasan mutu'}, ${brandName} menghadirkan ${technicalProof} sehingga lebih meyakinkan sejak 3 detik pertama di rak maupun layar HP.`,
    frontOfPack: {
      primaryHook,
      technicalProof,
      trustBadgeSlots,
      netWeightSlot,
    },
    backOfPack: {
      measuredUsageSteps: [
        spec?.nutritionFacts?.trim()
          ? `Takaran acuan: ${spec.nutritionFacts.trim()}`
          : 'Takaran pasti per sajian (mis. 1 sdm / 15 ml ke 200 ml air) [Wajib Verifikasi Klien]',
        'Simpan di tempat sejuk, kering, tertutup rapat, dan jauh dari paparan sinar matahari langsung.',
      ],
      ethicsDisclaimer:
        'Produk pangan/konsumsi harian untuk membantu melengkapi kebutuhan gaya hidup sehat — bukan obat dan tidak ditujukan untuk mendiagnosis, mengobati, atau menyembuhkan penyakit tertentu.',
      verificationFlags,
    },
  };
}

export function createDefaultBrandBrain(brief?: Partial<BriefProject>): BrandBrainProfile {
  const brandName = brief?.brandName || 'Brand Klien';
  const category = brief?.category || 'Produk & Layanan';
  const spec = brief?.packagingSpec;
  const palette =
    brief?.palette && brief.palette.length > 0
      ? brief.palette.map(normalizeHex)
      : ['#2F3B25', '#6B7A4A', '#8C5E3C', '#C9B896', '#EDE6D6'];

  const lookfeelText = (brief?.lookfeel || ['Modern', 'Clean', 'Konsisten']).join(', ');
  const keywords = brief?.keywords && brief.keywords.length > 0 ? brief.keywords : ['autentik', 'berkualitas', 'konsisten'];
  const targetMarketText =
    spec?.targetMarketDesc ||
    `Segmen ${brief?.targetMarket?.economy || 'Menengah Atas'}, kelompok usia ${brief?.targetMarket?.age || 'Dewasa'}.`;

  // Extract website or IG handle hints from packagingSpec.socialMedia if present
  const socialRaw = spec?.socialMedia || '';
  const igMatch = socialRaw.match(/@[a-zA-Z0-9._]+/);
  const urlMatch = socialRaw.match(/(?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\/\S*)?/);

  return {
    profileMode: 'business',
    brandSummary:
      brief?.notes ||
      `${brandName} adalah brand di kategori ${category} dengan karakter visual ${lookfeelText.toLowerCase()}.`,
    tagline: spec?.tagline || brief?.packagingProject?.brandCopy?.tagline || `${brandName} — Kualitas yang Konsisten`,
    usp:
      spec?.ingredients
        ? `Mengunggulkan ${spec.ingredients} dengan presentasi visual ${lookfeelText.toLowerCase()}.`
        : `Identitas visual ${lookfeelText.toLowerCase()} yang mudah dikenali di seluruh titik temu pelanggan.`,
    brandPromise: 'Menghadirkan pengalaman produk, komunikasi, dan visual yang selaras di setiap kanal publikasi.',
    coreValues: keywords.slice(0, 5),
    targetAudience: targetMarketText,
    audiencePainPoints: [
      'Sulit membedakan produk berkualitas dari kompetitor generik',
      'Membutuhkan tampilan brand yang meyakinkan sebelum membeli',
    ],
    competitors: [],
    marketDifferentiator: `Gaya ${lookfeelText} dengan logo ${brief?.jenisLogo || 'identitas khas'} dan palet warna terkurasi.`,
    toneOfVoice: brief?.captionStyle || 'Hangat, jelas, informatif, dan meyakinkan tanpa terasa kaku.',
    doUseWords: keywords.slice(0, 5),
    avoidWords: ['murahan', 'abal-abal', 'asal-asalan', 'diskon gila-gilaan'],
    samplePhrases: [
      spec?.tagline || `${brandName}, dirancang untuk standar terbaik setiap hari.`,
    ],
    visualStyleRules: `Gaya visual ${lookfeelText}. Bentuk ikon: ${brief?.bentukIcon || 'Presisi dan bersih'}. ${
      spec?.colorNotes ? `Catatan warna: ${spec.colorNotes}.` : ''
    }`.trim(),
    photographyDirection: `Karakter foto ${brief?.visualPhoto?.character || 'Normal'}, rasio utama ${
      brief?.visualPhoto?.ratio || 'Square 1:1'
    }. Jaga konsistensi pencahayaan, komposisi bersih, dan harmoni dengan palet brand.`,
    visualDonts: [
      'Jangan mengubah proporsi atau menarik paksa bentuk logo',
      'Hindari warna neon atau kontras bertabrakan di luar palet utama',
      'Hindari teks menumpuk terlalu padat sehingga menurunkan keterbacaan',
    ],
    primaryColors: palette,
    typographyDisplay: brief?.fontDisplay || 'Plus Jakarta Sans',
    typographyBody: brief?.fontBody || 'DM Sans',
    logoReferenceUrl: brief?.mockupConfig?.logo || null,
    websiteUrl: urlMatch ? (urlMatch[0].startsWith('http') ? urlMatch[0] : `https://${urlMatch[0]}`) : '',
    instagramHandle: igMatch ? igMatch[0] : '',
    packagingVP: createDefaultPackagingVP(brief),
    knowledgeDocs: [],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Sync active Brief + Moodboard fields into an existing BrandBrainProfile without losing user's manual entries.
 */
export function mergeBriefIntoBrandBrain(
  brief: BriefProject,
  existing?: BrandBrainProfile
): BrandBrainProfile {
  const base = existing || createDefaultBrandBrain(brief);
  const derived = createDefaultBrandBrain(brief);

  return {
    ...base,
    tagline: brief.packagingProject?.brandCopy?.tagline || brief.packagingSpec?.tagline || base.tagline || derived.tagline,
    primaryColors:
      brief.palette && brief.palette.length > 0
        ? brief.palette.map(normalizeHex)
        : base.primaryColors,
    typographyDisplay: brief.fontDisplay || base.typographyDisplay,
    typographyBody: brief.fontBody || base.typographyBody,
    logoReferenceUrl: brief.mockupConfig?.logo || base.logoReferenceUrl,
    targetAudience: brief.packagingSpec?.targetMarketDesc || base.targetAudience || derived.targetAudience,
    toneOfVoice: brief.captionStyle || base.toneOfVoice,
    photographyDirection: derived.photographyDirection,
    coreValues:
      base.coreValues.length > 0
        ? base.coreValues
        : derived.coreValues,
    packagingVP: base.packagingVP || derived.packagingVP,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Flexible parser that can import either:
 * 1) obeecreatives BrandBrain JSON
 * 2) MARKETEAM Brand Brain backup JSON (business/personal/community profile format)
 */
export function parseExternalBrandBrainJson(
  rawText: string,
  fallbackBrief: BriefProject
): BrandBrainProfile {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('File JSON tidak valid.');
  }

  const defaults = createDefaultBrandBrain(fallbackBrief);

  // Detect nested structures (e.g. { brandBrain: {...} } or MARKETEAM { profile: {...} } / { data: {...} })
  const root =
    (parsed.brandBrain as Record<string, unknown> | undefined) ||
    (parsed.brand_brain as Record<string, unknown> | undefined) ||
    (parsed.profile as Record<string, unknown> | undefined) ||
    (parsed.briefProject && typeof parsed.briefProject === 'object'
      ? ((parsed.briefProject as Record<string, unknown>).brandBrain as Record<string, unknown> | undefined)
      : undefined) ||
    parsed;

  const asString = (val: unknown, fb = ''): string =>
    typeof val === 'string' && val.trim() ? val.trim() : fb;

  const asStringArray = (val: unknown, fb: string[] = []): string[] => {
    if (Array.isArray(val)) {
      const cleaned = val
        .map(v => (typeof v === 'string' ? v.trim() : typeof v === 'object' && v && 'name' in v ? String((v as { name: unknown }).name) : ''))
        .filter(Boolean);
      return cleaned.length > 0 ? cleaned : fb;
    }
    if (typeof val === 'string' && val.trim()) {
      return val
        .split(/[\n,;]+/)
        .map(s => s.trim())
        .filter(Boolean);
    }
    return fb;
  };

  // Handle MARKETEAM-style visual/tone sub-objects if present
  const visualObj = (root.visualIdentity || root.visual || root.visual_identity || {}) as Record<string, unknown>;
  const toneObj = (root.toneOfVoice && typeof root.toneOfVoice === 'object'
    ? root.toneOfVoice
    : root.tone && typeof root.tone === 'object'
      ? root.tone
      : {}) as Record<string, unknown>;
  const audienceObj = (root.audience && typeof root.audience === 'object'
    ? root.audience
    : root.targetAudience && typeof root.targetAudience === 'object'
      ? root.targetAudience
      : {}) as Record<string, unknown>;

  const colorsRaw: string[] = [];
  if (Array.isArray(root.primaryColors)) {
    colorsRaw.push(...root.primaryColors.map(String));
  } else if (Array.isArray(visualObj.colors)) {
    colorsRaw.push(...visualObj.colors.map(String));
  } else {
    for (const k of ['primaryColor', 'secondaryColor', 'accentColor', 'backgroundColor', 'textColor', 'primary', 'secondary', 'accent']) {
      if (typeof visualObj[k] === 'string') colorsRaw.push(visualObj[k] as string);
      if (typeof root[k] === 'string') colorsRaw.push(root[k] as string);
    }
  }
  const normalizedColors = colorsRaw
    .map(c => c.trim())
    .filter(c => /^#?[0-9a-fA-F]{3,6}$/.test(c))
    .map(normalizeHex);

  const rawMode = String(root.profileMode || root.mode || root.type || '').toLowerCase();
  const profileMode: BrandBrainProfile['profileMode'] =
    rawMode.includes('personal')
      ? 'personal'
      : rawMode.includes('comm') || rawMode.includes('komun')
        ? 'community'
        : 'business';

  return {
    ...defaults,
    profileMode,
    brandSummary: asString(
      root.brandSummary || root.description || root.about || root.story || root.bio,
      defaults.brandSummary
    ),
    tagline: asString(root.tagline || root.slogan, defaults.tagline),
    usp: asString(root.usp || root.uniqueSellingProposition || root.valueProposition, defaults.usp),
    brandPromise: asString(root.brandPromise || root.mission || root.promise, defaults.brandPromise),
    coreValues: asStringArray(root.coreValues || root.values || root.pillars, defaults.coreValues),
    targetAudience: asString(
      typeof root.targetAudience === 'string'
        ? root.targetAudience
        : audienceObj.primary || audienceObj.description || root.audienceDescription,
      defaults.targetAudience
    ),
    audiencePainPoints: asStringArray(
      root.audiencePainPoints || audienceObj.painPoints || root.painPoints,
      defaults.audiencePainPoints
    ),
    competitors: asStringArray(root.competitors || audienceObj.competitors, defaults.competitors),
    marketDifferentiator: asString(
      root.marketDifferentiator || root.differentiator || root.positioning,
      defaults.marketDifferentiator
    ),
    toneOfVoice: asString(
      typeof root.toneOfVoice === 'string'
        ? root.toneOfVoice
        : toneObj.style || toneObj.description || root.voiceStyle,
      defaults.toneOfVoice
    ),
    doUseWords: asStringArray(
      root.doUseWords || toneObj.doUse || toneObj.doWords || root.doUse,
      defaults.doUseWords
    ),
    avoidWords: asStringArray(
      root.avoidWords || toneObj.avoidWords || toneObj.dontUse || root.dontUse,
      defaults.avoidWords
    ),
    samplePhrases: asStringArray(
      root.samplePhrases || toneObj.examples || root.keyMessages,
      defaults.samplePhrases
    ),
    visualStyleRules: asString(
      root.visualStyleRules || visualObj.style || visualObj.guidelines || root.visualGuidelines,
      defaults.visualStyleRules
    ),
    photographyDirection: asString(
      root.photographyDirection || visualObj.photography || visualObj.photoStyle,
      defaults.photographyDirection
    ),
    visualDonts: asStringArray(
      root.visualDonts || visualObj.donts || visualObj.avoidVisuals,
      defaults.visualDonts
    ),
    primaryColors: normalizedColors.length > 0 ? normalizedColors.slice(0, 6) : defaults.primaryColors,
    typographyDisplay: asString(
      root.typographyDisplay || visualObj.headingFont || visualObj.fontDisplay,
      defaults.typographyDisplay
    ),
    typographyBody: asString(
      root.typographyBody || visualObj.bodyFont || visualObj.fontBody,
      defaults.typographyBody
    ),
    logoReferenceUrl:
      typeof root.logoReferenceUrl === 'string'
        ? root.logoReferenceUrl
        : typeof visualObj.logoUrl === 'string'
          ? visualObj.logoUrl
          : defaults.logoReferenceUrl,
    websiteUrl: asString(root.websiteUrl || root.website || root.url, defaults.websiteUrl),
    instagramHandle: asString(root.instagramHandle || root.instagram, defaults.instagramHandle),
    packagingVP:
      root.packagingVP && typeof root.packagingVP === 'object'
        ? {
            ...(defaults.packagingVP || createDefaultPackagingVP(fallbackBrief)),
            ...(root.packagingVP as Partial<PackagingValueProposition>),
          }
        : defaults.packagingVP,
    knowledgeDocs: Array.isArray(root.knowledgeDocs) ? root.knowledgeDocs : defaults.knowledgeDocs,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Resize and compress uploaded images client-side so multimodal AI analysis is crisp
 * and stored audit previews never exceed localStorage limits.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1280,
  quality = 0.82
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat dimuat.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        // Preserve transparent PNGs if small, otherwise JPEG for compact high-res payload
        const usePng = file.type === 'image/png' && targetW <= 900 && targetH <= 900;
        const mimeType = usePng ? 'image/png' : 'image/jpeg';
        if (!usePng) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ dataUrl, base64, mimeType });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Create a lightweight thumbnail data URL for localStorage history persistence.
 */
export async function createCompactThumbnail(
  dataUrl: string,
  maxDim = 360
): Promise<string> {
  return new Promise(resolve => {
    const img = new Image();
    img.onerror = () => resolve(dataUrl);
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.src = dataUrl;
  });
}
