import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BrandAuditRecord,
  BrandBrainProfile,
  BriefProject,
  CopyRevisionKit,
  VisualAuditAnnotation,
  VpTestVerdict,
} from '../../types';
import { compressImageFile } from '../../utils/brandBrainDefaults';
import { exportBrandAuditPdf } from '../../utils/brandAuditPdf';
import {
  fetchQuickAuditConfig,
  QuickAuditPublicConfig,
  runQuickAuditAnalysis,
  verifyQuickAuditCode,
} from '../../services/brandAiService';
import { APP_BRAND } from '../../config/appBrand';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Instagram,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  MessageCircle,
  Package,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';

type QuickChannel = 'packaging' | 'poster' | 'instagram-feed';

const QUICK_CHANNELS: Array<{
  id: QuickChannel;
  label: string;
  hint: string;
}> = [
  {
    id: 'packaging',
    label: 'Kemasan & Mockup',
    hint: 'Foto produk jadi, mockup botol/pouch/box, atau desain label depan.',
  },
  {
    id: 'poster',
    label: 'Poster & Promo',
    hint: 'Poster katalog, promo produk, banner marketplace, atau lineup varian.',
  },
  {
    id: 'instagram-feed',
    label: 'Konten Instagram',
    hint: 'Single post, cover carousel, atau tampilan iklan feed/story.',
  },
];

const REVISION_SLOTS: Array<{ key: keyof CopyRevisionKit; label: string }> = [
  { key: 'frontHeadline', label: 'Headline Depan (Hook 3 Detik)' },
  { key: 'proofSubheadline', label: 'Sub-headline Bukti Teknis' },
  { key: 'priceVariantLabel', label: 'Label Harga / Varian & Anchoring' },
  { key: 'trustSignals', label: 'Trust Signals & Legalitas' },
  { key: 'footerCta', label: 'Footer CTA & Jalur Beli Mobile' },
];

const LOCAL_QUOTA_KEY_PREFIX = 'obee_quick_audit_used_v1_';

function sanitizeDigits(value: string): string {
  return value.replace(/[^\d]/g, '').slice(0, 18);
}

function sanitizeInstagramHandle(value: string): string {
  return value.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '').slice(0, 40) || APP_BRAND.instagramHandle;
}

function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  const cleanDigits = sanitizeDigits(phoneDigits);
  const encoded = encodeURIComponent(message);
  if (cleanDigits.length >= 9) {
    return `https://wa.me/${cleanDigits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

function buildInstagramProfileUrl(handle: string): string {
  return `https://instagram.com/${sanitizeInstagramHandle(handle)}`;
}

function buildInstagramDmUrl(handle: string): string {
  return `https://ig.me/m/${sanitizeInstagramHandle(handle)}`;
}

function getLocalUsedCount(batchKey: string): number {
  try {
    const raw = localStorage.getItem(`${LOCAL_QUOTA_KEY_PREFIX}${batchKey}`);
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

function setLocalUsedCount(batchKey: string, count: number): void {
  try {
    localStorage.setItem(`${LOCAL_QUOTA_KEY_PREFIX}${batchKey}`, String(Math.max(0, count)));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

function getScoreTone(score: number) {
  if (score >= 80) {
    return {
      label: 'Kuat / Selaras',
      textColor: 'text-emerald-700',
      barColor: 'bg-emerald-600',
      strokeColor: '#059669',
    };
  }
  if (score >= 60) {
    return {
      label: 'Perlu Penyesuaian',
      textColor: 'text-amber-700',
      barColor: 'bg-amber-500',
      strokeColor: '#d97706',
    };
  }
  return {
    label: 'Lemah / Menyimpang',
    textColor: 'text-red-700',
    barColor: 'bg-red-600',
    strokeColor: '#dc2626',
  };
}

function getVpVerdictStyle(verdict: VpTestVerdict) {
  if (verdict === 'LOLOS') {
    return {
      textColor: 'text-emerald-700',
      surface: 'bg-emerald-50/70 border-emerald-200',
    };
  }
  if (verdict === 'SETENGAH LOLOS') {
    return {
      textColor: 'text-amber-800',
      surface: 'bg-amber-50/70 border-amber-200',
    };
  }
  return {
    textColor: 'text-red-700',
    surface: 'bg-red-50/70 border-red-200',
  };
}

function ScoreRing({ score, size = 76 }: { score: number; size?: number }) {
  const tone = getScoreTone(score);
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone.strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-mono text-xl font-bold tabular-nums text-slate-900">{clamped}</span>
        <span className="mt-0.5 text-[10px] font-medium text-slate-500">/100</span>
      </div>
    </div>
  );
}

export const QuickAuditPublicPage: React.FC = () => {
  // Server runtime config
  const [config, setConfig] = useState<QuickAuditPublicConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  // Access code gate state (kept only in React memory, never persisted to localStorage)
  const [codeInput, setCodeInput] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('code') || '').trim().slice(0, 64);
    } catch {
      return '';
    }
  });
  const [verifiedCode, setVerifiedCode] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Remaining quota state (synced with both server IP quota & local device counter)
  const [remainingAttempts, setRemainingAttempts] = useState<number>(2);
  const [maxAttempts, setMaxAttempts] = useState<number>(2);

  // Quick Audit form state
  const [channel, setChannel] = useState<QuickChannel>('packaging');
  const [productName, setProductName] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [keyBenefit, setKeyBenefit] = useState('');
  const [uploadedAsset, setUploadedAsset] = useState<{
    dataUrl: string;
    base64: string;
    mimeType: string;
    fileName: string;
  } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  // Result display state
  const [auditResult, setAuditResult] = useState<BrandAuditRecord | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'silent' | 'visual'>('silent');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultSectionRef = useRef<HTMLDivElement>(null);

  const batchStorageKey = useMemo(() => {
    const raw = (config?.batchLabel || 'default').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    return raw.slice(0, 48) || 'default';
  }, [config?.batchLabel]);

  // Ensure crisp light canvas on public page regardless of saved internal dark theme
  useEffect(() => {
    const hadDark = document.documentElement.classList.contains('dark');
    document.documentElement.classList.remove('dark');
    const prevTitle = document.title;
    document.title = `Quick Audit Kemasan & Poster — ${APP_BRAND.appName}`;
    return () => {
      document.title = prevTitle;
      if (hadDark) {
        document.documentElement.classList.add('dark');
      }
    };
  }, []);

  // Load public server configuration on mount
  useEffect(() => {
    let active = true;
    setConfigLoading(true);
    fetchQuickAuditConfig()
      .then(cfg => {
        if (!active) return;
        setConfig(cfg);
        setMaxAttempts(cfg.maxAttempts);
        const key = (cfg.batchLabel || 'default').toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 48);
        const localUsed = getLocalUsedCount(key);
        const localRemaining = Math.max(0, cfg.maxAttempts - localUsed);
        setRemainingAttempts(Math.min(cfg.remainingAttempts, localRemaining));
        setConfigError(null);
      })
      .catch(err => {
        if (!active) return;
        setConfigError(err instanceof Error ? err.message : 'Gagal terhubung ke server audit.');
      })
      .finally(() => {
        if (active) setConfigLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    const trimmed = codeInput.trim();
    if (!trimmed) {
      setVerifyError('Masukkan kode akses yang Anda terima lewat DM Instagram.');
      return;
    }

    setIsVerifying(true);
    try {
      const resp = await verifyQuickAuditCode(trimmed);
      setVerifiedCode(trimmed);
      const serverMax = resp.maxAttempts ?? config?.maxAttempts ?? 2;
      const serverRem = resp.remainingAttempts ?? serverMax;
      const localRem = Math.max(0, serverMax - getLocalUsedCount(batchStorageKey));
      setMaxAttempts(serverMax);
      setRemainingAttempts(Math.min(serverRem, localRem));
    } catch (err: unknown) {
      setVerifyError(err instanceof Error ? err.message : 'Kode akses tidak cocok.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleFileSelected = async (file: File) => {
    setAnalyzeError(null);
    if (!file.type.startsWith('image/')) {
      setAnalyzeError('Unggah gambar desain dalam format PNG, JPG, atau WEBP.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setAnalyzeError('Ukuran file maksimal 12 MB. Pilih file yang lebih ringan.');
      return;
    }
    try {
      const compressed = await compressImageFile(file, 1400, 0.85);
      setUploadedAsset({
        ...compressed,
        fileName: file.name,
      });
    } catch (err: unknown) {
      setAnalyzeError(err instanceof Error ? err.message : 'Gagal membaca file gambar.');
    }
  };

  const handleRunQuickAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnalyzeError(null);

    if (!verifiedCode) {
      setAnalyzeError('Silakan masukkan kode akses terlebih dahulu.');
      return;
    }
    if (remainingAttempts <= 0) {
      setAnalyzeError(
        `Kuota uji coba gratis (${maxAttempts}x) pada perangkat ini sudah habis. Hubungi kami via WhatsApp untuk audit lengkap.`
      );
      return;
    }
    if (!productName.trim()) {
      setAnalyzeError('Isi nama produk atau merek Anda agar hasil audit lebih tajam.');
      return;
    }
    if (!uploadedAsset) {
      setAnalyzeError('Unggah 1 foto kemasan, poster, atau konten terlebih dahulu.');
      return;
    }

    setIsAnalyzing(true);
    try {
      const resp = await runQuickAuditAnalysis({
        accessCode: verifiedCode,
        channel,
        productName: productName.trim(),
        targetAudience: targetAudience.trim(),
        keyBenefit: keyBenefit.trim(),
        imageBase64: uploadedAsset.base64,
        imageMimeType: uploadedAsset.mimeType,
      });

      if (!resp.audit) {
        throw new Error('Hasil audit tidak lengkap. Silakan coba ulang.');
      }

      const nextLocalUsed = getLocalUsedCount(batchStorageKey) + 1;
      setLocalUsedCount(batchStorageKey, nextLocalUsed);
      const serverMax = resp.maxAttempts ?? maxAttempts;
      const serverRem = resp.remainingAttempts ?? Math.max(0, serverMax - nextLocalUsed);
      const localRem = Math.max(0, serverMax - nextLocalUsed);
      setMaxAttempts(serverMax);
      setRemainingAttempts(Math.min(serverRem, localRem));

      const record: BrandAuditRecord = {
        id: `qa_${Date.now()}`,
        channel,
        assetTitle: productName.trim(),
        assetPreviewUrl: uploadedAsset.dataUrl,
        analyzedAt: new Date().toISOString(),
        ...resp.audit,
      };
      setAuditResult(record);
      setActivePinId(record.visualAnnotations?.[0]?.id || null);
      setShowOverlay(true);

      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch (err: unknown) {
      setAnalyzeError(err instanceof Error ? err.message : 'Gagal menjalankan analisa audit.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const handleDownloadPdf = () => {
    if (!auditResult) return;
    const nowIso = new Date().toISOString();
    const syntheticBrief: BriefProject = {
      id: 'quick-audit-guest',
      briefNumber: 'QUICK-AUDIT',
      clientName: 'Peserta Akses Terbatas',
      brandName: productName.trim() || auditResult.assetTitle,
      packageName: 'Quick Audit Kemasan & Poster',
      category: QUICK_CHANNELS.find(c => c.id === channel)?.label || 'Kemasan & Poster',
      status: 'draft',
      creatorName: APP_BRAND.appName,
      createdAt: nowIso,
      updatedAt: nowIso,
      personality: {
        ekonomisMewah: 3,
        feminimMaskulin: 3,
        tradisionalModern: 3,
        simpleRumit: 3,
        monoFullcolor: 3,
        anakDewasa: 3,
        funSerius: 3,
      },
      lookfeel: [],
      jenisLogo: '',
      bentukIcon: '',
      targetMarket: { economy: 'Menengah Atas', age: 'Semua Usia' },
      visualPhoto: { character: 'Normal', ratio: 'Square 1:1' },
      captionStyle: '',
      notes: keyBenefit.trim(),
      palette: auditResult.detectedColors || [],
      fontDisplay: 'Inter',
      fontBody: 'Inter',
      keywords: [],
      refImages: [],
      mockupConfig: {
        shape: 'box',
        color: '#ffffff',
        scene: 'studio-light',
        logo: null,
        logoScale: 0.8,
        logoX: 0,
        logoY: 0,
        logoRot: 0,
        prodName: productName.trim() || auditResult.assetTitle,
        prodTag: '',
        textFont: 'Inter',
        textColor: '#0f172a',
        textSize: 15,
        textY: 30,
        texture: 'none',
        textureOpacity: 0,
        materialStyle: 'matte',
        windowEnabled: false,
        extraImages: [],
        extraTexts: [],
      },
      sceneConfig: {
        items: [],
        showLogo: false,
        scene: 'studio-light',
      },
    };
    const syntheticBrain: BrandBrainProfile = {
      profileMode: 'business',
      brandSummary: keyBenefit.trim() || `Quick Audit untuk ${syntheticBrief.brandName}`,
      tagline: '',
      usp: keyBenefit.trim(),
      brandPromise: '',
      coreValues: [],
      targetAudience: targetAudience.trim() || 'Pembeli utama produk',
      audiencePainPoints: [],
      competitors: [],
      marketDifferentiator: '',
      toneOfVoice: '',
      doUseWords: [],
      avoidWords: [],
      samplePhrases: [],
      visualStyleRules: '',
      photographyDirection: '',
      visualDonts: [],
      primaryColors: auditResult.detectedColors || [],
      typographyDisplay: 'Inter',
      typographyBody: 'Inter',
      logoReferenceUrl: '',
      websiteUrl: '',
      instagramHandle: '',
      knowledgeDocs: [],
      updatedAt: nowIso,
    };
    exportBrandAuditPdf(syntheticBrief, syntheticBrain, [auditResult], auditResult);
  };

  const handleStartAnotherAudit = () => {
    setAuditResult(null);
    setUploadedAsset(null);
    setAnalyzeError(null);
    setActivePinId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const whatsappNumber = config?.whatsappNumber || APP_BRAND.whatsappNumber;
  const instagramHandle = config?.instagramHandle || APP_BRAND.instagramHandle;

  const waConsultMessage = useMemo(() => {
    if (auditResult) {
      return `Halo ${APP_BRAND.appName}, saya baru saja mencoba Quick Audit untuk "${auditResult.assetTitle}" (Skor Visual ${auditResult.visualConsistencyScore ?? auditResult.overallScore}/100, Skor Silent Selling ${auditResult.silentSellingScore ?? auditResult.overallScore}/100). Boleh konsultasi untuk perbaikan desain atau audit lengkap berbasis Brand Brain?`;
    }
    return `Halo ${APP_BRAND.appName}, saya tertarik dengan Quick Audit Kemasan & Poster serta layanan audit lengkap berbasis Brand Brain. Boleh info lebih lanjut?`;
  }, [auditResult]);

  const waWaitlistMessage =
    `Halo ${APP_BRAND.appName}, kuota Quick Audit batch saat ini penuh. Saya ingin mendaftar antrean untuk batch berikutnya.`;

  const waConsultHref = buildWhatsAppUrl(whatsappNumber, waConsultMessage);
  const waWaitlistHref = buildWhatsAppUrl(whatsappNumber, waWaitlistMessage);
  const igProfileHref = buildInstagramProfileUrl(instagramHandle);
  const igDmHref = buildInstagramDmUrl(instagramHandle);

  const annotations: VisualAuditAnnotation[] = auditResult?.visualAnnotations || [];
  const fixCount = annotations.filter(a => a.kind === 'fix').length;
  const keepCount = annotations.filter(a => a.kind === 'keep').length;

  const isBatchClosed = config ? !config.enabled : false;
  const isQuotaExhausted = Boolean(verifiedCode && remainingAttempts <= 0);

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 flex flex-col">
      {/* Top Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {APP_BRAND.wordmarkPrefix}
            {APP_BRAND.wordmarkSuffix && (
              <span style={{ color: APP_BRAND.accentColor }}>{APP_BRAND.wordmarkSuffix}</span>
            )}
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#cara-kerja"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Cara Kerja
            </a>
            <a
              href="#parameter-audit"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Parameter Audit
            </a>
            <a
              href="#konsultasi"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Konsultasi
            </a>
          </nav>

          <a
            href={waConsultHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E31E2B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#C81925] transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle size={14} />
            <span>Konsultasi WA</span>
          </a>
        </div>
      </header>

      <main id="top" className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 sm:py-12">
        {/* Quiet unboxed batch metadata line */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500 mb-4">
          <span className="text-slate-800 font-semibold">Quick Audit Kemasan &amp; Poster</span>
          <span aria-hidden="true">·</span>
          <span>{config?.batchLabel || 'Batch 1 · Akses Terbatas Followers'}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {verifiedCode
              ? `Sisa kuota: ${remainingAttempts} dari ${maxAttempts} percobaan`
              : `Kuota uji coba: maks. ${maxAttempts}x per perangkat`}
          </span>
        </div>

        {/* Loading state while checking server config */}
        {configLoading ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 flex flex-col items-center justify-center text-center">
            <Loader2 size={24} className="animate-spin text-[#E31E2B] mb-3" />
            <p className="text-sm font-medium text-slate-700">Memeriksa status akses batch...</p>
          </div>
        ) : configError ? (
          <div className="rounded-2xl bg-white border border-red-200 p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <AlertTriangle size={20} className="text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h1 className="text-base font-bold text-slate-900">Layanan sedang memuat ulang</h1>
                <p className="mt-1 text-sm text-slate-600">{configError}</p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  <RefreshCw size={14} />
                  <span>Muat Ulang Halaman</span>
                </button>
              </div>
            </div>
          </div>
        ) : isBatchClosed ? (
          /* STAGE 0: BATCH CLOSED / AUTOMATIC WAITLIST */
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <h1
                className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Kuota Akses Quick Audit Batch Ini Sudah Penuh
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                Terima kasih atas antusiasmenya. Untuk menjaga kecepatan dan ketajaman analisa,
                akses uji coba publik dibuka bertahap per gelombang. Anda tetap bisa masuk daftar
                antrean batch berikutnya atau langsung konsultasi desain kemasan Anda bersama tim kami.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href={waWaitlistHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#E31E2B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#C81925] transition-colors whitespace-nowrap"
                >
                  <MessageCircle size={16} />
                  <span>Daftar Antrean Batch Berikutnya</span>
                </a>
                <a
                  href={igProfileHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <Instagram size={16} />
                  <span>Follow @{instagramHandle}</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
                  <Lock size={16} className="text-[#E31E2B]" />
                  <span>Apa yang didapat saat batch dibuka?</span>
                </div>
                <ol className="mt-5 space-y-4 text-sm text-slate-600">
                  <li className="border-t border-slate-100 pt-3">
                    <span className="font-semibold text-slate-900">01. Dual Score Visual &amp; Silent Selling</span>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Penilaian terpisah antara estetika desain dan daya jual tanpa pramuniaga.
                    </p>
                  </li>
                  <li className="border-t border-slate-100 pt-3">
                    <span className="font-semibold text-slate-900">02. Peta Redline &amp; 3 Uji Value Proposition</span>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Titik merah area yang perlu diperbaiki langsung di atas gambar kemasan/poster Anda.
                    </p>
                  </li>
                  <li className="border-t border-slate-100 pt-3">
                    <span className="font-semibold text-slate-900">03. Revisi Teks Before → After &amp; PDF</span>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Teks pengganti siap tempel tanpa harus pemotretan ulang, bisa diunduh dalam PDF.
                    </p>
                  </li>
                </ol>
              </div>
              <p className="mt-6 text-xs text-slate-500">
                Pantau pengumuman kode akses baru melalui Reels &amp; Story @{instagramHandle}.
              </p>
            </div>
          </section>
        ) : !verifiedCode ? (
          /* STAGE 1: ACCESS CODE GATE */
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <h1
                className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.14]"
                style={{ textWrap: 'balance' }}
              >
                Cek Skor Kemasan &amp; Poster Produk Anda dalam 20 Detik
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                Unggah 1 foto kemasan, mockup, atau poster promo. Dapatkan skor estetika visual,
                skor daya jual (<em className="not-italic font-medium text-slate-800">Silent Selling</em>),
                peta anotasi Redline, serta rekomendasi teks perbaikan siap pakai.
              </p>

              <div id="cara-kerja" className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-5 border-t border-slate-200 pt-6">
                <div>
                  <p className="font-mono text-xs font-semibold text-[#E31E2B]">01</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">Masukkan Kode DM</p>
                  <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                    Gunakan kode undangan yang dikirim otomatis melalui DM Instagram kami.
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs font-semibold text-[#E31E2B]">02</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">Unggah 1 Desain</p>
                  <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                    Pilih foto kemasan, poster, atau konten dari galeri HP maupun komputer.
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs font-semibold text-[#E31E2B]">03</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">Terima Laporan PDF</p>
                  <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                    Lihat titik revisi Redline, copy pengganti Before → After, dan unduh PDF.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <KeyRound size={17} className="text-[#E31E2B]" />
                    <span>Buka Akses Uji Coba Terbatas</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                    Khusus followers yang sudah menerima kode akses batch melalui DM Instagram.
                  </p>

                  <form onSubmit={handleVerifySubmit} className="mt-6 space-y-4">
                    <div>
                      <label
                        htmlFor="quick-audit-code"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Kode Akses dari DM Instagram
                      </label>
                      <input
                        id="quick-audit-code"
                        type="text"
                        autoComplete="off"
                        value={codeInput}
                        onChange={e => {
                          setCodeInput(e.target.value.toUpperCase());
                          if (verifyError) setVerifyError(null);
                        }}
                        placeholder="Contoh: OBEE-B1"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 font-mono text-sm font-semibold tracking-wider text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#E31E2B] focus:outline-none focus:ring-2 focus:ring-[#E31E2B]/15"
                      />
                    </div>

                    {verifyError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 flex items-start gap-2"
                      >
                        <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
                        <span>{verifyError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isVerifying}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#E31E2B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#C81925] disabled:opacity-60 transition-colors"
                    >
                      {isVerifying ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Memverifikasi Kode...</span>
                        </>
                      ) : (
                        <>
                          <span>Buka Akses Quick Audit</span>
                          <ArrowRight size={16} />
                        </>
                      )}
                    </button>
                  </form>
                </div>

                <div className="mt-8 pt-5 border-t border-slate-100">
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Belum punya kode akses? Kunjungi Instagram kami dan komen kata kunci di postingan
                    terbaru untuk mendapatkan kode secara otomatis ke DM.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-semibold">
                    <a
                      href={igProfileHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-slate-900 hover:text-[#E31E2B] transition-colors"
                    >
                      <Instagram size={14} />
                      <span>@{instagramHandle}</span>
                    </a>
                    <a
                      href={waConsultHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 transition-colors"
                    >
                      <MessageCircle size={14} />
                      <span>Tanya via WhatsApp</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          /* STAGE 2 & 3: UNLOCKED QUICK AUDIT WORKSPACE + RESULT */
          <div className="space-y-8">
            {/* Compact header when unlocked */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Quick Audit Kemasan &amp; Poster
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Unggah 1 foto desain untuk membedah kekuatan visual, daya jual Silent Selling, dan peta revisi Redline.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="font-mono font-semibold tabular-nums text-slate-800">
                  Kuota tersisa: {remainingAttempts}/{maxAttempts}
                </span>
                {auditResult && remainingAttempts > 0 && (
                  <button
                    type="button"
                    onClick={handleStartAnotherAudit}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <RefreshCw size={13} />
                    <span>Audit Desain Lain</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quota Exhausted Banner (still lets user view latest report below!) */}
            {isQuotaExhausted && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900">
                    Kuota uji coba gratis ({maxAttempts}x audit) pada perangkat ini telah selesai digunakan
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                    {auditResult
                      ? 'Anda tetap dapat membaca hasil analisa terakhir dan mengunduh laporan PDF di bawah. Ingin audit lanjutan berbasis Brand Brain lengkap atau bantuan revisi desain?'
                      : 'Ingin lanjut mengaudit kemasan dan poster lainnya dengan Brand Brain lengkap? Hubungi tim kami via WhatsApp atau DM Instagram.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <a
                    href={waConsultHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E31E2B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#C81925] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle size={14} />
                    <span>Konsultasi via WhatsApp</span>
                  </a>
                  <a
                    href={igDmHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <Instagram size={14} />
                    <span>DM Instagram</span>
                  </a>
                </div>
              </div>
            )}

            {/* Quick Audit Upload Form — shown when user still has attempts and hasn't just generated a report (or wants to run next) */}
            {!auditResult && !isQuotaExhausted && (
              <form
                onSubmit={handleRunQuickAudit}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
              >
                {/* Left Column: Upload Dropzone */}
                <div className="lg:col-span-6 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-sm font-bold text-slate-900">
                      1. Unggah Foto Kemasan / Poster
                    </span>
                    <span className="text-xs text-slate-500">PNG, JPG, WEBP</span>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) void handleFileSelected(file);
                      e.target.value = '';
                    }}
                  />

                  {!uploadedAsset ? (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={e => e.preventDefault()}
                      onDrop={e => {
                        e.preventDefault();
                        const file = e.dataTransfer.files?.[0];
                        if (file) void handleFileSelected(file);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      className="cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 hover:border-slate-400 transition-colors p-8 sm:p-10 flex flex-col items-center justify-center text-center min-h-[280px]"
                    >
                      <div className="h-11 w-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 mb-3">
                        <Upload size={20} />
                      </div>
                      <p className="text-sm font-semibold text-slate-900">
                        Ketuk untuk pilih gambar atau tarik ke sini
                      </p>
                      <p className="mt-1 text-xs text-slate-500 max-w-xs">
                        Gunakan gambar tajam agar teks label, harga, dan ikon legalitas terbaca jelas.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="relative rounded-xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center max-h-[380px]">
                        <img
                          src={uploadedAsset.dataUrl}
                          alt="Pratinjau materi audit"
                          referrerPolicy="no-referrer"
                          className="max-h-[380px] w-auto object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => setUploadedAsset(null)}
                          aria-label="Hapus gambar"
                          className="absolute top-2.5 right-2.5 h-8 w-8 rounded-lg bg-slate-900/85 text-white hover:bg-slate-900 flex items-center justify-center transition-colors"
                        >
                          <X size={15} />
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span className="truncate font-medium">{uploadedAsset.fileName}</span>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="font-semibold text-[#E31E2B] hover:underline whitespace-nowrap ml-3"
                        >
                          Ganti Gambar
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column: Brief Context & Channel */}
                <div className="lg:col-span-6 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
                  <div>
                    <span className="block text-sm font-bold text-slate-900 mb-2.5">
                      2. Pilih Jenis Materi
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100">
                      {QUICK_CHANNELS.map(item => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setChannel(item.id)}
                          className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                            channel === item.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      {QUICK_CHANNELS.find(c => c.id === channel)?.hint}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="qa-product-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Nama Produk / Merek <span className="text-[#E31E2B]">*</span>
                    </label>
                    <input
                      id="qa-product-name"
                      type="text"
                      maxLength={120}
                      value={productName}
                      onChange={e => setProductName(e.target.value)}
                      placeholder="Contoh: Sari Rimba Honey / Kopi Susu Nusantara"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#E31E2B] focus:outline-none focus:ring-2 focus:ring-[#E31E2B]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="qa-target"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Target Pembeli Utama <span className="font-normal text-slate-400">(opsional)</span>
                    </label>
                    <input
                      id="qa-target"
                      type="text"
                      maxLength={240}
                      value={targetAudience}
                      onChange={e => setTargetAudience(e.target.value)}
                      placeholder="Contoh: Ibu rumah tangga & pekerja 25–45 thn peduli gaya hidup sehat"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#E31E2B] focus:outline-none focus:ring-2 focus:ring-[#E31E2B]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="qa-benefit"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Keunggulan / Info Penting Produk <span className="font-normal text-slate-400">(opsional)</span>
                    </label>
                    <textarea
                      id="qa-benefit"
                      rows={3}
                      maxLength={400}
                      value={keyBenefit}
                      onChange={e => setKeyBenefit(e.target.value)}
                      placeholder="Contoh: 100% sari apel murni tanpa tambahan air, fermentasi alami, halal & P-IRT resmi, harga Rp45rb/500ml."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#E31E2B] focus:outline-none focus:ring-2 focus:ring-[#E31E2B]/15 resize-none"
                    />
                  </div>

                  {analyzeError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 flex items-start gap-2"
                    >
                      <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
                      <span>{analyzeError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isAnalyzing}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#E31E2B] px-5 py-3.5 text-sm font-semibold text-white hover:bg-[#C81925] disabled:opacity-60 transition-colors"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Sedang Membedah Desain (±15–25 detik)...</span>
                      </>
                    ) : (
                      <>
                        <ScanSearch size={16} />
                        <span>Jalankan Quick Audit</span>
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-slate-500 text-center">
                    Setiap klik audit menggunakan 1 kuota percobaan. Gambar Anda hanya diproses untuk analisa dan tidak dipublikasikan.
                  </p>
                </div>
              </form>
            )}

            {/* STAGE 3: AUDIT REPORT RESULT */}
            {auditResult && (
              <div ref={resultSectionRef} className="space-y-6">
                {/* Summary & Dual Score Header */}
                <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span>{QUICK_CHANNELS.find(c => c.id === auditResult.channel)?.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className={getScoreTone(auditResult.overallScore).textColor + ' font-semibold'}>
                          {getScoreTone(auditResult.overallScore).label}
                        </span>
                      </div>
                      <h2 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900">
                        {auditResult.assetTitle}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadPdf}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        <Download size={14} />
                        <span>Unduh Laporan PDF</span>
                      </button>
                    </div>
                  </div>

                  {/* Dual Scores */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-center gap-4">
                      <ScoreRing score={auditResult.visualConsistencyScore ?? auditResult.overallScore} />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-500">Skor 1 · Estetika &amp; Identitas Visual</p>
                        <p
                          className={`mt-0.5 text-sm font-bold ${
                            getScoreTone(auditResult.visualConsistencyScore ?? auditResult.overallScore).textColor
                          }`}
                        >
                          {getScoreTone(auditResult.visualConsistencyScore ?? auditResult.overallScore).label}
                        </p>
                        <p className="mt-1 text-xs text-slate-600 leading-snug">
                          Harmoni warna, tipografi, fotografi, kejelasan merek &amp; kesesuaian audiens.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-center gap-4">
                      <ScoreRing score={auditResult.silentSellingScore ?? auditResult.overallScore} />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-500">Skor 2 · Value Proposition &amp; Silent Selling</p>
                        <p
                          className={`mt-0.5 text-sm font-bold ${
                            getScoreTone(auditResult.silentSellingScore ?? auditResult.overallScore).textColor
                          }`}
                        >
                          {getScoreTone(auditResult.silentSellingScore ?? auditResult.overallScore).label}
                        </p>
                        <p className="mt-1 text-xs text-slate-600 leading-snug">
                          Hook 3 detik, fokus segmen, nilai rasional/harga, trust signals &amp; CTA mobile.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Executive Summary */}
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {auditResult.executiveSummary}
                  </p>

                  {/* Segment Clash Warning if detected */}
                  {auditResult.segmentClashDetected && auditResult.segmentClashRecommendation && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 flex items-start gap-3">
                      <AlertTriangle size={18} className="text-amber-700 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold text-amber-900">
                          Terdeteksi Tabrakan Segmen SKU pada Desain
                        </p>
                        <p className="mt-1 text-xs text-amber-900/90 leading-relaxed">
                          {auditResult.segmentClashRecommendation}
                        </p>
                      </div>
                    </div>
                  )}
                </section>

                {/* Interactive Redline Visual Overlay */}
                {auditResult.assetPreviewUrl && (
                  <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          Peta Anotasi Visual Redline
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {fixCount} area perlu diperbaiki · {keepCount} kekuatan untuk dipertahankan · Ketuk nomor pin untuk melihat detail.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowOverlay(v => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        {showOverlay ? <EyeOff size={14} /> : <Eye size={14} />}
                        <span>{showOverlay ? 'Sembunyikan Kotak' : 'Tampilkan Kotak'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      <div className="lg:col-span-7 flex justify-center bg-slate-100 rounded-xl border border-slate-200 p-2 sm:p-3">
                        <div className="relative inline-block max-w-full">
                          <img
                            src={auditResult.assetPreviewUrl}
                            alt={auditResult.assetTitle}
                            referrerPolicy="no-referrer"
                            className="block max-h-[540px] w-auto max-w-full rounded-lg"
                          />
                          {showOverlay &&
                            annotations.map(ann => {
                              const [ymin, xmin, ymax, xmax] = ann.box;
                              const isFix = ann.kind === 'fix';
                              const isActive = activePinId === ann.id;
                              return (
                                <button
                                  key={ann.id}
                                  type="button"
                                  onClick={() => setActivePinId(ann.id)}
                                  aria-label={`Pin ${ann.pinNumber}: ${ann.areaLabel}`}
                                  style={{
                                    top: `${ymin / 10}%`,
                                    left: `${xmin / 10}%`,
                                    height: `${Math.max(4, (ymax - ymin) / 10)}%`,
                                    width: `${Math.max(4, (xmax - xmin) / 10)}%`,
                                  }}
                                  className={`absolute rounded-md transition-opacity text-left ${
                                    isFix
                                      ? isActive
                                        ? 'border-2 border-red-600 bg-red-600/20 ring-2 ring-white/80'
                                        : 'border-2 border-red-500/90 bg-red-500/10 hover:bg-red-500/20'
                                      : isActive
                                        ? 'border-2 border-emerald-600 bg-emerald-600/20 ring-2 ring-white/80'
                                        : 'border-2 border-emerald-500/90 bg-emerald-500/10 hover:bg-emerald-500/20'
                                  }`}
                                >
                                  <span
                                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded-sm px-1 font-mono text-[10px] font-bold text-white shadow-xs ${
                                      isFix ? 'bg-red-600' : 'bg-emerald-600'
                                    }`}
                                  >
                                    {ann.pinNumber}
                                  </span>
                                </button>
                              );
                            })}
                        </div>
                      </div>

                      <div className="lg:col-span-5 space-y-2.5">
                        {annotations.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            Tidak ada koordinat anotasi tambahan untuk gambar ini.
                          </p>
                        ) : (
                          annotations.map(ann => {
                            const isFix = ann.kind === 'fix';
                            const isActive = activePinId === ann.id;
                            return (
                              <button
                                key={ann.id}
                                type="button"
                                onClick={() => setActivePinId(ann.id)}
                                className={`w-full text-left rounded-xl border p-3.5 transition-colors ${
                                  isActive
                                    ? isFix
                                      ? 'border-red-300 bg-red-50/70'
                                      : 'border-emerald-300 bg-emerald-50/70'
                                    : 'border-slate-200 bg-white hover:bg-slate-50'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded font-mono text-[11px] font-bold text-white ${
                                      isFix ? 'bg-red-600' : 'bg-emerald-600'
                                    }`}
                                  >
                                    {ann.pinNumber}
                                  </span>
                                  <span className="text-xs font-bold text-slate-900">
                                    {ann.areaLabel}
                                  </span>
                                  <span className="ml-auto text-[11px] font-semibold text-slate-500">
                                    {isFix ? 'Perbaiki' : 'Pertahankan'}
                                  </span>
                                </div>
                                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                                  {ann.instruction}
                                </p>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </section>
                )}

                {/* 3 Alat Uji Value Proposition */}
                {auditResult.vpTests && (
                  <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7">
                    <h3 className="text-base font-bold text-slate-900">
                      Vonis 3 Alat Uji Value Proposition
                    </h3>
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                      {[
                        { title: '1. Uji "Lalu Kenapa?" (So What?)', data: auditResult.vpTests.soWhat },
                        { title: '2. Uji "Bisa Dibantah?"', data: auditResult.vpTests.provable },
                        { title: '3. Uji "Bisa Ditiru Pesaing?"', data: auditResult.vpTests.competitorCopyable },
                      ].map(item => {
                        const style = getVpVerdictStyle(item.data.verdict);
                        return (
                          <div
                            key={item.title}
                            className={`rounded-xl border p-4 ${style.surface}`}
                          >
                            <p className="text-xs font-semibold text-slate-800">{item.title}</p>
                            <p className={`mt-1 text-xs font-bold tracking-wide ${style.textColor}`}>
                              {item.data.verdict}
                            </p>
                            <p className="mt-2 text-xs text-slate-700 leading-relaxed">
                              {item.data.reason}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Detailed Parameters (Segmented Switch: Silent Selling vs Visual Identity) */}
                <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                    <h3 className="text-base font-bold text-slate-900">
                      Rincian Penilaian Parameter
                    </h3>
                    <div className="inline-flex p-1 rounded-xl bg-slate-100 self-start">
                      <button
                        type="button"
                        onClick={() => setDetailTab('silent')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          detailTab === 'silent'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        5 Parameter Silent Selling
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailTab('visual')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          detailTab === 'visual'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        6 Dimensi Visual
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {(detailTab === 'silent'
                      ? auditResult.silentSellingDimensions || []
                      : auditResult.dimensions || []
                    ).map(dim => {
                      const tone = getScoreTone(dim.score);
                      return (
                        <div key={dim.key} className="py-3.5 first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-semibold text-slate-900">{dim.label}</span>
                            <span className={`font-mono text-xs font-bold tabular-nums ${tone.textColor}`}>
                              {dim.score}/100
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${tone.barColor}`}
                              style={{ width: `${Math.max(4, Math.min(100, dim.score))}%` }}
                            />
                          </div>
                          <p className="mt-2 text-xs text-slate-600 leading-relaxed">{dim.note}</p>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Before -> After Copy Revision Kit */}
                {auditResult.copyRevisionKit && (
                  <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7">
                    <h3 className="text-base font-bold text-slate-900">
                      Paket Revisi Teks Desain (Before → After)
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Teks pengganti siap tempel ke kanvas kemasan/poster tanpa perlu pemotretan ulang.
                    </p>

                    <div className="mt-4 space-y-3">
                      {REVISION_SLOTS.map(slot => {
                        const pair = auditResult.copyRevisionKit?.[slot.key];
                        if (!pair) return null;
                        const isCopied = copiedKey === slot.key;
                        return (
                          <div
                            key={slot.key}
                            className="rounded-xl border border-slate-200 p-4 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">{slot.label}</span>
                              <button
                                type="button"
                                onClick={() => void handleCopyText(slot.key, pair.after)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
                              >
                                {isCopied ? (
                                  <>
                                    <Check size={13} className="text-emerald-600" />
                                    <span className="text-emerald-700">Tersalin</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy size={13} />
                                    <span>Salin After</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                              <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3">
                                <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                  Saat Ini
                                </span>
                                <p className="mt-1 text-slate-700 leading-relaxed">{pair.before}</p>
                              </div>
                              <div className="rounded-lg bg-emerald-50/60 border border-emerald-200/80 p-3">
                                <span className="block text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                                  Saran Revisi (Siap Pakai)
                                </span>
                                <p className="mt-1 font-medium text-slate-900 leading-relaxed">
                                  {pair.after}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Action Checklist + Detected Colors */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 p-5 sm:p-7">
                    <h3 className="text-base font-bold text-slate-900">
                      Checklist Perbaikan Prioritas
                    </h3>
                    <ul className="mt-4 divide-y divide-slate-100">
                      {(auditResult.actionItems || []).map((act, idx) => (
                        <li key={act.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                          <span className="font-mono text-xs font-bold text-slate-400 mt-0.5 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-x-2">
                              <span className="text-sm font-semibold text-slate-900">{act.title}</span>
                              <span className="text-[11px] font-semibold text-slate-500">
                                · Prioritas {act.priority === 'high' ? 'Tinggi' : act.priority === 'low' ? 'Rendah' : 'Menengah'}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-600 leading-relaxed">{act.detail}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 flex flex-col justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">Palet Warna Terdeteksi</h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Kode warna dominan yang terbaca dari materi Anda.
                      </p>
                      <div className="mt-4 grid grid-cols-2 gap-2.5">
                        {(auditResult.detectedColors || []).map(hex => (
                          <div
                            key={hex}
                            className="flex items-center gap-2.5 rounded-lg border border-slate-200 p-2"
                          >
                            <span
                              className="h-6 w-6 rounded-md border border-slate-200 flex-shrink-0"
                              style={{ backgroundColor: hex }}
                            />
                            <span className="font-mono text-xs font-semibold text-slate-700">
                              {hex}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={handleDownloadPdf}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-colors"
                      >
                        <Download size={14} />
                        <span>Simpan Laporan ke PDF</span>
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            )}
          </div>
        )}

        {/* Parameter Overview Section (below the fold — gives context & credibility) */}
        <section
          id="parameter-audit"
          className="mt-14 pt-10 border-t border-slate-200"
        >
          <div className="max-w-2xl">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Kenapa Desain Estetik Saja Belum Tentu Laku?
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Sistem audit ini memisahkan penilaian estetika dari efektivitas jualan tanpa pramuniaga
              (<em className="not-italic font-medium text-slate-800">Silent Selling</em>) supaya Anda tahu persis bagian mana yang harus diperbaiki terlebih dahulu.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-xl bg-white border border-slate-200 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Package size={16} className="text-[#E31E2B]" />
                <span>01. Daya Tarik 3 Detik</span>
              </div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Mengukur apakah headline depan langsung menjawab alasan pembeli memilih produk Anda,
                bukan sekadar mengulang nama merek dan slogan umum.
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Layers size={16} className="text-[#E31E2B]" />
                <span>02. Fokus Segmen &amp; Harga</span>
              </div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Mendeteksi tabrakan segmen dalam satu frame (misal kemasan ritel dicampur grosir)
                serta mengecek kejelasan harga dan perbandingan varian paling hemat.
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck size={16} className="text-[#E31E2B]" />
                <span>03. Trust Signals &amp; Mobile</span>
              </div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Memeriksa bukti legalitas konkret (BPOM, P-IRT, Halal), kepatuhan klaim, serta
                keterbacaan teks penting pada layar ponsel dan jarak pandang rak.
              </p>
            </div>
          </div>
        </section>

        {/* Conversion CTA Block — WhatsApp & Instagram */}
        <section
          id="konsultasi"
          className="mt-12 rounded-2xl bg-slate-900 text-white p-6 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
        >
          <div className="max-w-xl">
            <p className="text-xs font-medium text-slate-400">
              Audit Mendalam Berbasis Brand Brain &amp; Redesign Kemasan
            </p>
            <h2
              className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Ingin Hasil Audit Ini Langsung Diterapkan ke Desain Kemasan &amp; Brand Anda?
            </h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Tim {APP_BRAND.appName} membantu menyusun Brand Brain lengkap, merombak tata letak kemasan
              agar lebih kuat di rak dan marketplace, hingga menyiapkan file siap cetak.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <a
              href={waConsultHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E31E2B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#C81925] transition-colors whitespace-nowrap"
            >
              <MessageCircle size={16} />
              <span>Konsultasi via WhatsApp</span>
            </a>
            <a
              href={igProfileHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <Instagram size={16} />
              <span>DM @{instagramHandle}</span>
            </a>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            © {new Date().getFullYear()} <strong className="font-semibold text-slate-800">{APP_BRAND.appName}</strong> · {APP_BRAND.productSubtitle}
          </span>
          <div className="flex items-center gap-5">
            <a
              href={igProfileHref}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              Instagram
            </a>
            <a
              href={waConsultHref}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              WhatsApp
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
