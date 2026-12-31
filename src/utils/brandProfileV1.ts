import {
  BrandBrainProfile,
  BrandProfileFontStyle,
  BrandProfileLayoutStyle,
  BrandProfileMode,
  BrandProfileTargetAudienceV1,
  BrandProfileVisualIdentityV1,
  BriefProject,
  MockupConfig,
  PackagingProject,
  PackagingValueProposition,
  PersonalityScores,
  TargetMarket,
  VisualPhotoGuide,
} from '../types';
import { APP_BRAND } from '../config/appBrand';
import { createDefaultBrandBrain, createDefaultPackagingVP } from './brandBrainDefaults';
import { normalizeHex } from './colorSpecs';

export const BRAND_PROFILE_SCHEMA_VERSION = 'brand-profile.v1' as const;

export interface BrandProfileToneOfVoiceV1 {
  style: string;
  doUse: string[];
  avoidWords: string[];
}

export interface BrandProfileStudioExtension {
  personality?: PersonalityScores;
  lookfeel?: string[];
  jenisLogo?: string;
  bentukIcon?: string;
  targetMarket?: TargetMarket;
  visualPhoto?: VisualPhotoGuide;
  palette?: string[];
  fontDisplay?: string;
  fontBody?: string;
  keywords?: string[];
  refImages?: string[];
  mockupConfig?: Partial<MockupConfig>;
  dielineConfig?: PackagingProject;
  packagingVP?: PackagingValueProposition;
  tagline?: string;
  brandPromise?: string;
  coreValues?: string[];
  marketDifferentiator?: string;
  samplePhrases?: string[];
  visualStyleRules?: string;
  photographyDirection?: string;
  visualDonts?: string[];
  websiteUrl?: string;
  instagramHandle?: string;
}

export interface BrandProfileV1Document {
  schemaVersion: typeof BRAND_PROFILE_SCHEMA_VERSION;
  exportedAt: string;
  sourceApp: string;
  id: string;
  brandName: string;
  brandMode: BrandProfileMode;
  industryNiche: string;
  productDetails: string;
  usp: string;
  competitors: string[];
  defaultLanguage: 'id' | 'en';
  targetAudience: BrandProfileTargetAudienceV1;
  toneOfVoice: BrandProfileToneOfVoiceV1;
  visualIdentity: BrandProfileVisualIdentityV1;
  // Field opsional lanjutan yang disimpan utuh saat round-trip lintas workflow
  personalProfile?: Record<string, unknown>;
  showcaseProjects?: unknown[];
  characterAssets?: unknown[];
  knowledgeDocs?: BrandBrainProfile['knowledgeDocs'];
  valuePropositionArchitecture?: Record<string, unknown>;
  researchMemory?: Record<string, unknown>;
  // Ekstensi khusus Studio Kemasan
  studioProfile?: BrandProfileStudioExtension;
}

export interface BrandProfileMappedFieldItem {
  label: string;
  value: string;
  group: 'core' | 'audience' | 'visual' | 'studio' | 'roundtrip';
}

export interface BrandProfileImportPreview {
  schemaVersion: string;
  sourceApp: string;
  detectedFormat: 'brand-profile.v1' | 'legacy-brand-brain' | 'external-json';
  brandName: string;
  brandMode: BrandProfileMode;
  industryNiche: string;
  colors: string[];
  mappedFields: BrandProfileMappedFieldItem[];
  preservedRoundTripKeys: string[];
  hasStudioProfile: boolean;
  warnings: string[];
}

export interface BrandProfileImportResult {
  brandBrain: BrandBrainProfile;
  briefPatch: Partial<BriefProject>;
  preview: BrandProfileImportPreview;
}

const VALID_FONT_STYLES: BrandProfileFontStyle[] = [
  'modern-sans',
  'editorial-serif',
  'editorial-soft',
  'bold-promo',
];

const VALID_LAYOUT_STYLES: BrandProfileLayoutStyle[] = [
  'editorial-card',
  'minimal-frame',
  'bold-split',
];

export function inferFontStyleFromFonts(fontDisplay: string): BrandProfileFontStyle {
  const f = (fontDisplay || '').toLowerCase();
  if (f.includes('playfair') || f.includes('cormorant') || f.includes('dm serif')) {
    return 'editorial-serif';
  }
  if (f.includes('fraunces') || f.includes('lora')) {
    return 'editorial-soft';
  }
  if (f.includes('syne') || f.includes('oswald') || f.includes('barlow') || f.includes('fredoka')) {
    return 'bold-promo';
  }
  return 'modern-sans';
}

export function mapFontStyleToFonts(fontStyle?: BrandProfileFontStyle): { display: string; body: string } {
  switch (fontStyle) {
    case 'editorial-serif':
      return { display: 'Playfair Display', body: 'Plus Jakarta Sans' };
    case 'editorial-soft':
      return { display: 'Lora', body: 'DM Sans' };
    case 'bold-promo':
      return { display: 'Syne', body: 'Inter' };
    case 'modern-sans':
    default:
      return { display: 'Space Grotesk', body: 'Inter' };
  }
}

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
}

function asStringArray(val: unknown, fallback: string[] = []): string[] {
  if (Array.isArray(val)) {
    const cleaned = val
      .map(v => {
        if (typeof v === 'string') return v.trim();
        if (v && typeof v === 'object' && 'name' in v) return String((v as { name: unknown }).name || '').trim();
        if (v && typeof v === 'object' && 'label' in v) return String((v as { label: unknown }).label || '').trim();
        return '';
      })
      .filter(Boolean);
    return cleaned.length > 0 ? Array.from(new Set(cleaned)) : fallback;
  }
  if (typeof val === 'string' && val.trim()) {
    const split = val
      .split(/[\n,;]+/)
      .map(s => s.trim())
      .filter(Boolean);
    return split.length > 0 ? Array.from(new Set(split)) : fallback;
  }
  return fallback;
}

function asHexColor(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#?[0-9a-fA-F]{3,6}$/.test(val.trim())) {
    return normalizeHex(val.trim());
  }
  return normalizeHex(fallback);
}

function normalizeBrandMode(raw: unknown, fallback: BrandProfileMode = 'business'): BrandProfileMode {
  const s = String(raw || '').toLowerCase();
  if (s.includes('personal')) return 'personal';
  if (s.includes('comm') || s.includes('komun')) return 'community';
  if (s.includes('bus') || s.includes('bisnis') || s.includes('produk')) return 'business';
  return fallback;
}

function sanitizeOptionalRecord(val: unknown): Record<string, unknown> | undefined {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return undefined;
}

function sanitizeOptionalArray(val: unknown): unknown[] | undefined {
  if (Array.isArray(val)) {
    return val;
  }
  return undefined;
}

/**
 * Mengekspor proyek Brief + Brand Brain aktif ke format standar netral `brand-profile.v1.json`.
 * Menjaga field opsional lanjutan tetap utuh untuk round-trip lintas workflow tanpa lock-in.
 */
export function exportBriefToBrandProfileV1(
  brief: BriefProject,
  brainInput?: BrandBrainProfile
): BrandProfileV1Document {
  const brain = brainInput || brief.brandBrain || createDefaultBrandBrain(brief);
  const packagingVP = brain.packagingVP || createDefaultPackagingVP(brief);
  const palette = (brain.primaryColors && brain.primaryColors.length > 0
    ? brain.primaryColors
    : brief.palette && brief.palette.length > 0
      ? brief.palette
      : ['#0d0d0d', '#e31e2b', '#f8f9fa', '#334155', '#94a3b8']
  ).map(normalizeHex);

  const primaryColor = brain.visualIdentityV1?.primaryColor || palette[0] || '#0d0d0d';
  const secondaryColor = brain.visualIdentityV1?.secondaryColor || palette[1] || palette[0] || '#e31e2b';
  const accentColor = brain.visualIdentityV1?.accentColor || palette[2] || secondaryColor;
  const textColor = brain.visualIdentityV1?.textColor || '#0f172a';
  const fontStyle =
    brain.visualIdentityV1?.fontStyle ||
    inferFontStyleFromFonts(brain.typographyDisplay || brief.fontDisplay);
  const layoutStyle = brain.visualIdentityV1?.layoutStyle || 'editorial-card';

  const demographics =
    brain.targetAudienceDetail?.demographics ||
    brain.targetAudience ||
    `Segmen ${brief.targetMarket.economy}, usia ${brief.targetMarket.age}`;
  const psychographics =
    brain.targetAudienceDetail?.psychographics ||
    brief.packagingSpec?.targetMarketDesc ||
    brain.marketDifferentiator ||
    '';
  const corePainPoints =
    brain.audiencePainPoints.length > 0
      ? brain.audiencePainPoints
      : brain.targetAudienceDetail?.corePainPoints || [];

  const doc: BrandProfileV1Document = {
    schemaVersion: BRAND_PROFILE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    sourceApp: `${APP_BRAND.appName} — ${APP_BRAND.productSubtitle}`,
    id: brief.id,
    brandName: brief.brandName,
    brandMode: brain.profileMode || 'business',
    industryNiche: brain.industryNiche || brief.category || 'Produk & Layanan',
    productDetails: brain.brandSummary || brief.notes || '',
    usp: brain.usp || '',
    competitors: brain.competitors || [],
    defaultLanguage: brain.defaultLanguage === 'en' ? 'en' : 'id',
    targetAudience: {
      demographics,
      psychographics,
      corePainPoints,
    },
    toneOfVoice: {
      style: brain.toneOfVoice || brief.captionStyle || '',
      doUse: brain.doUseWords || [],
      avoidWords: brain.avoidWords || [],
    },
    visualIdentity: {
      primaryColor: normalizeHex(primaryColor),
      secondaryColor: normalizeHex(secondaryColor),
      accentColor: normalizeHex(accentColor),
      textColor: normalizeHex(textColor),
      fontStyle,
      layoutStyle,
      ...(brain.logoReferenceUrl || brain.visualIdentityV1?.logoDataUrl
        ? { logoDataUrl: brain.logoReferenceUrl || brain.visualIdentityV1?.logoDataUrl }
        : {}),
      ...(brain.instagramHandle || brain.visualIdentityV1?.watermarkHandle
        ? { watermarkHandle: brain.instagramHandle || brain.visualIdentityV1?.watermarkHandle }
        : {}),
      ...(brain.visualIdentityV1?.canvaWorkspaceUrl
        ? { canvaWorkspaceUrl: brain.visualIdentityV1.canvaWorkspaceUrl }
        : {}),
    },
    ...(brain.personalProfile ? { personalProfile: brain.personalProfile } : {}),
    ...(brain.showcaseProjects ? { showcaseProjects: brain.showcaseProjects } : {}),
    ...(brain.characterAssets ? { characterAssets: brain.characterAssets } : {}),
    ...(brain.knowledgeDocs && brain.knowledgeDocs.length > 0
      ? { knowledgeDocs: brain.knowledgeDocs }
      : {}),
    ...(brain.valuePropositionArchitecture
      ? { valuePropositionArchitecture: brain.valuePropositionArchitecture }
      : {}),
    ...(brain.researchMemory ? { researchMemory: brain.researchMemory } : {}),
    studioProfile: {
      personality: brief.personality,
      lookfeel: brief.lookfeel,
      jenisLogo: brief.jenisLogo,
      bentukIcon: brief.bentukIcon,
      targetMarket: brief.targetMarket,
      visualPhoto: brief.visualPhoto,
      palette: palette.slice(0, 5),
      fontDisplay: brain.typographyDisplay || brief.fontDisplay,
      fontBody: brain.typographyBody || brief.fontBody,
      keywords: brief.keywords,
      refImages: brief.refImages,
      mockupConfig: brief.mockupConfig,
      ...(brief.packagingProject ? { dielineConfig: brief.packagingProject } : {}),
      packagingVP,
      tagline: brain.tagline,
      brandPromise: brain.brandPromise,
      coreValues: brain.coreValues,
      marketDifferentiator: brain.marketDifferentiator,
      samplePhrases: brain.samplePhrases,
      visualStyleRules: brain.visualStyleRules,
      photographyDirection: brain.photographyDirection,
      visualDonts: brain.visualDonts,
      websiteUrl: brain.websiteUrl,
      instagramHandle: brain.instagramHandle,
    },
  };

  return doc;
}

/**
 * Mengurai file JSON (`brand-profile.v1.json`, format Brand Brain lama, atau format eksternal lain)
 * beserta pratinjau field yang berhasil dipetakan sebelum menimpa data proyek aktif.
 */
export function parseBrandProfileV1WithPreview(
  rawText: string,
  fallbackBrief: BriefProject
): BrandProfileImportResult {
  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(rawText);
  } catch {
    throw new Error('File JSON tidak dapat dibaca. Pastikan format JSON valid.');
  }

  if (!parsedUnknown || typeof parsedUnknown !== 'object' || Array.isArray(parsedUnknown)) {
    throw new Error('Struktur root JSON harus berupa objek Brand Profile.');
  }

  const parsed = parsedUnknown as Record<string, unknown>;
  const defaults = createDefaultBrandBrain(fallbackBrief);

  // Deteksi apakah format standar v1 atau format bersarang lama ({ brandBrain }, { profile }, dll.)
  const schemaVersion = asString(parsed.schemaVersion, '');
  const sourceApp = asString(parsed.sourceApp, 'Dokumen JSON Eksternal');
  const isV1 = schemaVersion === BRAND_PROFILE_SCHEMA_VERSION;
  const nestedBrain = sanitizeOptionalRecord(
    parsed.brandBrain || parsed.brand_brain || parsed.profile
  );
  const isLegacyWrapped = !isV1 && Boolean(nestedBrain);
  const root: Record<string, unknown> = isV1 ? parsed : nestedBrain || parsed;

  const studioObj = sanitizeOptionalRecord(
    parsed.studioProfile ||
      parsed.packagingProfile ||
      root.studioProfile ||
      root.packagingProfile
  );

  const visualObj = sanitizeOptionalRecord(
    root.visualIdentity || root.visual || root.visual_identity || parsed.visualIdentity
  ) || {};

  const toneObj = sanitizeOptionalRecord(
    typeof root.toneOfVoice === 'object' ? root.toneOfVoice : root.tone
  ) || {};

  const audienceObj = sanitizeOptionalRecord(
    typeof root.targetAudience === 'object'
      ? root.targetAudience
      : root.audience
  ) || {};

  // 1. Identitas & mode
  const brandName = asString(parsed.brandName || root.brandName || root.name, fallbackBrief.brandName);
  const brandMode = normalizeBrandMode(
    root.brandMode || parsed.brandMode || root.profileMode || root.mode || root.type,
    defaults.profileMode
  );
  const industryNiche = asString(
    root.industryNiche || parsed.industryNiche || parsed.category || root.category,
    fallbackBrief.category
  );
  const defaultLanguage: 'id' | 'en' =
    String(root.defaultLanguage || parsed.defaultLanguage || 'id').toLowerCase() === 'en' ? 'en' : 'id';

  const productDetails = asString(
    root.productDetails ||
      parsed.productDetails ||
      root.brandSummary ||
      root.description ||
      root.about ||
      root.story ||
      root.bio,
    defaults.brandSummary
  );
  const usp = asString(
    root.usp || root.uniqueSellingProposition || root.valueProposition,
    defaults.usp
  );
  const competitors = asStringArray(
    root.competitors || audienceObj.competitors,
    defaults.competitors
  );

  // 2. Target Audience normalization (menerima string lama atau objek v1)
  const demographics = asString(
    audienceObj.demographics ||
      audienceObj.primary ||
      audienceObj.description ||
      (typeof root.targetAudience === 'string' ? root.targetAudience : '') ||
      root.audienceDescription,
    defaults.targetAudience
  );
  const psychographics = asString(
    audienceObj.psychographics || audienceObj.interests || audienceObj.behavior,
    ''
  );
  const corePainPoints = asStringArray(
    audienceObj.corePainPoints ||
      audienceObj.painPoints ||
      root.audiencePainPoints ||
      root.painPoints,
    defaults.audiencePainPoints
  );
  const combinedTargetAudience = psychographics
    ? `${demographics}${demographics.endsWith('.') ? '' : '.'} ${psychographics}`.trim()
    : demographics;

  // 3. Tone of Voice normalization
  const toneStyle = asString(
    typeof root.toneOfVoice === 'string'
      ? root.toneOfVoice
      : toneObj.style || toneObj.description || root.voiceStyle,
    defaults.toneOfVoice
  );
  const doUseWords = asStringArray(
    toneObj.doUse || root.doUseWords || toneObj.doWords || root.doUse,
    defaults.doUseWords
  );
  const avoidWords = asStringArray(
    toneObj.avoidWords || root.avoidWords || toneObj.dontUse || root.dontUse,
    defaults.avoidWords
  );

  // 4. Visual Identity normalization
  const rawFontStyle = asString(visualObj.fontStyle, '') as BrandProfileFontStyle;
  const fontStyle: BrandProfileFontStyle = VALID_FONT_STYLES.includes(rawFontStyle)
    ? rawFontStyle
    : inferFontStyleFromFonts(
        asString(
          studioObj?.fontDisplay || root.typographyDisplay || visualObj.headingFont || visualObj.fontDisplay,
          defaults.typographyDisplay
        )
      );

  const rawLayoutStyle = asString(visualObj.layoutStyle, '') as BrandProfileLayoutStyle;
  const layoutStyle: BrandProfileLayoutStyle = VALID_LAYOUT_STYLES.includes(rawLayoutStyle)
    ? rawLayoutStyle
    : 'editorial-card';

  const colorsCollected: string[] = [];
  if (Array.isArray(studioObj?.palette)) {
    colorsCollected.push(...studioObj!.palette.map(String));
  }
  if (Array.isArray(root.primaryColors)) {
    colorsCollected.push(...root.primaryColors.map(String));
  }
  if (Array.isArray(visualObj.colors)) {
    colorsCollected.push(...visualObj.colors.map(String));
  }
  for (const key of ['primaryColor', 'secondaryColor', 'accentColor', 'textColor', 'backgroundColor']) {
    if (typeof visualObj[key] === 'string') colorsCollected.push(visualObj[key] as string);
    if (typeof root[key] === 'string') colorsCollected.push(root[key] as string);
  }
  const normalizedPalette = Array.from(
    new Set(
      colorsCollected
        .map(c => c.trim())
        .filter(c => /^#?[0-9a-fA-F]{3,6}$/.test(c))
        .map(normalizeHex)
    )
  ).slice(0, 6);
  const finalColors = normalizedPalette.length > 0 ? normalizedPalette : defaults.primaryColors;

  const fontFromStyle = mapFontStyleToFonts(fontStyle);
  const typographyDisplay = asString(
    studioObj?.fontDisplay || root.typographyDisplay || visualObj.headingFont || visualObj.fontDisplay,
    VALID_FONT_STYLES.includes(rawFontStyle) ? fontFromStyle.display : defaults.typographyDisplay
  );
  const typographyBody = asString(
    studioObj?.fontBody || root.typographyBody || visualObj.bodyFont || visualObj.fontBody,
    VALID_FONT_STYLES.includes(rawFontStyle) ? fontFromStyle.body : defaults.typographyBody
  );

  const logoReferenceUrl =
    asString(visualObj.logoDataUrl || visualObj.logoUrl || root.logoReferenceUrl, '') ||
    defaults.logoReferenceUrl;

  const watermarkHandle = asString(
    visualObj.watermarkHandle || studioObj?.instagramHandle || root.instagramHandle || root.instagram,
    defaults.instagramHandle
  );
  const canvaWorkspaceUrl = asString(visualObj.canvaWorkspaceUrl, '');

  const visualIdentityV1: BrandProfileVisualIdentityV1 = {
    primaryColor: asHexColor(visualObj.primaryColor, finalColors[0] || '#0d0d0d'),
    secondaryColor: asHexColor(visualObj.secondaryColor, finalColors[1] || finalColors[0] || '#e31e2b'),
    accentColor: asHexColor(visualObj.accentColor, finalColors[2] || finalColors[1] || '#f59e0b'),
    textColor: asHexColor(visualObj.textColor, '#0f172a'),
    fontStyle,
    layoutStyle,
    ...(logoReferenceUrl ? { logoDataUrl: logoReferenceUrl } : {}),
    ...(watermarkHandle ? { watermarkHandle } : {}),
    ...(canvaWorkspaceUrl ? { canvaWorkspaceUrl } : {}),
  };

  // 5. Round-trip preservation of advanced optional blocks
  const personalProfile = sanitizeOptionalRecord(parsed.personalProfile || root.personalProfile);
  const showcaseProjects = sanitizeOptionalArray(parsed.showcaseProjects || root.showcaseProjects);
  const characterAssets = sanitizeOptionalArray(parsed.characterAssets || root.characterAssets);
  const valuePropositionArchitecture = sanitizeOptionalRecord(
    parsed.valuePropositionArchitecture || root.valuePropositionArchitecture
  );
  const researchMemory = sanitizeOptionalRecord(parsed.researchMemory || root.researchMemory);
  const knowledgeDocs = Array.isArray(parsed.knowledgeDocs)
    ? (parsed.knowledgeDocs as BrandBrainProfile['knowledgeDocs'])
    : Array.isArray(root.knowledgeDocs)
      ? (root.knowledgeDocs as BrandBrainProfile['knowledgeDocs'])
      : defaults.knowledgeDocs;

  const preservedRoundTripKeys: string[] = [];
  if (personalProfile) preservedRoundTripKeys.push('personalProfile');
  if (showcaseProjects) preservedRoundTripKeys.push('showcaseProjects');
  if (characterAssets) preservedRoundTripKeys.push('characterAssets');
  if (knowledgeDocs && knowledgeDocs.length > 0) preservedRoundTripKeys.push('knowledgeDocs');
  if (valuePropositionArchitecture) preservedRoundTripKeys.push('valuePropositionArchitecture');
  if (researchMemory) preservedRoundTripKeys.push('researchMemory');

  // 6. Build normalized BrandBrainProfile
  const rawPackagingVP = sanitizeOptionalRecord(studioObj?.packagingVP || root.packagingVP);
  const packagingVP: PackagingValueProposition | undefined = rawPackagingVP
    ? {
        ...(defaults.packagingVP || createDefaultPackagingVP(fallbackBrief)),
        ...(rawPackagingVP as Partial<PackagingValueProposition>),
      }
    : defaults.packagingVP;

  const brandBrain: BrandBrainProfile = {
    ...defaults,
    profileMode: brandMode,
    industryNiche,
    defaultLanguage,
    brandSummary: productDetails,
    tagline: asString(studioObj?.tagline || root.tagline || root.slogan, defaults.tagline),
    usp,
    brandPromise: asString(
      studioObj?.brandPromise || root.brandPromise || root.mission || root.promise,
      defaults.brandPromise
    ),
    coreValues: asStringArray(
      studioObj?.coreValues || root.coreValues || root.values || root.pillars,
      defaults.coreValues
    ),
    targetAudience: combinedTargetAudience,
    targetAudienceDetail: {
      demographics,
      psychographics,
      corePainPoints,
    },
    audiencePainPoints: corePainPoints,
    competitors,
    marketDifferentiator: asString(
      studioObj?.marketDifferentiator || root.marketDifferentiator || root.differentiator || root.positioning,
      defaults.marketDifferentiator
    ),
    toneOfVoice: toneStyle,
    doUseWords,
    avoidWords,
    samplePhrases: asStringArray(
      studioObj?.samplePhrases || root.samplePhrases || toneObj.examples || root.keyMessages,
      defaults.samplePhrases
    ),
    visualStyleRules: asString(
      studioObj?.visualStyleRules || root.visualStyleRules || visualObj.style || visualObj.guidelines,
      defaults.visualStyleRules
    ),
    photographyDirection: asString(
      studioObj?.photographyDirection || root.photographyDirection || visualObj.photography,
      defaults.photographyDirection
    ),
    visualDonts: asStringArray(
      studioObj?.visualDonts || root.visualDonts || visualObj.donts,
      defaults.visualDonts
    ),
    primaryColors: finalColors,
    typographyDisplay,
    typographyBody,
    visualIdentityV1,
    logoReferenceUrl,
    websiteUrl: asString(studioObj?.websiteUrl || root.websiteUrl || root.website || root.url, defaults.websiteUrl),
    instagramHandle: watermarkHandle,
    packagingVP,
    knowledgeDocs,
    ...(personalProfile ? { personalProfile } : {}),
    ...(showcaseProjects ? { showcaseProjects } : {}),
    ...(characterAssets ? { characterAssets } : {}),
    ...(valuePropositionArchitecture ? { valuePropositionArchitecture } : {}),
    ...(researchMemory ? { researchMemory } : {}),
    updatedAt: new Date().toISOString(),
  };

  // 7. Build optional BriefProject patch (palette, fonts, + studioProfile fields if present)
  const briefPatch: Partial<BriefProject> = {
    brandBrain,
    palette: finalColors.slice(0, 5),
    fontDisplay: typographyDisplay,
    fontBody: typographyBody,
    captionStyle: toneStyle || fallbackBrief.captionStyle,
  };

  if (brandName && brandName !== fallbackBrief.brandName) {
    briefPatch.brandName = brandName;
  }
  if (industryNiche && industryNiche !== fallbackBrief.category) {
    briefPatch.category = industryNiche;
  }

  if (studioObj) {
    if (studioObj.personality && typeof studioObj.personality === 'object') {
      briefPatch.personality = {
        ...fallbackBrief.personality,
        ...(studioObj.personality as Partial<PersonalityScores>),
      };
    }
    if (Array.isArray(studioObj.lookfeel) && studioObj.lookfeel.length > 0) {
      briefPatch.lookfeel = asStringArray(studioObj.lookfeel, fallbackBrief.lookfeel);
    }
    if (typeof studioObj.jenisLogo === 'string' && studioObj.jenisLogo.trim()) {
      briefPatch.jenisLogo = studioObj.jenisLogo.trim();
    }
    if (typeof studioObj.bentukIcon === 'string' && studioObj.bentukIcon.trim()) {
      briefPatch.bentukIcon = studioObj.bentukIcon.trim();
    }
    if (studioObj.targetMarket && typeof studioObj.targetMarket === 'object') {
      briefPatch.targetMarket = {
        ...fallbackBrief.targetMarket,
        ...(studioObj.targetMarket as Partial<TargetMarket>),
      };
    }
    if (studioObj.visualPhoto && typeof studioObj.visualPhoto === 'object') {
      briefPatch.visualPhoto = {
        ...fallbackBrief.visualPhoto,
        ...(studioObj.visualPhoto as Partial<VisualPhotoGuide>),
      };
    }
    if (Array.isArray(studioObj.keywords) && studioObj.keywords.length > 0) {
      briefPatch.keywords = asStringArray(studioObj.keywords, fallbackBrief.keywords);
    }
    if (Array.isArray(studioObj.refImages)) {
      briefPatch.refImages = studioObj.refImages.filter((x): x is string => typeof x === 'string');
    }
    if (studioObj.mockupConfig && typeof studioObj.mockupConfig === 'object') {
      briefPatch.mockupConfig = {
        ...fallbackBrief.mockupConfig,
        ...(studioObj.mockupConfig as Partial<MockupConfig>),
      };
    }
    if (studioObj.dielineConfig && typeof studioObj.dielineConfig === 'object') {
      briefPatch.packagingProject = studioObj.dielineConfig as PackagingProject;
    }
  } else if (logoReferenceUrl) {
    briefPatch.mockupConfig = {
      ...fallbackBrief.mockupConfig,
      logo: logoReferenceUrl,
    };
  }

  // 8. Build human-friendly import preview summary
  const mappedFields: BrandProfileMappedFieldItem[] = [
    { label: 'Nama Brand', value: brandName, group: 'core' },
    { label: 'Mode Profil', value: brandMode, group: 'core' },
    { label: 'Industri / Niche', value: industryNiche, group: 'core' },
    { label: 'Bahasa Default', value: defaultLanguage.toUpperCase(), group: 'core' },
  ];

  if (productDetails) {
    mappedFields.push({
      label: 'Ringkasan / Produk',
      value: productDetails.length > 90 ? `${productDetails.slice(0, 90)}…` : productDetails,
      group: 'core',
    });
  }
  if (usp) {
    mappedFields.push({
      label: 'USP',
      value: usp.length > 90 ? `${usp.slice(0, 90)}…` : usp,
      group: 'core',
    });
  }
  if (competitors.length > 0) {
    mappedFields.push({
      label: 'Kompetitor',
      value: `${competitors.length} entri (${competitors.slice(0, 3).join(', ')})`,
      group: 'core',
    });
  }
  if (demographics) {
    mappedFields.push({
      label: 'Target Audiens',
      value: demographics.length > 90 ? `${demographics.slice(0, 90)}…` : demographics,
      group: 'audience',
    });
  }
  if (corePainPoints.length > 0) {
    mappedFields.push({
      label: 'Pain Points',
      value: `${corePainPoints.length} poin terpetakan`,
      group: 'audience',
    });
  }
  if (toneStyle) {
    mappedFields.push({
      label: 'Tone of Voice',
      value: `${toneStyle.slice(0, 60)}${toneStyle.length > 60 ? '…' : ''} (${doUseWords.length} doUse · ${avoidWords.length} avoid)`,
      group: 'audience',
    });
  }
  mappedFields.push({
    label: 'Identitas Visual',
    value: `${finalColors.length} warna · ${typographyDisplay} / ${typographyBody} (${fontStyle}, ${layoutStyle})`,
    group: 'visual',
  });
  if (studioObj) {
    const studioParts: string[] = [];
    if (studioObj.personality) studioParts.push('7 Personality');
    if (studioObj.mockupConfig) studioParts.push('Mockup 3D');
    if (studioObj.dielineConfig) studioParts.push('Dieline');
    if (studioObj.packagingVP) studioParts.push('VP Kemasan');
    mappedFields.push({
      label: 'Ekstensi Studio Kemasan',
      value: studioParts.length > 0 ? studioParts.join(', ') : 'Profil studio terdeteksi',
      group: 'studio',
    });
  }
  if (preservedRoundTripKeys.length > 0) {
    mappedFields.push({
      label: 'Blok Lanjutan Dijaga Utuh',
      value: preservedRoundTripKeys.join(', '),
      group: 'roundtrip',
    });
  }

  const warnings: string[] = [];
  if (!isV1) {
    warnings.push(
      'File memakai format non-v1 / versi lama — field telah dinormalisasi otomatis ke standar brand-profile.v1.'
    );
  }
  if (normalizedPalette.length === 0) {
    warnings.push('Tidak ditemukan kode warna HEX di file; palet proyek saat ini akan dipertahankan.');
  }

  const preview: BrandProfileImportPreview = {
    schemaVersion: schemaVersion || 'legacy / unversioned',
    sourceApp,
    detectedFormat: isV1 ? 'brand-profile.v1' : isLegacyWrapped ? 'legacy-brand-brain' : 'external-json',
    brandName,
    brandMode,
    industryNiche,
    colors: finalColors,
    mappedFields,
    preservedRoundTripKeys,
    hasStudioProfile: Boolean(studioObj),
    warnings,
  };

  return {
    brandBrain,
    briefPatch,
    preview,
  };
}
