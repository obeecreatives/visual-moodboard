import {
  BrandAuditRecord,
  BrandBrainProfile,
  BriefProject,
  MoodNoteItem,
  OrnamentStyleId,
  PackagingDimensions,
  PackagingProject,
  PackagingShapeKey,
  PackagingThemeColors,
  PouchShapeId,
} from '../types';
import { getContrastTextColor, getLuminance, mixColors, normalizeEan13, normalizeHex } from './colorSpecs';
import { createDefaultBrandBrain } from './brandBrainDefaults';

export interface PouchShapeTemplate {
  id: PouchShapeId;
  name: string;
  shortName: string;
  subtitle: string;
  dimensionsLabel: string;
  defaultDimensions: PackagingDimensions;
  defaultNetWeight: string;
  panelSummary: string;
  laminationDefault: string;
  finishingDefault: string;
  mapped3DShape: PackagingShapeKey;
  hasValve: boolean;
  hasWGusset: boolean;
  panelCount: number;
}

export const POUCH_SHAPE_TEMPLATES: Record<PouchShapeId, PouchShapeTemplate> = {
  'box-pouch': {
    id: 'box-pouch',
    name: 'Box Pouch Side-Gusset',
    shortName: 'Box Pouch (4 Panel)',
    subtitle: '4 panel unwrap penuh: Gusset Kiri + Depan + Gusset Kanan + Belakang',
    dimensionsLabel: '130 × 210 × 70 mm',
    defaultDimensions: {
      widthMm: 130,
      heightMm: 210,
      gussetMm: 70,
      bleedMm: 3,
      safeMarginMm: 5,
      sealMarginMm: 8,
      zipperOffsetMm: 30,
    },
    defaultNetWeight: '250 g',
    panelSummary: 'Gusset Kiri (70mm) • Depan (130mm) • Gusset Kanan (70mm) • Belakang (130mm)',
    laminationDefault: 'PET 12µm / VMPET 12µm / LLDPE 85µm + Matte Doff Laminate',
    finishingDefault: 'Hot Foil Stamping Emas + Emboss Logo Crest',
    mapped3DShape: 'pouch',
    hasValve: false,
    hasWGusset: false,
    panelCount: 4,
  },
  'standup-doypack': {
    id: 'standup-doypack',
    name: 'Stand-Up Doypack + One-Way Valve',
    shortName: 'Stand-Up Doypack',
    subtitle: 'Depan + Belakang + Lipatan Alas W-Gusset + Zona Katup Udara Ø 22 mm',
    dimensionsLabel: '150 × 220 mm + Alas 40 mm',
    defaultDimensions: {
      widthMm: 150,
      heightMm: 220,
      gussetMm: 40,
      bleedMm: 3,
      safeMarginMm: 5,
      sealMarginMm: 10,
      zipperOffsetMm: 32,
      valveDiameterMm: 22,
      valveTopOffsetMm: 44,
    },
    defaultNetWeight: '200 g',
    panelSummary: 'Panel Depan (150×220mm) • Panel Belakang (150×220mm) • W-Gusset Alas (150×80mm) + Valve Ø 22mm',
    laminationDefault: 'Kraft 50gsm / Al-Foil 7µm / PE 80µm + Soft-Touch Velvet',
    finishingDefault: 'One-Way Degassing Valve Ø 22mm + Spot UV Raised Gloss',
    mapped3DShape: 'zipperpouch',
    hasValve: true,
    hasWGusset: true,
    panelCount: 3,
  },
  'tall-gusset': {
    id: 'tall-gusset',
    name: 'Tall Gusset Bag (Heritage / Botanical / Geo)',
    shortName: 'Tall Gusset Bag',
    subtitle: 'Format vertikal ramping 4 panel dengan variasi ornamen heritage & botanical',
    dimensionsLabel: '100 × 240 × 65 mm',
    defaultDimensions: {
      widthMm: 100,
      heightMm: 240,
      gussetMm: 65,
      bleedMm: 3,
      safeMarginMm: 5,
      sealMarginMm: 8,
      zipperOffsetMm: 28,
    },
    defaultNetWeight: '150 g',
    panelSummary: 'Gusset Kiri (65mm) • Depan (100mm) • Gusset Kanan (65mm) • Belakang (100mm)',
    laminationDefault: 'OPP Matte 20µm / Kraft Paper 60gsm / CPP 60µm',
    finishingDefault: 'Foil Band Bawah + Ornamen Frame Metalik',
    mapped3DShape: 'kraftbag',
    hasValve: false,
    hasWGusset: false,
    panelCount: 4,
  },
};

export interface OrnamentPresetMeta {
  id: OrnamentStyleId;
  name: string;
  description: string;
  badgeText: string;
}

export const ORNAMENT_PRESETS: Record<OrnamentStyleId, OrnamentPresetMeta> = {
  'heritage-mandala': {
    id: 'heritage-mandala',
    name: 'Heritage Mandala Crest',
    description: 'Medalion mandala simetris 16-kelopak & garis arch klasik bernuansa warisan nusantara',
    badgeText: 'Heritage Craft',
  },
  'botanical-foil': {
    id: 'botanical-foil',
    name: 'Botanical Foil Frame',
    description: 'Bingkai ranting botani & kelopak daun halus untuk produk organik, teh, madu, & herbal',
    badgeText: 'Organic Botanical',
  },
  'geometric-sash': {
    id: 'geometric-sash',
    name: 'Geometric Diagonal Sash',
    description: 'Sash diagonal modern tegas dengan kompas berlian presisi untuk roastery & gourmet modern',
    badgeText: 'Modern Precision',
  },
};

/**
 * Smart mapping from a 5-color moodboard palette array into structured PackagingThemeColors
 */
export function mapPaletteToPackagingTheme(palette: string[]): PackagingThemeColors {
  const cleanPalette = (palette && palette.length > 0 ? palette : ['#2F3B25', '#6B7A4A', '#8C5E3C', '#C9B896', '#EDE6D6']).map(normalizeHex);
  const sortedByLum = [...cleanPalette].sort((a, b) => getLuminance(a) - getLuminance(b));
  const darkest = sortedByLum[0] || '#18181B';
  const lightest = sortedByLum[sortedByLum.length - 1] || '#EDE6D6';
  const mid1 = cleanPalette[1] || sortedByLum[Math.floor(sortedByLum.length / 2)] || '#6B7A4A';
  const accentCandidate = cleanPalette[2] || cleanPalette[1] || '#C9A24B';

  // Prefer light/warm canvas base if available in palette[3] or [4], otherwise darkest or palette[0]
  const canvasBase = cleanPalette[4] && getLuminance(cleanPalette[4]) > 0.35
    ? cleanPalette[4]
    : (cleanPalette[3] || lightest);
  const highlightGrad = mixColors(canvasBase, mid1, 0.28);

  // Pick rich contrast accent for foil/ribbon
  const foilAccent =
    Math.abs(getLuminance(accentCandidate) - getLuminance(canvasBase)) > 0.14
      ? accentCandidate
      : (cleanPalette[1] || '#C9A24B');

  const textPrimary = getContrastTextColor(canvasBase, darkest, '#F8FAFC');
  const textSecondary = mixColors(textPrimary, canvasBase, 0.32);

  return {
    canvasBase,
    highlightGrad,
    foilAccent,
    textPrimary,
    textSecondary,
    surfaceDark: darkest,
  };
}

export function createDefaultPackagingProject(brief?: Partial<BriefProject>): PackagingProject {
  const palette = brief?.palette && brief.palette.length > 0
    ? brief.palette
    : ['#2F3B25', '#6B7A4A', '#8C5E3C', '#C9B896', '#EDE6D6'];

  const themeColors = mapPaletteToPackagingTheme(palette);
  const spec = brief?.packagingSpec;
  const brandTitle = (spec?.productName || brief?.brandName || 'DAWANA').toUpperCase();
  const tagline = spec?.tagline || brief?.captionStyle || 'Kemurnian Rasa dari Alam Nusantara';
  const cleanCategory = brief?.category ? brief.category.split('(')[0].trim() : 'Artisan Specialty';
  const firstRef = brief?.refImages?.[0] || null;
  const secondRef = brief?.refImages?.[1] || null;
  const thirdRef = brief?.refImages?.[2] || null;

  const tpl = POUCH_SHAPE_TEMPLATES['box-pouch'];

  return {
    pouchShape: 'box-pouch',
    ornamentStyle: 'heritage-mandala',
    dimensions: { ...tpl.defaultDimensions },
    netWeight: spec?.netto?.split('(')[0]?.trim() || tpl.defaultNetWeight,
    showPrintMarks: true,
    previewMode: 'full',
    laminationMaterial: spec?.labelMaterial || tpl.laminationDefault,
    spotFinishing: tpl.finishingDefault,
    themeColors,
    brandCopy: {
      brandTitle,
      brandSubtitle: (cleanCategory || 'SIGNATURE EDITION').toUpperCase(),
      tagline,
      variantName: brief?.keywords?.[0] ? `${brief.keywords[0].toUpperCase()} RESERVE` : 'SINGLE ORIGIN RESERVE',
      flavorNotes: brief?.keywords?.slice(0, 3).map(k => k.trim()).join(' · ') || 'Aroma Kaya · Lembut · Alami',
      backStory:
        brief?.notes ||
        'Diproses secara cermat dalam jumlah terbatas untuk menjaga keutuhan karakter rasa, aroma alami, dan standar mutu terbaik untuk keseharian Anda.',
      servingSuggestion:
        spec?.nutritionFacts ||
        'Sajikan 15g – 20g sesuai selera. Simpan di tempat sejuk, kering, dan terhindar dari sinar matahari langsung.',
      ingredients: spec?.ingredients || '100% Bahan Alami Pilihan Tanpa Pengawet Buatan',
      manufacturer: `${spec?.businessName || brief?.clientName || 'obeecreatives Partner'} • ${spec?.producedIn || 'Indonesia'}`,
      certifications: [
        spec?.halalNumber ? `HALAL ${spec.halalNumber}` : 'HALAL CERTIFIED',
        spec?.pirtNumber || 'P-IRT REGISTERED',
        '100% NUSANTARA',
      ].join(' · '),
      ean13Code: normalizeEan13('8992775210018'),
    },
    imageBindings: {
      topAtmosphereUrl: firstRef,
      bottomProductUrl: secondRef || firstRef,
      naturalAccentUrl: thirdRef,
      topOpacity: 0.72,
      bottomOpacity: 0.88,
      accentOpacity: 0.55,
    },
    comparisonSnapshots: [
      {
        id: 'snap-box-default',
        label: 'Box Pouch 130×210×70',
        pouchShape: 'box-pouch',
        ornamentStyle: 'heritage-mandala',
        dimensions: { ...POUCH_SHAPE_TEMPLATES['box-pouch'].defaultDimensions },
        netWeight: '250 g',
        themeColors,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'snap-doypack-default',
        label: 'Doypack + Valve Ø22',
        pouchShape: 'standup-doypack',
        ornamentStyle: 'botanical-foil',
        dimensions: { ...POUCH_SHAPE_TEMPLATES['standup-doypack'].defaultDimensions },
        netWeight: '200 g',
        themeColors,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'snap-tall-default',
        label: 'Tall Gusset 100×240×65',
        pouchShape: 'tall-gusset',
        ornamentStyle: 'geometric-sash',
        dimensions: { ...POUCH_SHAPE_TEMPLATES['tall-gusset'].defaultDimensions },
        netWeight: '150 g',
        themeColors,
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

export function createDefaultMoodNotes(brief?: Partial<BriefProject>): MoodNoteItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'note-tagline-1',
      title: 'Tagline Utama Kemasan',
      content: brief?.packagingSpec?.tagline || brief?.captionStyle || 'Kemurnian Rasa dari Alam Nusantara',
      category: 'Tagline',
      createdAt: now,
    },
    {
      id: 'note-story-1',
      title: 'Cerita Belakang (Brand Story)',
      content:
        brief?.notes ||
        'Setiap kemasan diracik dari panen terbaik petani lokal dengan kontrol kualitas ketat dan sentuhan artisan.',
      category: 'Story Belakang',
      createdAt: now,
    },
    {
      id: 'note-serving-1',
      title: 'Saran Penyajian & Penyimpanan',
      content: 'Gunakan sendok kering & bersih. Tutup rapat zipper setelah dibuka agar aroma terjaga.',
      category: 'Saran Penyajian',
      createdAt: now,
    },
  ];
}

export interface StudioExportPayload {
  schemaVersion: '2.8-brand-studio';
  exportedAt: string;
  brandName: string;
  clientName: string;
  category: string;
  palette: string[];
  fontDisplay: string;
  fontBody: string;
  keywords: string[];
  notes: string;
  moodNotes: MoodNoteItem[];
  refImages: string[];
  briefProject: BriefProject;
  packagingProject: PackagingProject;
  brandBrain: BrandBrainProfile;
  brandAudits: BrandAuditRecord[];
}

export function buildProjectJsonExport(brief: BriefProject): StudioExportPayload {
  const pkg = brief.packagingProject || createDefaultPackagingProject(brief);
  const moodNotes = brief.moodNotes && brief.moodNotes.length > 0
    ? brief.moodNotes
    : createDefaultMoodNotes(brief);
  const brandBrain = brief.brandBrain || createDefaultBrandBrain(brief);
  const brandAudits = Array.isArray(brief.brandAudits) ? brief.brandAudits : [];

  return {
    schemaVersion: '2.8-brand-studio',
    exportedAt: new Date().toISOString(),
    brandName: brief.brandName,
    clientName: brief.clientName,
    category: brief.category,
    palette: brief.palette,
    fontDisplay: brief.fontDisplay,
    fontBody: brief.fontBody,
    keywords: brief.keywords,
    notes: brief.notes,
    moodNotes,
    refImages: brief.refImages || [],
    briefProject: {
      ...brief,
      moodNotes,
      packagingProject: pkg,
      brandBrain,
      brandAudits,
    },
    packagingProject: pkg,
    brandBrain,
    brandAudits,
  };
}

/**
 * Backward-compatible JSON importer:
 * Accepts both full StudioExportPayload (with packagingProject) AND legacy moodboard-only JSON files
 * (only palette, keywords, refImages, notes, etc.). Missing packagingProject fields safely default.
 */
export function parseImportedProjectJson(rawText: string, currentBrief: BriefProject): {
  updatedBrief: Partial<BriefProject>;
  hasPackagingProject: boolean;
} {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Format JSON tidak valid.');
  }

  const embeddedBrief = (parsed.briefProject && typeof parsed.briefProject === 'object'
    ? (parsed.briefProject as Partial<BriefProject>)
    : (parsed as Partial<BriefProject>));

  const mergedPalette = Array.isArray(embeddedBrief.palette) && embeddedBrief.palette.length > 0
    ? embeddedBrief.palette.map(String)
    : (Array.isArray(parsed.palette) ? (parsed.palette as unknown[]).map(String) : currentBrief.palette);

  const mergedKeywords = Array.isArray(embeddedBrief.keywords)
    ? embeddedBrief.keywords.map(String)
    : (Array.isArray(parsed.keywords) ? (parsed.keywords as unknown[]).map(String) : currentBrief.keywords);

  const mergedRefImages = Array.isArray(embeddedBrief.refImages)
    ? embeddedBrief.refImages.map(String)
    : (Array.isArray(parsed.refImages) ? (parsed.refImages as unknown[]).map(String) : currentBrief.refImages);

  const mergedBrandName = typeof embeddedBrief.brandName === 'string'
    ? embeddedBrief.brandName
    : (typeof parsed.brandName === 'string' ? parsed.brandName : currentBrief.brandName);

  const mergedNotes = typeof embeddedBrief.notes === 'string'
    ? embeddedBrief.notes
    : (typeof parsed.notes === 'string' ? parsed.notes : currentBrief.notes);

  const mergedFontDisplay = typeof embeddedBrief.fontDisplay === 'string'
    ? embeddedBrief.fontDisplay
    : (typeof parsed.fontDisplay === 'string' ? parsed.fontDisplay : currentBrief.fontDisplay);

  const mergedFontBody = typeof embeddedBrief.fontBody === 'string'
    ? embeddedBrief.fontBody
    : (typeof parsed.fontBody === 'string' ? parsed.fontBody : currentBrief.fontBody);

  const mergedMoodNotes = Array.isArray(embeddedBrief.moodNotes)
    ? embeddedBrief.moodNotes
    : (Array.isArray(parsed.moodNotes)
        ? (parsed.moodNotes as MoodNoteItem[])
        : (currentBrief.moodNotes || createDefaultMoodNotes({ ...currentBrief, notes: mergedNotes })));

  // Check if packagingProject is present (either top-level or inside briefProject)
  const rawPkg = (parsed.packagingProject || embeddedBrief.packagingProject) as Partial<PackagingProject> | undefined;
  const hasPackagingProject = !!(rawPkg && typeof rawPkg === 'object');

  const safeFallbackBrief: Partial<BriefProject> = {
    ...currentBrief,
    brandName: mergedBrandName,
    palette: mergedPalette,
    keywords: mergedKeywords,
    refImages: mergedRefImages,
    notes: mergedNotes,
    fontDisplay: mergedFontDisplay,
    fontBody: mergedFontBody,
  };

  const defaultPkg = createDefaultPackagingProject(safeFallbackBrief);

  const normalizedPkg: PackagingProject = hasPackagingProject
    ? {
        pouchShape: rawPkg.pouchShape && POUCH_SHAPE_TEMPLATES[rawPkg.pouchShape]
          ? rawPkg.pouchShape
          : defaultPkg.pouchShape,
        ornamentStyle: rawPkg.ornamentStyle && ORNAMENT_PRESETS[rawPkg.ornamentStyle]
          ? rawPkg.ornamentStyle
          : defaultPkg.ornamentStyle,
        dimensions: {
          ...defaultPkg.dimensions,
          ...(rawPkg.dimensions || {}),
        },
        netWeight: typeof rawPkg.netWeight === 'string' ? rawPkg.netWeight : defaultPkg.netWeight,
        showPrintMarks: typeof rawPkg.showPrintMarks === 'boolean' ? rawPkg.showPrintMarks : defaultPkg.showPrintMarks,
        previewMode: rawPkg.previewMode === 'background-only' ? 'background-only' : 'full',
        laminationMaterial: typeof rawPkg.laminationMaterial === 'string' ? rawPkg.laminationMaterial : defaultPkg.laminationMaterial,
        spotFinishing: typeof rawPkg.spotFinishing === 'string' ? rawPkg.spotFinishing : defaultPkg.spotFinishing,
        themeColors: {
          ...defaultPkg.themeColors,
          ...(rawPkg.themeColors || {}),
        },
        brandCopy: {
          ...defaultPkg.brandCopy,
          ...(rawPkg.brandCopy || {}),
          ean13Code: normalizeEan13(rawPkg.brandCopy?.ean13Code || defaultPkg.brandCopy.ean13Code),
        },
        imageBindings: {
          ...defaultPkg.imageBindings,
          ...(rawPkg.imageBindings || {}),
        },
        comparisonSnapshots: Array.isArray(rawPkg.comparisonSnapshots) && rawPkg.comparisonSnapshots.length > 0
          ? rawPkg.comparisonSnapshots
          : defaultPkg.comparisonSnapshots,
      }
    : defaultPkg;

  const rawBrandBrain = (parsed.brandBrain || embeddedBrief.brandBrain) as Partial<BrandBrainProfile> | undefined;
  const normalizedBrandBrain: BrandBrainProfile = rawBrandBrain && typeof rawBrandBrain === 'object'
    ? {
        ...createDefaultBrandBrain(safeFallbackBrief),
        ...rawBrandBrain,
      }
    : (currentBrief.brandBrain || createDefaultBrandBrain(safeFallbackBrief));

  const rawBrandAudits = (parsed.brandAudits || embeddedBrief.brandAudits) as BrandAuditRecord[] | undefined;
  const normalizedBrandAudits: BrandAuditRecord[] = Array.isArray(rawBrandAudits)
    ? rawBrandAudits
    : (currentBrief.brandAudits || []);

  return {
    hasPackagingProject,
    updatedBrief: {
      brandName: mergedBrandName,
      clientName: typeof embeddedBrief.clientName === 'string' ? embeddedBrief.clientName : currentBrief.clientName,
      category: typeof embeddedBrief.category === 'string' ? embeddedBrief.category : currentBrief.category,
      palette: mergedPalette,
      fontDisplay: mergedFontDisplay,
      fontBody: mergedFontBody,
      keywords: mergedKeywords,
      notes: mergedNotes,
      moodNotes: mergedMoodNotes,
      refImages: mergedRefImages,
      packagingProject: normalizedPkg,
      brandBrain: normalizedBrandBrain,
      brandAudits: normalizedBrandAudits,
      mockupConfig: embeddedBrief.mockupConfig || {
        ...currentBrief.mockupConfig,
        color: normalizedPkg.themeColors.canvasBase,
        prodName: normalizedPkg.brandCopy.brandTitle,
        prodTag: normalizedPkg.brandCopy.tagline,
      },
    },
  };
}
