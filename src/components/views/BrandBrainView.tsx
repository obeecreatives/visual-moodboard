import React, { useMemo, useRef, useState } from 'react';
import {
  ActiveTab,
  BrandBrainProfile,
  BrandProfileMode,
  BriefProject,
  MoodNoteItem,
  PackagingValueProposition,
} from '../../types';
import {
  compressImageFile,
  createDefaultBrandBrain,
  createDefaultPackagingVP,
  mergeBriefIntoBrandBrain,
} from '../../utils/brandBrainDefaults';
import {
  BrandProfileImportResult,
  exportBriefToBrandProfileV1,
  parseBrandProfileV1WithPreview,
} from '../../utils/brandProfileV1';
import { APP_BRAND } from '../../config/appBrand';
import {
  createDefaultMoodNotes,
  createDefaultPackagingProject,
  mapPaletteToPackagingTheme,
} from '../../utils/packagingDefaults';
import { extractBrandBrainViaAi } from '../../services/brandAiService';
import { exportBrandBrainPdf } from '../../utils/brandAuditPdf';
import { normalizeHex } from '../../utils/colorSpecs';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  Check,
  Download,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface BrandBrainViewProps {
  brief: BriefProject;
  onUpdateBrief: (updated: Partial<BriefProject>) => void;
  theme: 'dark' | 'light';
  onSwitchTab: (tab: ActiveTab) => void;
  onNotify: (message: string) => void;
}

type BrainSectionKey = 'identity' | 'packaging-vp' | 'audience' | 'tone' | 'visual' | 'ingest';

const SECTION_TABS: { key: BrainSectionKey; label: string }[] = [
  { key: 'identity', label: 'Identitas & USP' },
  { key: 'packaging-vp', label: 'VP Kemasan & Visual' },
  { key: 'audience', label: 'Audiens & Pasar' },
  { key: 'tone', label: 'Tone & Bahasa' },
  { key: 'visual', label: 'Panduan Visual' },
  { key: 'ingest', label: 'Ekstrak Otomatis & JSON' },
];

const PROFILE_MODES: { value: BrandProfileMode; label: string; desc: string }[] = [
  { value: 'business', label: 'Bisnis / Produk', desc: 'Brand komersial, UMKM, korporat, atau lini produk' },
  { value: 'personal', label: 'Personal Brand', desc: 'Kreator, konsultan, figur publik, atau founder' },
  { value: 'community', label: 'Komunitas / Institusi', desc: 'Organisasi, komunitas, sekolah, atau kampanye sosial' },
];

const FONT_OPTIONS = [
  'Plus Jakarta Sans',
  'Outfit',
  'Bricolage Grotesque',
  'Manrope',
  'DM Sans',
  'Playfair Display',
  'Fraunces',
  'Cormorant Garamond',
  'Lora',
  'Oswald',
  'Barlow Condensed',
  'Space Grotesk',
  'Public Sans',
  'JetBrains Mono',
];

const CLICHE_HOOK_WORDS = ['terbaik', 'berkualitas', 'pilihan tepat', 'nomor satu', 'no 1', 'no. 1', 'sempurna'];

export const BrandBrainView: React.FC<BrandBrainViewProps> = ({
  brief,
  onUpdateBrief,
  theme,
  onSwitchTab,
  onNotify,
}) => {
  const isDark = theme === 'dark';
  const brain = useMemo<BrandBrainProfile>(
    () => brief.brandBrain || createDefaultBrandBrain(brief),
    [brief]
  );
  const packagingVP = useMemo<PackagingValueProposition>(
    () => brain.packagingVP || createDefaultPackagingVP(brief),
    [brain.packagingVP, brief]
  );

  const [activeSection, setActiveSection] = useState<BrainSectionKey>('identity');
  const [newListInputs, setNewListInputs] = useState<Record<string, string>>({});
  const [newColorHex, setNewColorHex] = useState('#2F3B25');

  // Auto-Extract state (2 dedicated upload slots: PDF strategy doc + up to 3 visual reference images)
  const [extractUrl, setExtractUrl] = useState(brain.websiteUrl || '');
  const [extractText, setExtractText] = useState('');
  const [includeActiveBrief, setIncludeActiveBrief] = useState(true);
  const [extractPdf, setExtractPdf] = useState<{
    name: string;
    base64: string;
    sizeBytes: number;
  } | null>(null);
  const [extractVisuals, setExtractVisuals] = useState<
    Array<{
      id: string;
      name: string;
      base64: string;
      mimeType: string;
      previewUrl: string;
      sizeBytes: number;
    }>
  >([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    result: BrandProfileImportResult;
  } | null>(null);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const extractPdfInputRef = useRef<HTMLInputElement>(null);
  const extractVisualsInputRef = useRef<HTMLInputElement>(null);
  const jsonImportRef = useRef<HTMLInputElement>(null);

  const updateBrain = (patch: Partial<BrandBrainProfile>) => {
    const next: BrandBrainProfile = {
      ...brain,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    const nextUpdate: Partial<BriefProject> = { brandBrain: next };
    if (Array.isArray(patch.primaryColors) && patch.primaryColors.length > 0) {
      nextUpdate.palette = patch.primaryColors.map(normalizeHex);
    }
    onUpdateBrief(nextUpdate);
  };

  const updatePackagingVP = (updater: (prev: PackagingValueProposition) => PackagingValueProposition) => {
    updateBrain({ packagingVP: updater(packagingVP) });
  };

  const completeness = useMemo(() => {
    const checks = [
      Boolean(brain.brandSummary.trim()),
      Boolean(brain.tagline.trim()),
      Boolean(brain.usp.trim()),
      brain.coreValues.length > 0,
      Boolean(brain.targetAudience.trim()),
      Boolean(brain.toneOfVoice.trim()),
      brain.doUseWords.length > 0,
      brain.avoidWords.length > 0,
      brain.primaryColors.length >= 3,
      Boolean(brain.visualStyleRules.trim()),
      Boolean(packagingVP.frontOfPack.primaryHook.trim()),
      Boolean(packagingVP.backOfPack.ethicsDisclaimer.trim()),
    ];
    const done = checks.filter(Boolean).length;
    return Math.round((done / checks.length) * 100);
  }, [brain, packagingVP]);

  const hookWordCount = useMemo(() => {
    return packagingVP.frontOfPack.primaryHook
      .replace(/[·|•—–-]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
  }, [packagingVP.frontOfPack.primaryHook]);

  const detectedClicheInHook = useMemo(() => {
    const lower = packagingVP.frontOfPack.primaryHook.toLowerCase();
    return CLICHE_HOOK_WORDS.filter(w => lower.includes(w));
  }, [packagingVP.frontOfPack.primaryHook]);

  const handlePullFromBrief = () => {
    const merged = mergeBriefIntoBrandBrain(brief, brain);
    onUpdateBrief({
      brandBrain: {
        ...merged,
        packagingVP: createDefaultPackagingVP(brief),
      },
    });
    onNotify('Data Brief, Legalitas & Moodboard berhasil ditarik ke Brand Brain.');
  };

  const handleSyncToStudio = (includeVpToMoodboard = true) => {
    const cleanColors = brain.primaryColors.length > 0 ? brain.primaryColors.map(normalizeHex) : brief.palette;
    const basePkg = brief.packagingProject || createDefaultPackagingProject(brief);
    const themeColors = mapPaletteToPackagingTheme(cleanColors);

    const existingMoodNotes =
      brief.moodNotes && brief.moodNotes.length > 0
        ? brief.moodNotes
        : createDefaultMoodNotes(brief);

    const now = new Date().toISOString();
    const vpMoodNotes: MoodNoteItem[] = includeVpToMoodboard
      ? [
          {
            id: 'vp-hook-front',
            title: 'VP Panel Depan — Hook 3 Detik Pertama',
            content: `${packagingVP.frontOfPack.primaryHook}\nBukti Teknis: ${packagingVP.frontOfPack.technicalProof}`,
            category: 'Tagline',
            createdAt: now,
          },
          {
            id: 'vp-story-back',
            title: 'VP Panel Belakang & Batas Etika',
            content: `${packagingVP.vpOneLiner}\n\nDisclaimer: ${packagingVP.backOfPack.ethicsDisclaimer}`,
            category: 'Story Belakang',
            createdAt: now,
          },
          {
            id: 'vp-usage-back',
            title: 'Cara Pakai Terukur (Back-of-Pack)',
            content: packagingVP.backOfPack.measuredUsageSteps.join('\n'),
            category: 'Saran Penyajian',
            createdAt: now,
          },
          {
            id: 'vp-segments-guide',
            title: 'Pemisahan Segmen Kemasan (1 SKU = 1 Fokus)',
            content: `Retail: ${packagingVP.segments.retail}\nHampers: ${packagingVP.segments.giftHampers}\nB2B: ${packagingVP.segments.b2bWholesale}`,
            category: 'Arahan Visual',
            createdAt: now,
          },
        ]
      : [];

    const vpIds = new Set(vpMoodNotes.map(n => n.id));
    const mergedMoodNotes = includeVpToMoodboard
      ? [...vpMoodNotes, ...existingMoodNotes.filter(n => !vpIds.has(n.id))]
      : existingMoodNotes;

    const cleanCerts = packagingVP.frontOfPack.trustBadgeSlots
      .filter(Boolean)
      .join(' · ');

    onUpdateBrief({
      palette: cleanColors,
      fontDisplay: brain.typographyDisplay || brief.fontDisplay,
      fontBody: brain.typographyBody || brief.fontBody,
      captionStyle: brain.toneOfVoice || brief.captionStyle,
      keywords: brain.coreValues.length > 0 ? brain.coreValues : brief.keywords,
      moodNotes: mergedMoodNotes,
      mockupConfig: {
        ...brief.mockupConfig,
        color: themeColors.canvasBase,
        logo: brain.logoReferenceUrl || brief.mockupConfig.logo,
        prodTag: packagingVP.frontOfPack.primaryHook || brain.tagline || brief.mockupConfig.prodTag,
        textFont: brain.typographyDisplay || brief.mockupConfig.textFont,
      },
      packagingProject: {
        ...basePkg,
        netWeight:
          packagingVP.frontOfPack.netWeightSlot.replace(/^Netto\s*:\s*/i, '').trim() ||
          basePkg.netWeight,
        themeColors,
        brandCopy: {
          ...basePkg.brandCopy,
          tagline: packagingVP.frontOfPack.primaryHook || brain.tagline || basePkg.brandCopy.tagline,
          flavorNotes: packagingVP.frontOfPack.technicalProof || basePkg.brandCopy.flavorNotes,
          backStory: `${packagingVP.vpOneLiner}\n${packagingVP.backOfPack.ethicsDisclaimer}`.trim(),
          servingSuggestion:
            packagingVP.backOfPack.measuredUsageSteps.join(' · ') ||
            basePkg.brandCopy.servingSuggestion,
          certifications: cleanCerts || basePkg.brandCopy.certifications,
        },
      },
    });
    onNotify('Brand Brain & VP Kemasan disinkronkan ke Moodboard dan Studio Kemasan.');
  };

  const addListItem = (
    field: 'coreValues' | 'audiencePainPoints' | 'competitors' | 'doUseWords' | 'avoidWords' | 'samplePhrases' | 'visualDonts'
  ) => {
    const raw = (newListInputs[field] || '').trim();
    if (!raw) return;
    const items = raw
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    const merged = Array.from(new Set([...brain[field], ...items]));
    updateBrain({ [field]: merged });
    setNewListInputs(prev => ({ ...prev, [field]: '' }));
  };

  const removeListItem = (
    field: 'coreValues' | 'audiencePainPoints' | 'competitors' | 'doUseWords' | 'avoidWords' | 'samplePhrases' | 'visualDonts',
    index: number
  ) => {
    updateBrain({ [field]: brain[field].filter((_, i) => i !== index) });
  };

  const addVpListItem = (
    target: 'trustBadgeSlots' | 'measuredUsageSteps' | 'verificationFlags'
  ) => {
    const raw = (newListInputs[target] || '').trim();
    if (!raw) return;
    updatePackagingVP(prev => {
      if (target === 'trustBadgeSlots') {
        return {
          ...prev,
          frontOfPack: {
            ...prev.frontOfPack,
            trustBadgeSlots: [...prev.frontOfPack.trustBadgeSlots, raw],
          },
        };
      }
      if (target === 'measuredUsageSteps') {
        return {
          ...prev,
          backOfPack: {
            ...prev.backOfPack,
            measuredUsageSteps: [...prev.backOfPack.measuredUsageSteps, raw],
          },
        };
      }
      return {
        ...prev,
        backOfPack: {
          ...prev.backOfPack,
          verificationFlags: [...prev.backOfPack.verificationFlags, raw],
        },
      };
    });
    setNewListInputs(prev => ({ ...prev, [target]: '' }));
  };

  const removeVpListItem = (
    target: 'trustBadgeSlots' | 'measuredUsageSteps' | 'verificationFlags',
    idx: number
  ) => {
    updatePackagingVP(prev => {
      if (target === 'trustBadgeSlots') {
        return {
          ...prev,
          frontOfPack: {
            ...prev.frontOfPack,
            trustBadgeSlots: prev.frontOfPack.trustBadgeSlots.filter((_, i) => i !== idx),
          },
        };
      }
      if (target === 'measuredUsageSteps') {
        return {
          ...prev,
          backOfPack: {
            ...prev.backOfPack,
            measuredUsageSteps: prev.backOfPack.measuredUsageSteps.filter((_, i) => i !== idx),
          },
        };
      }
      return {
        ...prev,
        backOfPack: {
          ...prev.backOfPack,
          verificationFlags: prev.backOfPack.verificationFlags.filter((_, i) => i !== idx),
        },
      };
    });
  };

  const handleAddColor = () => {
    if (brain.primaryColors.length >= 6) {
      onNotify('Maksimal 6 warna utama dalam Brand Brain.');
      return;
    }
    const hex = normalizeHex(newColorHex);
    if (!brain.primaryColors.includes(hex)) {
      updateBrain({ primaryColors: [...brain.primaryColors, hex] });
    }
  };

  const handleUpdateColor = (idx: number, val: string) => {
    const next = [...brain.primaryColors];
    next[idx] = normalizeHex(val);
    updateBrain({ primaryColors: next });
  };

  const handleRemoveColor = (idx: number) => {
    if (brain.primaryColors.length <= 1) return;
    updateBrain({ primaryColors: brain.primaryColors.filter((_, i) => i !== idx) });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.9);
      updateBrain({ logoReferenceUrl: compressed.dataUrl });
      onNotify('Logo acuan Brand Brain diperbarui.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat logo.');
    } finally {
      e.target.value = '';
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  };

  const totalExtractBytes = useMemo(() => {
    const pdfBytes = extractPdf?.sizeBytes || 0;
    const visualsBytes = extractVisuals.reduce((sum, img) => sum + img.sizeBytes, 0);
    return pdfBytes + visualsBytes;
  }, [extractPdf, extractVisuals]);

  const handleExtractPdfSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractError(null);
    try {
      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        setExtractError('Slot Dokumen Strategi khusus menerima file berformat PDF.');
        return;
      }
      if (file.size > 3.2 * 1024 * 1024) {
        setExtractError(
          'Ukuran file PDF melebihi batas aman server (maksimal 3,2 MB). Kompres PDF Anda terlebih dahulu agar berjalan lancar di Vercel.'
        );
        return;
      }
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Gagal membaca file PDF.'));
        reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
        reader.readAsDataURL(file);
      });
      setExtractPdf({ name: file.name, base64, sizeBytes: file.size });
    } catch (err: unknown) {
      setExtractError(err instanceof Error ? err.message : 'Gagal membaca dokumen PDF.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExtractVisualsSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;
    setExtractError(null);

    const remainingSlots = Math.max(0, 3 - extractVisuals.length);
    if (remainingSlots === 0) {
      setExtractError('Maksimal 3 gambar referensi visual yang dapat dilampirkan sekaligus.');
      e.target.value = '';
      return;
    }

    const toProcess = selectedFiles.slice(0, remainingSlots);
    const added: Array<{
      id: string;
      name: string;
      base64: string;
      mimeType: string;
      previewUrl: string;
      sizeBytes: number;
    }> = [];

    try {
      for (const file of toProcess) {
        if (!file.type.startsWith('image/')) {
          setExtractError('Slot Referensi Visual hanya mendukung gambar PNG, JPG, atau WEBP.');
          continue;
        }
        const compressed = await compressImageFile(file, 1280, 0.82);
        const estimatedBytes = Math.round((compressed.base64.length * 3) / 4);
        added.push({
          id: `vis_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          base64: compressed.base64,
          mimeType: compressed.mimeType,
          previewUrl: compressed.dataUrl,
          sizeBytes: estimatedBytes,
        });
      }
      if (added.length > 0) {
        setExtractVisuals(prev => [...prev, ...added].slice(0, 3));
      }
      if (selectedFiles.length > remainingSlots) {
        setExtractError('Hanya 3 gambar pertama yang dilampirkan (batas maksimal 3 gambar referensi visual).');
      }
    } catch (err: unknown) {
      setExtractError(err instanceof Error ? err.message : 'Gagal memproses gambar referensi visual.');
    } finally {
      e.target.value = '';
    }
  };

  const handleRunAiExtract = async () => {
    setExtractError(null);
    const hasFiles = Boolean(extractPdf || extractVisuals.length > 0);
    if (!includeActiveBrief && !extractUrl.trim() && !extractText.trim() && !hasFiles) {
      setExtractError(
        'Aktifkan Brief klien atau masukkan minimal satu sumber (URL website, teks, dokumen PDF, atau gambar visual).'
      );
      return;
    }

    setIsExtracting(true);
    try {
      const res = await extractBrandBrainViaAi({
        brandName: brief.brandName,
        category: brief.category,
        websiteUrl: extractUrl.trim() || undefined,
        rawText: extractText.trim() || undefined,
        briefContext: includeActiveBrief
          ? {
              clientName: brief.clientName,
              notes: brief.notes,
              lookfeel: brief.lookfeel,
              captionStyle: brief.captionStyle,
              targetMarketEconomy: brief.targetMarket?.economy,
              targetMarketAge: brief.targetMarket?.age,
              packagingSpec: brief.packagingSpec,
            }
          : undefined,
        pdfFile: extractPdf
          ? {
              name: extractPdf.name,
              base64: extractPdf.base64,
              mimeType: 'application/pdf',
            }
          : undefined,
        visualFiles:
          extractVisuals.length > 0
            ? extractVisuals.map(v => ({
                name: v.name,
                base64: v.base64,
                mimeType: v.mimeType,
              }))
            : undefined,
      });

      const ext = res.extracted;
      if (!ext) throw new Error('Hasil ekstraksi kosong.');

      const validColors = Array.isArray(ext.primaryColors)
        ? ext.primaryColors
            .map(String)
            .filter(c => /^#?[0-9a-fA-F]{3,6}$/.test(c.trim()))
            .map(normalizeHex)
            .slice(0, 6)
        : [];

      const docTitleParts: string[] = [];
      if (extractPdf) docTitleParts.push(extractPdf.name);
      if (extractVisuals.length === 1) docTitleParts.push(extractVisuals[0].name);
      else if (extractVisuals.length > 1) docTitleParts.push(`${extractVisuals.length} Gambar Referensi Visual`);

      const docEntry = {
        id: `doc_${Date.now()}`,
        title:
          docTitleParts.join(' + ') ||
          extractUrl.trim() ||
          (includeActiveBrief ? `Brief ${brief.briefNumber}` : 'Catatan Brand Manual'),
        sourceType: hasFiles
          ? ('brandbook' as const)
          : extractUrl.trim()
            ? ('website' as const)
            : includeActiveBrief
              ? ('brief' as const)
              : ('notes' as const),
        summary: ext.knowledgeSummary || ext.brandSummary || 'Diekstrak otomatis dari sumber acuan.',
        addedAt: new Date().toISOString(),
      };

      updateBrain({
        profileMode:
          ext.profileMode === 'personal' || ext.profileMode === 'community' ? ext.profileMode : 'business',
        brandSummary: ext.brandSummary || brain.brandSummary,
        tagline: ext.tagline || brain.tagline,
        usp: ext.usp || brain.usp,
        brandPromise: ext.brandPromise || brain.brandPromise,
        coreValues: ext.coreValues && ext.coreValues.length > 0 ? ext.coreValues : brain.coreValues,
        targetAudience: ext.targetAudience || brain.targetAudience,
        audiencePainPoints:
          ext.audiencePainPoints && ext.audiencePainPoints.length > 0
            ? ext.audiencePainPoints
            : brain.audiencePainPoints,
        competitors: ext.competitors && ext.competitors.length > 0 ? ext.competitors : brain.competitors,
        marketDifferentiator: ext.marketDifferentiator || brain.marketDifferentiator,
        toneOfVoice: ext.toneOfVoice || brain.toneOfVoice,
        doUseWords: ext.doUseWords && ext.doUseWords.length > 0 ? ext.doUseWords : brain.doUseWords,
        avoidWords: ext.avoidWords && ext.avoidWords.length > 0 ? ext.avoidWords : brain.avoidWords,
        samplePhrases:
          ext.samplePhrases && ext.samplePhrases.length > 0 ? ext.samplePhrases : brain.samplePhrases,
        visualStyleRules: ext.visualStyleRules || brain.visualStyleRules,
        photographyDirection: ext.photographyDirection || brain.photographyDirection,
        visualDonts: ext.visualDonts && ext.visualDonts.length > 0 ? ext.visualDonts : brain.visualDonts,
        primaryColors: validColors.length >= 2 ? validColors : brain.primaryColors,
        typographyDisplay: ext.typographyDisplay || brain.typographyDisplay,
        typographyBody: ext.typographyBody || brain.typographyBody,
        websiteUrl: ext.websiteUrl || extractUrl.trim() || brain.websiteUrl,
        instagramHandle: ext.instagramHandle || brain.instagramHandle,
        packagingVP: ext.packagingVP || packagingVP,
        knowledgeDocs: [docEntry, ...brain.knowledgeDocs].slice(0, 12),
      });

      setExtractPdf(null);
      setExtractVisuals([]);
      setExtractText('');
      onNotify('Brand Brain & Packaging Value Proposition berhasil diekstrak!');
      setActiveSection('packaging-vp');
    } catch (err: unknown) {
      setExtractError(err instanceof Error ? err.message : 'Gagal mengekstrak Brand Brain.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleExportBrainJson = () => {
    const payload = exportBriefToBrandProfileV1(brief, {
      ...brain,
      packagingVP,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (brief.brandName || 'brand').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'brand';
    a.href = url;
    a.download = `${slug}-brand-profile.v1.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('File brand-profile.v1.json berhasil diunduh.');
  };

  const handleImportBrainJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsedResult = parseBrandProfileV1WithPreview(text, brief);
      setPendingImport({
        fileName: file.name,
        result: parsedResult,
      });
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Format JSON Brand Brain tidak valid.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmImportJson = () => {
    if (!pendingImport) return;
    onUpdateBrief(pendingImport.result.briefPatch);
    onNotify(`Brand Brain "${pendingImport.result.preview.brandName}" berhasil diterapkan dari ${pendingImport.fileName}.`);
    setPendingImport(null);
  };

  const surfaceClass = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subtleSurface = isDark
    ? 'bg-slate-950/70 border-slate-800 text-slate-200'
    : 'bg-slate-50 border-slate-200 text-slate-800';
  const inputClass = isDark
    ? 'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-red-500 focus:outline-none'
    : 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-red-600 focus:outline-none';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';

  const renderEditableList = (
    field: 'coreValues' | 'audiencePainPoints' | 'competitors' | 'doUseWords' | 'avoidWords' | 'samplePhrases' | 'visualDonts',
    label: string,
    placeholder: string,
    helper?: string
  ) => (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <label className="text-xs font-semibold">{label}</label>
        <span className={`text-[11px] font-mono tabular-nums ${mutedText}`}>
          {brain[field].length} item
        </span>
      </div>
      {helper && <p className={`text-xs ${mutedText}`}>{helper}</p>}
      <div className="flex gap-2">
        <input
          type="text"
          value={newListInputs[field] || ''}
          onChange={e => setNewListInputs(prev => ({ ...prev, [field]: e.target.value }))}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addListItem(field);
            }
          }}
          placeholder={placeholder}
          className={inputClass}
        />
        <button
          type="button"
          onClick={() => addListItem(field)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700 transition whitespace-nowrap shrink-0"
        >
          <Plus size={14} />
          Tambah
        </button>
      </div>
      {brain[field].length > 0 ? (
        <ul className={`divide-y rounded-lg border ${isDark ? 'divide-slate-800 border-slate-800 bg-slate-950/50' : 'divide-slate-200 border-slate-200 bg-slate-50/70'}`}>
          {brain[field].map((item, idx) => (
            <li key={`${field}-${idx}`} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
              <span className="leading-relaxed">{item}</span>
              <button
                type="button"
                onClick={() => removeListItem(field, idx)}
                className={`p-1 rounded hover:text-red-500 transition shrink-0 ${mutedText}`}
                aria-label={`Hapus ${item}`}
              >
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`text-xs italic ${mutedText}`}>Belum ada entri. Pisahkan dengan koma untuk menambah beberapa sekaligus.</p>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      {/* Header Section */}
      <div className={`rounded-xl border p-5 ${surfaceClass}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className={`flex flex-wrap items-center gap-2 text-xs ${mutedText}`}>
              <span>{brief.clientName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{brief.briefNumber}</span>
              <span aria-hidden="true">·</span>
              <span>Kelengkapan {completeness}%</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              Brand Brain — {brief.brandName}
            </h1>
            <p className={`text-xs sm:text-sm max-w-2xl ${mutedText}`}>
              Pusat DNA merek, Value Proposition panel depan/belakang kemasan, dan panduan visual klien yang terhubung langsung ke Moodboard, Studio Kemasan, dan Brand Audit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={jsonImportRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportBrainJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => jsonImportRef.current?.click()}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Upload size={14} />
              Import Brand Brain (JSON)
            </button>

            <button
              type="button"
              onClick={handleExportBrainJson}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Download size={14} />
              Export Brand Brain (JSON)
            </button>

            <button
              type="button"
              onClick={handlePullFromBrief}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <RefreshCw size={14} />
              Tarik dari Brief
            </button>

            <button
              type="button"
              onClick={() => handleSyncToStudio(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Layers size={14} />
              Terapkan ke Moodboard &amp; Kemasan
            </button>

            <button
              type="button"
              onClick={() => {
                exportBrandBrainPdf(brief, brain, brief.brandAudits || []);
                onNotify('Laporan PDF Brand Brain & VP Kemasan diunduh.');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Download size={14} />
              Unduh PDF
            </button>

            <button
              type="button"
              onClick={() => onSwitchTab('brand-audit')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition whitespace-nowrap shrink-0"
            >
              <ScanSearch size={14} />
              Mulai Brand Audit
            </button>
          </div>
        </div>

        {APP_BRAND.showEcosystemBadge && (
          <p className={`mt-3 text-[11px] leading-relaxed ${mutedText}`}>
            {APP_BRAND.ecosystemNote}
          </p>
        )}

        {/* Section Tabs */}
        <div className={`mt-5 flex items-center gap-1 overflow-x-auto border-t pt-4 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
          {SECTION_TABS.map(tab => {
            const active = activeSection === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveSection(tab.key)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-red-600 text-white'
                    : isDark
                      ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Editor Column */}
        <div className={`lg:col-span-8 rounded-xl border p-5 sm:p-6 space-y-6 ${surfaceClass}`}>
          {activeSection === 'identity' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold">01. Inti &amp; Posisi Merek</h2>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Fondasi strategi yang menentukan apakah pesan, foto, dan desain di kanal publikasi benar-benar merepresentasikan klien.
                </p>
              </div>

              {/* Profile Mode */}
              <div className="space-y-2">
                <label className="text-xs font-semibold">Tipe Entitas Brand</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {PROFILE_MODES.map(m => {
                    const selected = brain.profileMode === m.value;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => updateBrain({ profileMode: m.value })}
                        className={`rounded-lg border p-3 text-left transition ${
                          selected
                            ? 'border-red-500 bg-red-600/10'
                            : isDark
                              ? 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                              : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">{m.label}</span>
                          {selected && <Check size={14} className="text-red-500" />}
                        </div>
                        <p className={`mt-1 text-[11px] leading-snug ${mutedText}`}>{m.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Tagline Resmi</label>
                  <input
                    type="text"
                    value={brain.tagline}
                    onChange={e => updateBrain({ tagline: e.target.value })}
                    placeholder="Contoh: Murni dari Hutan Tropis Nusantara"
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Website &amp; Instagram Utama</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={brain.websiteUrl}
                      onChange={e => updateBrain({ websiteUrl: e.target.value })}
                      placeholder="https://brand.id"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={brain.instagramHandle}
                      onChange={e => updateBrain({ instagramHandle: e.target.value })}
                      placeholder="@brandhandle"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Ringkasan Identitas Brand</label>
                <textarea
                  rows={3}
                  value={brain.brandSummary}
                  onChange={e => updateBrain({ brandSummary: e.target.value })}
                  placeholder="Jelaskan jati diri brand, kategori produk/jasa, dan karakter utamanya..."
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Keunggulan Unik (USP)</label>
                  <textarea
                    rows={3}
                    value={brain.usp}
                    onChange={e => updateBrain({ usp: e.target.value })}
                    placeholder="Apa nilai pembeda paling kuat dibanding produk sejenis?"
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Janji Merek (Brand Promise)</label>
                  <textarea
                    rows={3}
                    value={brain.brandPromise}
                    onChange={e => updateBrain({ brandPromise: e.target.value })}
                    placeholder="Pengalaman atau hasil apa yang selalu dijanjikan kepada pelanggan?"
                    className={inputClass}
                  />
                </div>
              </div>

              {renderEditableList(
                'coreValues',
                'Nilai Inti (Core Values)',
                'Contoh: Murni, Transparan, Ramah Lingkungan',
                'Nilai ini digunakan untuk mengukur apakah nuansa visual & pesan terasa otentik.'
              )}
            </div>
          )}

          {activeSection === 'packaging-vp' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">
                    02. Packaging &amp; Visual Value Proposition (Silent Selling)
                  </h2>
                  <p className={`text-xs mt-0.5 ${mutedText}`}>
                    Hirarki teks wajib panel depan (3 detik pertama), pemisahan segmen kemasan, takaran pakai terukur, dan batas etika klaim siap kirim ke Moodboard &amp; Studio Kemasan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSyncToStudio(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 transition whitespace-nowrap shrink-0"
                >
                  <Package size={14} />
                  Kirim VP ke Moodboard &amp; Kemasan
                </button>
              </div>

              {/* 1. Pemisahan Target Segmen Kemasan */}
              <div className={`rounded-xl border p-4 space-y-3 ${subtleSurface}`}>
                <div>
                  <h3 className="text-xs font-semibold">
                    A. Pemisahan Target Segmen Kemasan (1 Varian / Kemasan = 1 Fokus Pembeli)
                  </h3>
                  <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                    Pisahkan peran teks &amp; poster untuk mencegah tabrakan segmen antara pembeli harian, hampers, dan B2B/grosir.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold">Retail / Pemakai Harian</label>
                    <textarea
                      rows={3}
                      value={packagingVP.segments.retail}
                      onChange={e =>
                        updatePackagingVP(prev => ({
                          ...prev,
                          segments: { ...prev.segments, retail: e.target.value },
                        }))
                      }
                      placeholder="Ukuran coba / rumah tangga..."
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold">Kado / Hampers</label>
                    <textarea
                      rows={3}
                      value={packagingVP.segments.giftHampers}
                      onChange={e =>
                        updatePackagingVP(prev => ({
                          ...prev,
                          segments: { ...prev.segments, giftHampers: e.target.value },
                        }))
                      }
                      placeholder="Presentasi kado & cerita asal..."
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold">B2B / Grosir / Curah</label>
                    <textarea
                      rows={3}
                      value={packagingVP.segments.b2bWholesale}
                      onChange={e =>
                        updatePackagingVP(prev => ({
                          ...prev,
                          segments: { ...prev.segments, b2bWholesale: e.target.value },
                        }))
                      }
                      placeholder="Jerigen/curah, harga per saji, MOQ..."
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {/* 2. Formula 1 Kalimat VP & Panel Depan */}
              <div className={`rounded-xl border p-4 space-y-4 ${subtleSurface}`}>
                <div>
                  <h3 className="text-xs font-semibold">
                    B. Formula 1 Kalimat VP &amp; Hirarki Panel Depan (Front-of-Pack — 3 Detik Pertama)
                  </h3>
                  <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                    Teks yang langsung menjawab Uji &ldquo;Lalu Kenapa?&rdquo; tanpa slogan klise kosong.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Formula 1 Kalimat Value Proposition</label>
                  <textarea
                    rows={2}
                    value={packagingVP.vpOneLiner}
                    onChange={e =>
                      updatePackagingVP(prev => ({ ...prev, vpOneLiner: e.target.value }))
                    }
                    placeholder="Untuk [segmen], [Brand] menghadirkan [pembeda terukur] sehingga [manfaat nyata]..."
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold">Hook Pembeda Utama (3–6 kata)</label>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          hookWordCount >= 3 && hookWordCount <= 7
                            ? 'text-emerald-500'
                            : 'text-amber-500'
                        }`}
                      >
                        {hookWordCount} kata
                      </span>
                    </div>
                    <input
                      type="text"
                      value={packagingVP.frontOfPack.primaryHook}
                      onChange={e =>
                        updatePackagingVP(prev => ({
                          ...prev,
                          frontOfPack: { ...prev.frontOfPack, primaryHook: e.target.value },
                        }))
                      }
                      placeholder="Contoh: 100% Sari Apel Tanpa Air · Asam Lembut"
                      className={inputClass}
                    />
                    {detectedClicheInHook.length > 0 && (
                      <p className="text-[11px] text-amber-500 flex items-center gap-1">
                        <AlertTriangle size={12} />
                        Hindari kata klise ({detectedClicheInHook.join(', ')}) — ganti dengan bukti pembeda konkret.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">Bukti Teknis / Material Singkat</label>
                    <input
                      type="text"
                      value={packagingVP.frontOfPack.technicalProof}
                      onChange={e =>
                        updatePackagingVP(prev => ({
                          ...prev,
                          frontOfPack: { ...prev.frontOfPack, technicalProof: e.target.value },
                        }))
                      }
                      placeholder="Contoh: Raw & Unpasteurized · With The Mother"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Slot Netto / Berat Bersih Jelas</label>
                  <input
                    type="text"
                    value={packagingVP.frontOfPack.netWeightSlot}
                    onChange={e =>
                      updatePackagingVP(prev => ({
                        ...prev,
                        frontOfPack: { ...prev.frontOfPack, netWeightSlot: e.target.value },
                      }))
                    }
                    placeholder="Contoh: Netto 350 g / 250 ml (atau [Wajib Verifikasi Klien])"
                    className={inputClass}
                  />
                </div>

                {/* Slot Wajib Trust Badge */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold">
                      Slot Wajib Trust Badge (Logo + Nomor BPOM / P-IRT / Halal)
                    </label>
                    <span className={`font-mono text-[11px] tabular-nums ${mutedText}`}>
                      {packagingVP.frontOfPack.trustBadgeSlots.length} slot
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newListInputs.trustBadgeSlots || ''}
                      onChange={e =>
                        setNewListInputs(prev => ({ ...prev, trustBadgeSlots: e.target.value }))
                      }
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addVpListItem('trustBadgeSlots');
                        }
                      }}
                      placeholder="Contoh: BPOM RI MD 867031002891 atau Halal [Wajib Verifikasi Klien]"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => addVpListItem('trustBadgeSlots')}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      <Plus size={13} />
                      Tambah
                    </button>
                  </div>
                  <ul className={`divide-y rounded-lg border ${isDark ? 'divide-slate-800 border-slate-800 bg-slate-900/60' : 'divide-slate-200 border-slate-200 bg-white'}`}>
                    {packagingVP.frontOfPack.trustBadgeSlots.map((slot, idx) => (
                      <li key={`tb-${idx}`} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                        <span className={slot.includes('[Wajib Verifikasi Klien]') ? 'text-amber-500 font-medium' : ''}>
                          {slot}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeVpListItem('trustBadgeSlots', idx)}
                          className={`p-1 hover:text-red-500 ${mutedText}`}
                          aria-label="Hapus trust badge"
                        >
                          <Trash2 size={12} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* 3. Blok Teks Panel Belakang & Kepatuhan Etika */}
              <div className={`rounded-xl border p-4 space-y-4 ${subtleSurface}`}>
                <div className="flex items-center gap-2">
                  <ShieldCheck size={15} className="text-emerald-500" />
                  <h3 className="text-xs font-semibold">
                    C. Blok Teks Panel Belakang &amp; Kepatuhan Klaim (Back-of-Pack &amp; Etika)
                  </h3>
                </div>

                {/* Cara Pakai Terukur */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold">
                    Cara Pakai / Penyajian Terukur (Takaran Pasti, Bukan Instruksi Kabur)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newListInputs.measuredUsageSteps || ''}
                      onChange={e =>
                        setNewListInputs(prev => ({ ...prev, measuredUsageSteps: e.target.value }))
                      }
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addVpListItem('measuredUsageSteps');
                        }
                      }}
                      placeholder="Contoh: Larutkan 1 sdm (15 ml) ke dalam 200 ml air hangat/dingin"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => addVpListItem('measuredUsageSteps')}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      <Plus size={13} />
                      Tambah
                    </button>
                  </div>
                  <ul className={`divide-y rounded-lg border ${isDark ? 'divide-slate-800 border-slate-800 bg-slate-900/60' : 'divide-slate-200 border-slate-200 bg-white'}`}>
                    {packagingVP.backOfPack.measuredUsageSteps.map((step, idx) => (
                      <li key={`usage-${idx}`} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                        <span>{idx + 1}. {step.replace(/^\d+[\.\)]\s*/, '')}</span>
                        <button
                          type="button"
                          onClick={() => removeVpListItem('measuredUsageSteps', idx)}
                          className={`p-1 hover:text-red-500 ${mutedText}`}
                          aria-label="Hapus langkah"
                        >
                          <Trash2 size={12} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Batas Etika / Disclaimer */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">
                    Batas Etika / Disclaimer (Anti-Overclaim Medis)
                  </label>
                  <textarea
                    rows={3}
                    value={packagingVP.backOfPack.ethicsDisclaimer}
                    onChange={e =>
                      updatePackagingVP(prev => ({
                        ...prev,
                        backOfPack: { ...prev.backOfPack, ethicsDisclaimer: e.target.value },
                      }))
                    }
                    placeholder="Cegah klaim 'obat/menyembuhkan penyakit'; sertakan panduan aman konsumsi/perawatan..."
                    className={inputClass}
                  />
                </div>

                {/* Daftar Data [Wajib Verifikasi Klien] */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-amber-500">
                      Data Belum Lengkap [Wajib Verifikasi Klien]
                    </label>
                    <span className={`font-mono text-[11px] tabular-nums ${mutedText}`}>
                      {packagingVP.backOfPack.verificationFlags.length} item
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newListInputs.verificationFlags || ''}
                      onChange={e =>
                        setNewListInputs(prev => ({ ...prev, verificationFlags: e.target.value }))
                      }
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addVpListItem('verificationFlags');
                        }
                      }}
                      placeholder="Contoh: Nomor BPOM varian 1L [Wajib Verifikasi Klien]"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => addVpListItem('verificationFlags')}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      <Plus size={13} />
                      Tambah
                    </button>
                  </div>
                  {packagingVP.backOfPack.verificationFlags.length > 0 ? (
                    <ul className={`divide-y rounded-lg border ${isDark ? 'divide-slate-800 border-amber-500/30 bg-amber-500/5' : 'divide-amber-200 border-amber-200 bg-amber-50/70'}`}>
                      {packagingVP.backOfPack.verificationFlags.map((flag, idx) => (
                        <li key={`flag-${idx}`} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                          <span className="text-amber-500">{flag}</span>
                          <button
                            type="button"
                            onClick={() => removeVpListItem('verificationFlags', idx)}
                            className={`p-1 hover:text-red-500 ${mutedText}`}
                            aria-label="Hapus tanda verifikasi"
                          >
                            <Trash2 size={12} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-emerald-500">Seluruh data wajib sudah terverifikasi klien.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'audience' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold">03. Target Audiens &amp; Konteks Pasar</h2>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Digunakan saat menilai apakah poster, kemasan, feed Instagram, atau halaman website relevan dengan audiens yang dituju.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Profil Audiens Utama</label>
                <textarea
                  rows={3}
                  value={brain.targetAudience}
                  onChange={e => updateBrain({ targetAudience: e.target.value })}
                  placeholder="Usia, daya beli, gaya hidup, kebiasaan belanja, dan ekspektasi visual audiens..."
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Posisi &amp; Pembeda di Pasar</label>
                <textarea
                  rows={3}
                  value={brain.marketDifferentiator}
                  onChange={e => updateBrain({ marketDifferentiator: e.target.value })}
                  placeholder="Bagaimana brand ini harus terlihat berbeda dari kompetitor di rak toko maupun media sosial?"
                  className={inputClass}
                />
              </div>

              {renderEditableList(
                'audiencePainPoints',
                'Masalah & Kebutuhan Audiens (Pain Points)',
                'Contoh: Khawatir produk campuran gula, Bingung memilih produk asli'
              )}

              {renderEditableList(
                'competitors',
                'Kompetitor Pembanding',
                'Contoh: Brand A, Brand B (opsional)'
              )}
            </div>
          )}

          {activeSection === 'tone' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold">04. Suara Merek (Tone of Voice)</h2>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Aturan komunikasi verbal untuk mengecek headline poster, caption Instagram, copy kemasan, dan teks website.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Karakter &amp; Gaya Bahasa</label>
                <textarea
                  rows={3}
                  value={brain.toneOfVoice}
                  onChange={e => updateBrain({ toneOfVoice: e.target.value })}
                  placeholder="Contoh: Hangat, edukatif, terpercaya, elegan tanpa kaku..."
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {renderEditableList(
                  'doUseWords',
                  'Kata & Gaya Dianjurkan (Do Use)',
                  'Contoh: murni, panen alami, artisan, teruji',
                  'Diksi yang memperkuat citra merek.'
                )}

                {renderEditableList(
                  'avoidWords',
                  'Kata & Gaya Dilarang (Avoid Words)',
                  'Contoh: murahan, diskon gila, abal-abal, menyembuhkan penyakit',
                  'Brand Audit akan otomatis menandai pelanggaran jika kata ini muncul di materi.'
                )}
              </div>

              {renderEditableList(
                'samplePhrases',
                'Contoh Kalimat Khas Brand',
                'Contoh: Dipanen langsung dari hutan tropis tanpa proses pemanasan berlebih.'
              )}
            </div>
          )}

          {activeSection === 'visual' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-semibold">05. Aturan Identitas Visual</h2>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Standar palet warna, tipografi, logo acuan, dan arah fotografi yang diperiksa secara visual oleh Gemini multimodal.
                </p>
              </div>

              {/* Official Palette */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold">Palet Warna Resmi (HEX)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={e => setNewColorHex(e.target.value)}
                      className="h-8 w-8 cursor-pointer rounded border border-slate-700 bg-transparent"
                      aria-label="Pilih warna baru"
                    />
                    <input
                      type="text"
                      value={newColorHex}
                      onChange={e => setNewColorHex(e.target.value)}
                      className={`${inputClass} w-28 font-mono text-xs uppercase`}
                    />
                    <button
                      type="button"
                      onClick={handleAddColor}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      <Plus size={13} />
                      Tambah
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                  {brain.primaryColors.map((hex, idx) => (
                    <div
                      key={`${hex}-${idx}`}
                      className={`rounded-lg border p-2 space-y-2 ${subtleSurface}`}
                    >
                      <div
                        className="h-12 w-full rounded-md border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                      <div className="flex items-center justify-between gap-1">
                        <input
                          type="color"
                          value={hex}
                          onChange={e => handleUpdateColor(idx, e.target.value)}
                          className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent"
                          aria-label={`Ubah warna ${idx + 1}`}
                        />
                        <span className="font-mono text-[11px] tabular-nums uppercase">{hex}</span>
                        {brain.primaryColors.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveColor(idx)}
                            className={`hover:text-red-500 ${mutedText}`}
                            aria-label="Hapus warna"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Typography & Logo Reference */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">Tipografi Display / Judul</label>
                    <select
                      value={brain.typographyDisplay}
                      onChange={e => updateBrain({ typographyDisplay: e.target.value })}
                      className={inputClass}
                    >
                      {!FONT_OPTIONS.includes(brain.typographyDisplay) && (
                        <option value={brain.typographyDisplay}>{brain.typographyDisplay}</option>
                      )}
                      {FONT_OPTIONS.map(f => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">Tipografi Body / Teks</label>
                    <select
                      value={brain.typographyBody}
                      onChange={e => updateBrain({ typographyBody: e.target.value })}
                      className={inputClass}
                    >
                      {!FONT_OPTIONS.includes(brain.typographyBody) && (
                        <option value={brain.typographyBody}>{brain.typographyBody}</option>
                      )}
                      {FONT_OPTIONS.map(f => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Official Logo Reference */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Logo Acuan Resmi (Pembanding Brand Audit)</label>
                  <div className={`flex items-center gap-3 rounded-lg border p-3 ${subtleSurface}`}>
                    <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-slate-700/40 bg-slate-800/40 shrink-0">
                      {brain.logoReferenceUrl ? (
                        <img
                          src={brain.logoReferenceUrl}
                          alt={`Logo acuan ${brief.brandName}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <ImageIcon size={20} className={mutedText} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <p className={`text-[11px] leading-snug ${mutedText}`}>
                        Jika diunggah, sistem akan membandingkan langsung penggunaan logo pada poster, kemasan, IG, dan website terhadap logo resmi ini.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-slate-700"
                        >
                          <Upload size={12} />
                          Unggah Logo
                        </button>
                        {brain.logoReferenceUrl && (
                          <button
                            type="button"
                            onClick={() => updateBrain({ logoReferenceUrl: null })}
                            className={`rounded-md px-2 py-1.5 text-[11px] hover:text-red-500 ${mutedText}`}
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Aturan Gaya Visual &amp; Komposisi</label>
                <textarea
                  rows={3}
                  value={brain.visualStyleRules}
                  onChange={e => updateBrain({ visualStyleRules: e.target.value })}
                  placeholder="Contoh: Minimalis modern dengan ruang kosong lapang, garis tipis presisi, hindari efek glow..."
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Arah Fotografi &amp; Mood Pencahayaan</label>
                <textarea
                  rows={3}
                  value={brain.photographyDirection}
                  onChange={e => updateBrain({ photographyDirection: e.target.value })}
                  placeholder="Contoh: Natural daylight lembut, properti kayu/linen earth-tone, fokus tajam pada tekstur produk..."
                  className={inputClass}
                />
              </div>

              {renderEditableList(
                'visualDonts',
                'Larangan Visual (Visual Don\'ts)',
                'Contoh: Hindari warna neon, Jangan letakkan teks gelap di atas foto gelap',
                'Setiap pelanggaran dari daftar ini akan langsung disorot pada hasil audit.'
              )}
            </div>
          )}

          {activeSection === 'ingest' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-semibold">06. Ekstrak Otomatis &amp; Impor JSON</h2>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Ekstrak DNA Brand + Value Proposition panel depan/belakang kemasan langsung dari Brief aktif, website klien, PDF brandbook, atau screenshot pendukung — tanpa mengarang nomor izin.
                </p>
              </div>

              {/* Auto-Extract Form */}
              <div className={`rounded-xl border p-4 space-y-4 ${subtleSurface}`}>
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-red-500" />
                  <h3 className="text-sm font-semibold">Auto-Extract Brand Brain &amp; Packaging VP</h3>
                </div>

                {/* Include Active Brief Checkbox */}
                <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={includeActiveBrief}
                    onChange={e => setIncludeActiveBrief(e.target.checked)}
                    className="mt-0.5 rounded border-slate-600 text-red-600 focus:ring-red-500"
                  />
                  <span>
                    <strong>Sertakan data Brief &amp; Legalitas aktif ({brief.briefNumber})</strong> — otomatis membaca komposisi, netto, BPOM/P-IRT/Halal, target pasar, dan catatan klien.
                  </span>
                </label>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">URL Website Klien (Opsional)</label>
                  <div className="flex items-center gap-2">
                    <Globe size={15} className={mutedText} />
                    <input
                      type="url"
                      value={extractUrl}
                      onChange={e => setExtractUrl(e.target.value)}
                      placeholder="https://contohbrand.id"
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* 2-Slot Combined Upload Area: PDF Strategy + Visual References */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Slot 1: PDF Strategy / Brandbook */}
                  <div
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      isDark ? 'border-slate-700/80 bg-slate-900/60' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <FileText size={14} className="text-red-500 shrink-0" />
                          <span>1. Dokumen Strategi / Brandbook (PDF)</span>
                        </div>
                        <p className={`text-[11px] mt-0.5 leading-relaxed ${mutedText}`}>
                          Profil usaha, USP, segmen SKU, harga, legalitas &amp; tone bahasa (opsional, maks. 3,2 MB).
                        </p>
                      </div>
                    </div>

                    <input
                      ref={extractPdfInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={handleExtractPdfSelect}
                      className="hidden"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => extractPdfInputRef.current?.click()}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                          isDark
                            ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                            : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Upload size={13} />
                        {extractPdf ? 'Ganti File PDF' : 'Pilih File PDF'}
                      </button>
                    </div>

                    {extractPdf && (
                      <div
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                          isDark
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText size={14} className="text-emerald-500 shrink-0" />
                          <div className="min-w-0">
                            <div className="truncate font-medium">{extractPdf.name}</div>
                            <div className="text-[10px] opacity-80">{formatFileSize(extractPdf.sizeBytes)}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setExtractPdf(null)}
                          className="rounded p-1 hover:text-red-500 shrink-0"
                          title="Hapus file PDF"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Slot 2: Visual References (PNG / JPG / WEBP, up to 3) */}
                  <div
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      isDark ? 'border-slate-700/80 bg-slate-900/60' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <ImageIcon size={14} className="text-red-500 shrink-0" />
                          <span>2. Referensi Visual Nyata (PNG / JPG)</span>
                        </div>
                        <p className={`text-[11px] mt-0.5 leading-relaxed ${mutedText}`}>
                          Poster, kemasan, atau screenshot feed IG untuk baca warna HEX, tipografi &amp; mood foto (maks. 3 gambar).
                        </p>
                      </div>
                    </div>

                    <input
                      ref={extractVisualsInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      onChange={handleExtractVisualsSelect}
                      className="hidden"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={extractVisuals.length >= 3}
                        onClick={() => extractVisualsInputRef.current?.click()}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-45 disabled:cursor-not-allowed ${
                          isDark
                            ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                            : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Upload size={13} />
                        {extractVisuals.length > 0
                          ? `Tambah Gambar (${extractVisuals.length}/3)`
                          : 'Pilih Gambar Visual'}
                      </button>
                    </div>

                    {extractVisuals.length > 0 && (
                      <div className="grid grid-cols-3 gap-2 pt-0.5">
                        {extractVisuals.map(img => (
                          <div
                            key={img.id}
                            className={`relative group rounded-lg border overflow-hidden ${
                              isDark ? 'border-slate-700 bg-slate-950' : 'border-slate-200 bg-slate-100'
                            }`}
                          >
                            <img
                              src={img.previewUrl}
                              alt={img.name}
                              className="h-16 w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setExtractVisuals(prev => prev.filter(item => item.id !== img.id))
                              }
                              className="absolute top-1 right-1 rounded-md bg-black/75 p-1 text-white hover:bg-red-600 transition"
                              title={`Hapus ${img.name}`}
                            >
                              <Trash2 size={11} />
                            </button>
                            <div className="px-1.5 py-1 text-[10px] truncate opacity-85">
                              {formatFileSize(img.sizeBytes)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {(extractPdf || extractVisuals.length > 0) && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[11px] ${
                      totalExtractBytes > 3.1 * 1024 * 1024
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                        : isDark
                          ? 'border-slate-700/80 bg-slate-900/70 text-slate-300'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    <span>
                      Lampiran siap diekstrak:{' '}
                      <strong>
                        {[
                          extractPdf ? '1 PDF Strategi' : '',
                          extractVisuals.length > 0 ? `${extractVisuals.length} Gambar Visual` : '',
                        ]
                          .filter(Boolean)
                          .join(' + ')}
                      </strong>
                    </span>
                    <span className="tabular-nums">
                      Estimasi total: <strong>{formatFileSize(totalExtractBytes)}</strong>
                      {totalExtractBytes > 3.1 * 1024 * 1024 ? ' (mendekati batas server)' : ' (aman)'}
                    </span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Tempel Profil Usaha / Catatan Wawancara / Daftar Harga SKU (Opsional)</label>
                  <textarea
                    rows={4}
                    value={extractText}
                    onChange={e => setExtractText(e.target.value)}
                    placeholder="Tempel info varian ukuran (retail vs hampers vs B2B), harga per botol, keunggulan bahan, atau hasil wawancara klien..."
                    className={inputClass}
                  />
                </div>

                {extractError && (
                  <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                    {extractError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isExtracting}
                  onClick={handleRunAiExtract}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition"
                >
                  {isExtracting ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Mengekstrak DNA Brand &amp; Packaging VP...
                    </>
                  ) : (
                    <>
                      <Brain size={14} />
                      Ekstrak Brand Brain &amp; Packaging VP Otomatis
                    </>
                  )}
                </button>
              </div>

              {/* JSON Interoperability */}
              <div className={`rounded-xl border p-4 space-y-3 ${subtleSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Import &amp; Export Standar brand-profile.v1.json</h3>
                  <span className={`font-mono text-[11px] ${mutedText}`}>schemaVersion: brand-profile.v1</span>
                </div>
                <p className={`text-xs leading-relaxed ${mutedText}`}>
                  Standar JSON terbuka dua arah yang menyimpan DNA Brand, audiens, tone, identitas visual, dan ekstensi Studio Kemasan tanpa mengunci data Anda ke aplikasi tertentu.
                  {APP_BRAND.showEcosystemBadge ? ` ${APP_BRAND.ecosystemNote}` : ''}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => jsonImportRef.current?.click()}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                      isDark
                        ? 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <Upload size={14} />
                    Import Brand Brain (JSON)
                  </button>
                  <button
                    type="button"
                    onClick={handleExportBrainJson}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                      isDark
                        ? 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <Download size={14} />
                    Export Brand Brain (JSON)
                  </button>
                </div>
              </div>

              {/* Knowledge History */}
              {brain.knowledgeDocs.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold">Riwayat Sumber Pengetahuan Brand</h3>
                  <ul className={`divide-y rounded-lg border ${isDark ? 'divide-slate-800 border-slate-800' : 'divide-slate-200 border-slate-200'}`}>
                    {brain.knowledgeDocs.map(doc => (
                      <li key={doc.id} className="flex items-start justify-between gap-3 p-3 text-xs">
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-medium truncate">{doc.title}</div>
                          <p className={`text-[11px] leading-relaxed ${mutedText}`}>{doc.summary}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateBrain({
                              knowledgeDocs: brain.knowledgeDocs.filter(d => d.id !== doc.id),
                            })
                          }
                          className={`p-1 hover:text-red-500 shrink-0 ${mutedText}`}
                          aria-label="Hapus sumber"
                        >
                          <Trash2 size={13} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Live Brand Brain Summary Column */}
        <aside className={`lg:col-span-4 rounded-xl border p-5 space-y-5 lg:sticky lg:top-20 ${surfaceClass}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Ringkasan DNA &amp; VP Kemasan</h3>
            <span className="font-mono text-xs font-semibold tabular-nums text-red-500">
              {completeness}% siap
            </span>
          </div>

          <div className={`h-1.5 w-full overflow-hidden rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
            <div
              className="h-full bg-red-600 transition-all duration-300"
              style={{ width: `${completeness}%` }}
            />
          </div>

          {/* Logo + Hook Snapshot */}
          <div className={`flex items-center gap-3 rounded-lg border p-3 ${subtleSurface}`}>
            <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg bg-slate-800/50 shrink-0">
              {brain.logoReferenceUrl ? (
                <img
                  src={brain.logoReferenceUrl}
                  alt={brief.brandName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain p-1"
                />
              ) : (
                <Brain size={18} className="text-red-500" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{brief.brandName}</div>
              <p className={`text-xs truncate ${mutedText}`}>
                {packagingVP.frontOfPack.primaryHook || brain.tagline || 'Hook belum diisi'}
              </p>
            </div>
          </div>

          {/* Front-of-Pack Quick Preview */}
          <div className={`rounded-lg border p-3 space-y-1.5 text-xs ${subtleSurface}`}>
            <div className={`text-[11px] font-semibold ${mutedText}`}>Hierarki Panel Depan (3 Detik)</div>
            <div className="font-semibold leading-snug">{packagingVP.frontOfPack.primaryHook}</div>
            <div className={`text-[11px] ${mutedText}`}>{packagingVP.frontOfPack.technicalProof}</div>
            <div className={`text-[11px] font-mono ${mutedText}`}>{packagingVP.frontOfPack.netWeightSlot}</div>
          </div>

          {/* Color Strip */}
          <div className="space-y-1.5">
            <div className={`text-[11px] font-medium ${mutedText}`}>Palet Resmi</div>
            <div className="flex h-8 w-full overflow-hidden rounded-lg border border-black/15">
              {brain.primaryColors.map((hex, i) => (
                <div
                  key={`${hex}-${i}`}
                  title={hex}
                  className="flex-1"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            <div className={`flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[10px] tabular-nums ${mutedText}`}>
              {brain.primaryColors.map((hex, i) => (
                <span key={`${hex}-lbl-${i}`}>{hex}</span>
              ))}
            </div>
          </div>

          {/* Typography & Verification Snapshot */}
          <div className={`space-y-2.5 border-t pt-4 text-xs ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={mutedText}>Tipografi</span>
              <span className="font-medium text-right">
                {brain.typographyDisplay} / {brain.typographyBody}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className={mutedText}>Slot Trust Badge</span>
              <span className="font-mono tabular-nums font-medium">
                {packagingVP.frontOfPack.trustBadgeSlots.length} slot
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className={mutedText}>Wajib Verifikasi Klien</span>
              <span
                className={`font-mono tabular-nums font-medium ${
                  packagingVP.backOfPack.verificationFlags.length > 0 ? 'text-amber-500' : 'text-emerald-500'
                }`}
              >
                {packagingVP.backOfPack.verificationFlags.length} item
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className={mutedText}>Riwayat Brand Audit</span>
              <span className="font-mono tabular-nums font-medium">{(brief.brandAudits || []).length} aset</span>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                exportBrandBrainPdf(brief, brain, brief.brandAudits || []);
                onNotify('Laporan PDF Brand Brain & VP Kemasan diunduh.');
              }}
              className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold transition ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Download size={14} />
              <span>Unduh Laporan Brand Brain (.PDF)</span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchTab('brand-audit')}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 transition"
            >
              <span>Uji Aset di Brand Audit</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </aside>
      </div>

      {/* Import Preview Confirmation Modal */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-brand-profile-title"
        >
          <div
            className={`w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
              isDark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div
              className={`flex items-start justify-between gap-4 border-b px-5 py-4 ${
                isDark ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div>
                <h2 id="import-brand-profile-title" className="text-base font-bold">
                  Pratinjau Import Brand Brain (JSON)
                </h2>
                <p className={`mt-0.5 text-xs ${mutedText}`}>
                  File: <span className="font-mono">{pendingImport.fileName}</span> · Skema:{' '}
                  <span className="font-mono">{pendingImport.result.preview.schemaVersion}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className={`rounded-lg p-1.5 transition ${isDark ? 'text-slate-400 hover:bg-slate-800 hover:text-white' : 'text-slate-500 hover:bg-slate-200'}`}
                aria-label="Tutup pratinjau"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {pendingImport.result.preview.warnings.length > 0 && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs space-y-1 ${
                    isDark
                      ? 'border-amber-500/40 bg-amber-950/30 text-amber-200'
                      : 'border-amber-300 bg-amber-50 text-amber-900'
                  }`}
                >
                  {pendingImport.result.preview.warnings.map((w, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Color Swatch Strip */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">Palet Warna Terdeteksi</span>
                  <span className={`font-mono text-[11px] ${mutedText}`}>
                    Sumber: {pendingImport.result.preview.sourceApp}
                  </span>
                </div>
                <div className="flex h-8 w-full overflow-hidden rounded-lg border border-black/15">
                  {pendingImport.result.preview.colors.map((hex, idx) => (
                    <div
                      key={`${hex}-${idx}`}
                      title={hex}
                      className="flex-1"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <div className={`flex flex-wrap gap-x-2.5 gap-y-1 font-mono text-[11px] ${mutedText}`}>
                  {pendingImport.result.preview.colors.map((hex, idx) => (
                    <span key={`${hex}-txt-${idx}`}>{hex}</span>
                  ))}
                </div>
              </div>

              {/* Mapped Fields Table */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold">
                  Field Berhasil Dipetakan ({pendingImport.result.preview.mappedFields.length})
                </div>
                <div
                  className={`divide-y rounded-xl border ${
                    isDark ? 'divide-slate-800 border-slate-800 bg-slate-950/60' : 'divide-slate-200 border-slate-200 bg-slate-50/70'
                  }`}
                >
                  {pendingImport.result.preview.mappedFields.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-3 px-3.5 py-2 text-xs">
                      <span className={`col-span-4 font-medium ${mutedText}`}>{item.label}</span>
                      <span className="col-span-8 break-words leading-relaxed">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                Menekan <strong>Terapkan ke Proyek Aktif</strong> akan memperbarui Brand Brain dan palet pada proyek{' '}
                <strong>{brief.brandName}</strong>. Field opsional lintas workflow disimpan utuh untuk keperluan export ulang.
              </p>
            </div>

            <div
              className={`flex items-center justify-end gap-2 border-t px-5 py-3.5 ${
                isDark ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className={`rounded-lg border px-4 py-2 text-xs font-semibold transition ${
                  isDark
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmImportJson}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition"
              >
                <Check size={14} />
                Terapkan ke Proyek Aktif
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
