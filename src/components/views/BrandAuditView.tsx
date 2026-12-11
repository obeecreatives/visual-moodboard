import React, { useMemo, useRef, useState } from 'react';
import {
  ActiveTab,
  BrandAuditChannel,
  BrandAuditRecord,
  BrandBrainProfile,
  BriefProject,
  CopyRevisionKit,
  VisualAuditAnnotation,
  VpTestVerdict,
} from '../../types';
import {
  AUDIT_CHANNELS,
  AUDIT_CHANNEL_MAP,
  compressImageFile,
  createCompactThumbnail,
  createDefaultBrandBrain,
} from '../../utils/brandBrainDefaults';
import { createDefaultPackagingProject } from '../../utils/packagingDefaults';
import { analyzeBrandAssetViaAi } from '../../services/brandAiService';
import { exportBrandAuditPdf } from '../../utils/brandAuditPdf';
import { AuditRevisionStudioPanel } from './AuditRevisionStudioPanel';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Package,
  ScanSearch,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface BrandAuditViewProps {
  brief: BriefProject;
  onUpdateBrief: (updated: Partial<BriefProject>) => void;
  theme: 'dark' | 'light';
  onSwitchTab: (tab: ActiveTab) => void;
  onNotify: (message: string) => void;
}

function getScoreTone(score: number) {
  if (score >= 80) {
    return {
      label: 'Kuat / Selaras',
      textColor: 'text-emerald-500',
      barColor: 'bg-emerald-500',
      strokeColor: '#10b981',
    };
  }
  if (score >= 60) {
    return {
      label: 'Perlu Penyesuaian',
      textColor: 'text-amber-500',
      barColor: 'bg-amber-500',
      strokeColor: '#f59e0b',
    };
  }
  return {
    label: 'Lemah / Menyimpang',
    textColor: 'text-red-500',
    barColor: 'bg-red-500',
    strokeColor: '#ef4444',
  };
}

function getVerdictMeta(verdict: BrandAuditRecord['verdict']) {
  if (verdict === 'on-brand') {
    return { label: 'Selaras (On-Brand)', textColor: 'text-emerald-500' };
  }
  if (verdict === 'needs-adjustment') {
    return { label: 'Perlu Penyesuaian', textColor: 'text-amber-500' };
  }
  return { label: 'Menyimpang (Off-Brand)', textColor: 'text-red-500' };
}

function getVpTestStyle(verdict: VpTestVerdict) {
  if (verdict === 'LOLOS') {
    return { textColor: 'text-emerald-500', borderColor: 'border-emerald-500/30', bgColor: 'bg-emerald-500/10' };
  }
  if (verdict === 'SETENGAH LOLOS') {
    return { textColor: 'text-amber-500', borderColor: 'border-amber-500/30', bgColor: 'bg-amber-500/10' };
  }
  return { textColor: 'text-red-500', borderColor: 'border-red-500/30', bgColor: 'bg-red-500/10' };
}

function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

const REVISION_SLOTS: { key: keyof CopyRevisionKit; label: string }[] = [
  { key: 'frontHeadline', label: 'Headline Depan (Hook 3 Detik)' },
  { key: 'proofSubheadline', label: 'Sub-headline Bukti Teknis' },
  { key: 'priceVariantLabel', label: 'Label Harga / Varian & Anchoring' },
  { key: 'trustSignals', label: 'Trust Signals & Legalitas' },
  { key: 'footerCta', label: 'Footer CTA & Jalur Beli Mobile' },
];

export const BrandAuditView: React.FC<BrandAuditViewProps> = ({
  brief,
  onUpdateBrief,
  theme,
  onSwitchTab,
  onNotify,
}) => {
  const isDark = theme === 'dark';
  const brandBrain = useMemo<BrandBrainProfile>(
    () => brief.brandBrain || createDefaultBrandBrain(brief),
    [brief]
  );
  const audits = useMemo<BrandAuditRecord[]>(
    () => (Array.isArray(brief.brandAudits) ? brief.brandAudits : []),
    [brief.brandAudits]
  );

  // New audit input states
  const [channel, setChannel] = useState<BrandAuditChannel>('packaging');
  const [assetTitle, setAssetTitle] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState(brandBrain.websiteUrl || '');
  const [copyText, setCopyText] = useState('');
  const [uploadedAsset, setUploadedAsset] = useState<{
    dataUrl: string;
    base64: string;
    mimeType: string;
    fileName: string;
  } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  // Result & History UI states
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(() => audits[0]?.id || null);
  const [rightMode, setRightMode] = useState<'detail' | 'scorecard'>('detail');
  const [historyFilterChannel, setHistoryFilterChannel] = useState<BrandAuditChannel | 'all'>('all');
  const [historyQuery, setHistoryQuery] = useState('');
  const [showMoodPicker, setShowMoodPicker] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedAudit = useMemo(() => {
    if (selectedAuditId) {
      const found = audits.find(a => a.id === selectedAuditId);
      if (found) return found;
    }
    return audits[0] || null;
  }, [audits, selectedAuditId]);

  const filteredAudits = useMemo(() => {
    return audits.filter(item => {
      if (historyFilterChannel !== 'all' && item.channel !== historyFilterChannel) return false;
      if (historyQuery.trim()) {
        const q = historyQuery.toLowerCase();
        const matchTitle = item.assetTitle.toLowerCase().includes(q);
        const matchChannel = (AUDIT_CHANNEL_MAP[item.channel]?.label || '').toLowerCase().includes(q);
        return matchTitle || matchChannel;
      }
      return true;
    });
  }, [audits, historyFilterChannel, historyQuery]);

  // Cross-channel metrics with Dual Scoring averages
  const channelStats = useMemo(() => {
    return AUDIT_CHANNELS.map(ch => {
      const list = audits.filter(a => a.channel === ch.id);
      const avgVisual =
        list.length > 0
          ? Math.round(
              list.reduce((sum, a) => sum + (a.visualConsistencyScore ?? a.overallScore), 0) / list.length
            )
          : null;
      const avgSilent =
        list.length > 0
          ? Math.round(
              list.reduce((sum, a) => sum + (a.silentSellingScore ?? a.overallScore), 0) / list.length
            )
          : null;
      const avgCombined =
        list.length > 0
          ? Math.round(list.reduce((sum, a) => sum + a.overallScore, 0) / list.length)
          : null;
      return {
        ...ch,
        count: list.length,
        avgVisual,
        avgSilent,
        avgScore: avgCombined,
        latest: list[0] || null,
      };
    });
  }, [audits]);

  const overallCrossChannelScore = useMemo(() => {
    if (audits.length === 0) return null;
    return Math.round(audits.reduce((sum, a) => sum + a.overallScore, 0) / audits.length);
  }, [audits]);

  const handleAssetFileChange = async (file: File) => {
    setAnalyzeError(null);
    if (!file.type.startsWith('image/')) {
      setAnalyzeError('Unggah gambar dalam format PNG, JPG, atau WEBP.');
      return;
    }
    try {
      const compressed = await compressImageFile(file, 1280, 0.84);
      setUploadedAsset({
        ...compressed,
        fileName: file.name,
      });
      if (!assetTitle.trim()) {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
        setAssetTitle(cleanName);
      }
    } catch (err: unknown) {
      setAnalyzeError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleAssetFileChange(file);
    }
  };

  const loadDataUrlAsAsset = async (dataUrl: string, title: string) => {
    setAnalyzeError(null);
    if (dataUrl.startsWith('data:image/')) {
      const mimeMatch = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const base64 = dataUrl.split(',')[1] || '';
      setUploadedAsset({ dataUrl, base64, mimeType, fileName: title });
      setAssetTitle(title);
      return;
    }
    try {
      const resp = await fetch(dataUrl);
      const blob = await resp.blob();
      const file = new File([blob], `${title}.jpg`, { type: blob.type || 'image/jpeg' });
      await handleAssetFileChange(file);
      setAssetTitle(title);
    } catch {
      setAnalyzeError('Tidak dapat mengambil gambar referensi ini. Silakan unggah manual dari perangkat.');
    }
  };

  const handleRunAudit = async () => {
    setAnalyzeError(null);
    const activeUrl = websiteUrl.trim();
    const activeCopy = copyText.trim();

    if (!uploadedAsset && !activeUrl && !activeCopy) {
      setAnalyzeError('Unggah gambar/screenshot aset, masukkan URL website, atau tulis teks/caption untuk dianalisa.');
      return;
    }

    const titleToUse =
      assetTitle.trim() ||
      `${AUDIT_CHANNEL_MAP[channel].shortLabel} — ${new Date().toLocaleDateString('id-ID')}`;

    setIsAnalyzing(true);
    try {
      let brandLogoBase64: string | undefined;
      let brandLogoMimeType: string | undefined;
      const logoRef = brandBrain.logoReferenceUrl || brief.mockupConfig.logo;
      if (logoRef && logoRef.startsWith('data:image/')) {
        const match = logoRef.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
        if (match) {
          brandLogoMimeType = match[1];
          brandLogoBase64 = logoRef.split(',')[1];
        }
      }

      const response = await analyzeBrandAssetViaAi({
        brief,
        brandBrain,
        channel,
        assetTitle: titleToUse,
        imageBase64: uploadedAsset?.base64,
        imageMimeType: uploadedAsset?.mimeType,
        brandLogoBase64,
        brandLogoMimeType,
        websiteUrl: activeUrl || undefined,
        copyText: activeCopy || undefined,
      });

      if (!response.audit) {
        throw new Error('Respon analisa audit tidak lengkap.');
      }

      const compactThumb = uploadedAsset
        ? await createCompactThumbnail(uploadedAsset.dataUrl, 960)
        : null;

      const newRecord: BrandAuditRecord = {
        id: `audit_${Date.now()}`,
        channel,
        assetTitle: titleToUse,
        assetPreviewUrl: compactThumb,
        websiteUrl: response.audit.validatedUrl || (activeUrl || undefined),
        copyText: activeCopy || undefined,
        overallScore: response.audit.overallScore,
        visualConsistencyScore: response.audit.visualConsistencyScore ?? response.audit.overallScore,
        silentSellingScore: response.audit.silentSellingScore ?? response.audit.overallScore,
        verdict: response.audit.verdict,
        executiveSummary: response.audit.executiveSummary,
        dimensions: response.audit.dimensions,
        silentSellingDimensions: response.audit.silentSellingDimensions,
        segmentClashDetected: response.audit.segmentClashDetected,
        segmentClashRecommendation: response.audit.segmentClashRecommendation,
        vpTests: response.audit.vpTests,
        copyRevisionKit: response.audit.copyRevisionKit,
        visualAnnotations: response.audit.visualAnnotations || [],
        detectedColors: response.audit.detectedColors,
        strengths: response.audit.strengths,
        deviations: response.audit.deviations,
        avoidWordsDetected: response.audit.avoidWordsDetected,
        actionItems: response.audit.actionItems,
        analyzedAt: new Date().toISOString(),
      };

      const nextAudits = [newRecord, ...audits].slice(0, 30);
      onUpdateBrief({ brandAudits: nextAudits });
      setSelectedAuditId(newRecord.id);
      setRightMode('detail');
      setUploadedAsset(null);
      setAssetTitle('');
      setCopyText('');
      onNotify(
        `Analisa selesai — Visual ${newRecord.visualConsistencyScore}/100 · Silent Selling ${newRecord.silentSellingScore}/100`
      );
    } catch (err: unknown) {
      setAnalyzeError(err instanceof Error ? err.message : 'Gagal menjalankan analisa visual.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUpdateAnnotations = (auditId: string, annotations: VisualAuditAnnotation[]) => {
    const next = audits.map(record =>
      record.id === auditId ? { ...record, visualAnnotations: annotations } : record
    );
    onUpdateBrief({ brandAudits: next });
  };

  const handleToggleActionDone = (auditId: string, actionId: string) => {
    const next = audits.map(record => {
      if (record.id !== auditId) return record;
      return {
        ...record,
        actionItems: record.actionItems.map(item =>
          item.id === actionId ? { ...item, done: !item.done } : item
        ),
      };
    });
    onUpdateBrief({ brandAudits: next });
  };

  const handleDeleteAudit = (auditId: string) => {
    const next = audits.filter(a => a.id !== auditId);
    onUpdateBrief({ brandAudits: next });
    if (selectedAuditId === auditId) {
      setSelectedAuditId(next[0]?.id || null);
    }
    onNotify('Riwayat audit dihapus.');
  };

  const buildRevisionBlockText = (record: BrandAuditRecord): string => {
    const kit = record.copyRevisionKit;
    const chLabel = AUDIT_CHANNEL_MAP[record.channel]?.label || record.channel;
    const visScore = record.visualConsistencyScore ?? record.overallScore;
    const ssScore = record.silentSellingScore ?? record.overallScore;
    const lines = [
      `REVISI VP & SILENT SELLING — ${brief.brandName}`,
      `Materi: ${record.assetTitle} (${chLabel})`,
      `Skor Identitas Visual: ${visScore}/100 | Skor Silent Selling: ${ssScore}/100`,
    ];

    if (record.vpTests) {
      lines.push(
        '',
        'Vonis 3 Alat Uji VP:',
        `- Uji "Lalu Kenapa?": ${record.vpTests.soWhat.verdict} (${record.vpTests.soWhat.reason})`,
        `- Uji "Bisa Dibantah?": ${record.vpTests.provable.verdict} (${record.vpTests.provable.reason})`,
        `- Uji "Bisa Ditiru Pesaing?": ${record.vpTests.competitorCopyable.verdict} (${record.vpTests.competitorCopyable.reason})`
      );
    }

    if (record.segmentClashDetected && record.segmentClashRecommendation) {
      lines.push('', `Peringatan Tabrakan Segmen SKU: ${record.segmentClashRecommendation}`);
    }

    if (kit) {
      lines.push('', 'Paket Revisi Copy Desain (Before -> After Tanpa Foto Ulang):');
      for (const slot of REVISION_SLOTS) {
        const pair = kit[slot.key];
        if (pair) {
          lines.push(`• ${slot.label}`);
          lines.push(`  Before: ${pair.before}`);
          lines.push(`  After : ${pair.after}`);
        }
      }
    }

    return lines.join('\n');
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => onNotify(`${label} disalin ke clipboard.`))
      .catch(() => onNotify('Tidak dapat mengakses clipboard.'));
  };

  const handleCopySummary = (record: BrandAuditRecord) => {
    const fullText = [
      buildRevisionBlockText(record),
      '',
      `Ringkasan: ${record.executiveSummary}`,
      '',
      'Checklist Perbaikan:',
      ...record.actionItems.map(a => `- [${a.priority.toUpperCase()}] ${a.title}: ${a.detail}`),
    ].join('\n');
    handleCopyText(fullText, 'Ringkasan audit lengkap');
  };

  const handleApplyRevisionToPackaging = (record: BrandAuditRecord) => {
    if (!record.copyRevisionKit) return;
    const basePkg = brief.packagingProject || createDefaultPackagingProject(brief);
    const kit = record.copyRevisionKit;
    onUpdateBrief({
      mockupConfig: {
        ...brief.mockupConfig,
        prodTag: kit.frontHeadline.after || brief.mockupConfig.prodTag,
      },
      packagingProject: {
        ...basePkg,
        brandCopy: {
          ...basePkg.brandCopy,
          tagline: kit.frontHeadline.after || basePkg.brandCopy.tagline,
          flavorNotes: kit.proofSubheadline.after || basePkg.brandCopy.flavorNotes,
          certifications: kit.trustSignals.after || basePkg.brandCopy.certifications,
        },
      },
    });
    onNotify('Copy revisi panel depan & trust signals diterapkan ke Studio Kemasan.');
  };

  const handleSendRevisionToClientReview = (record: BrandAuditRecord) => {
    const revisionText = buildRevisionBlockText(record);
    onUpdateBrief({
      auditRevisionNote: revisionText,
      status: brief.status === 'approved' ? brief.status : 'revision',
    });
    onNotify('Paket revisi VP & Silent Selling dikirim ke Portal Review Klien.');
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

  const activeChannelMeta = AUDIT_CHANNEL_MAP[channel];
  const projectLogo = brandBrain.logoReferenceUrl || brief.mockupConfig.logo;

  const renderScoreGauge = (score: number, title: string, subtitle: string) => {
    const tone = getScoreTone(score);
    const circumference = 2 * Math.PI * 30;
    const dashOffset = circumference - (score / 100) * circumference;

    return (
      <div className={`flex items-center gap-3.5 rounded-xl border p-3.5 ${subtleSurface}`}>
        <div className="relative flex h-18 w-18 items-center justify-center shrink-0">
          <svg className="h-18 w-18 -rotate-90" viewBox="0 0 72 72" aria-label={`${title} ${score} dari 100`}>
            <circle
              cx="36"
              cy="36"
              r="30"
              fill="none"
              stroke={isDark ? '#1e293b' : '#e2e8f0'}
              strokeWidth="6"
            />
            <circle
              cx="36"
              cy="36"
              r="30"
              fill="none"
              stroke={tone.strokeColor}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-lg font-bold tabular-nums leading-none">{score}</span>
            <span className={`text-[9px] font-mono ${mutedText}`}>/100</span>
          </div>
        </div>
        <div className="min-w-0 space-y-0.5">
          <div className="text-xs font-semibold leading-snug">{title}</div>
          <div className={`text-[11px] font-semibold ${tone.textColor}`}>{tone.label}</div>
          <p className={`text-[11px] leading-snug ${mutedText}`}>{subtitle}</p>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      {/* Header */}
      <div className={`rounded-xl border p-5 ${surfaceClass}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className={`flex flex-wrap items-center gap-2 text-xs ${mutedText}`}>
              <span>{brief.brandName}</span>
              <span aria-hidden="true">·</span>
              <span>{brief.clientName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{audits.length} aset diaudit</span>
              {overallCrossChannelScore !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-semibold text-red-500">
                    Skor gabungan {overallCrossChannelScore}/100
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              Brand Audit — Dual Scoring: Estetika Visual + Silent Selling
            </h1>
            <p className={`text-xs sm:text-sm max-w-3xl ${mutedText}`}>
              Uji desain logo, kemasan depan/belakang, Set Kemasan/poster lineup, hasil Photo Studio, feed IG, maupun website dengan 2 skor terpisah: Konsistensi Identitas Visual dan Kekuatan Value Proposition, lengkap dengan 3 Alat Uji VP &amp; Paket Copy Revisi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSwitchTab('brand-brain')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Brain size={14} />
              Edit Brand Brain &amp; VP
            </button>

            <button
              type="button"
              disabled={audits.length === 0}
              onClick={() =>
                exportBrandAuditPdf(brief, brandBrain, audits, rightMode === 'detail' ? selectedAudit : null)
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40 transition whitespace-nowrap shrink-0"
            >
              <Download size={14} />
              Unduh Laporan PDF
            </button>
          </div>
        </div>

        {/* Cross-Channel Quick Overview Strip */}
        <div className={`mt-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 border-t pt-4 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
          {channelStats.map(st => {
            const isSelected = channel === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setChannel(st.id)}
                className={`rounded-lg border px-3 py-2.5 text-left transition ${
                  isSelected
                    ? 'border-red-500 bg-red-600/10'
                    : isDark
                      ? 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold truncate">{st.shortLabel}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums font-bold ${
                      st.avgScore === null
                        ? mutedText
                        : st.avgScore >= 80
                          ? 'text-emerald-500'
                          : st.avgScore >= 60
                            ? 'text-amber-500'
                            : 'text-red-500'
                    }`}
                  >
                    {st.avgScore !== null ? `${st.avgScore}` : '—'}
                  </span>
                </div>
                <div className={`mt-1 text-[10px] font-mono tabular-nums ${mutedText}`}>
                  {st.count > 0 ? `${st.count} audit` : 'Belum diuji'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: New Audit Input Panel */}
        <div className={`lg:col-span-5 rounded-xl border p-5 space-y-4 ${surfaceClass}`}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Uji Materi Visual &amp; Silent Selling</h2>
              <p className={`text-xs ${mutedText}`}>
                Kanal aktif: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{activeChannelMeta.label}</strong>
              </p>
            </div>
            <span className={`text-[11px] ${mutedText}`}>{activeChannelMeta.shortLabel}</span>
          </div>

          <p className={`text-xs leading-relaxed ${mutedText}`}>{activeChannelMeta.description}</p>

          {/* Asset Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">Nama / Versi Materi</label>
            <input
              type="text"
              value={assetTitle}
              onChange={e => setAssetTitle(e.target.value)}
              placeholder={activeChannelMeta.placeholderTitle}
              className={inputClass}
            />
          </div>

          {/* Website URL */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold">
                {channel === 'website' ? 'URL Halaman Website (Analisa Langsung)' : 'URL Referensi Website (Opsional)'}
              </label>
              {channel === 'website' && (
                <span className={`text-[11px] ${mutedText}`}>Bisa digabung screenshot</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Globe size={15} className={mutedText} />
              <input
                type="url"
                value={websiteUrl}
                onChange={e => setWebsiteUrl(e.target.value)}
                placeholder="https://websiteklien.id/halaman"
                className={inputClass}
              />
            </div>
          </div>

          {/* Visual Asset Upload Zone */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold">
                {channel === 'packaging'
                  ? 'Unggah Desain Kemasan / Mockup 3D / Set Kemasan'
                  : channel === 'photo'
                    ? 'Unggah Hasil Photo Studio / Foto Produk'
                    : channel === 'poster'
                      ? 'Unggah Poster Lineup / Slide Marketplace'
                      : channel === 'instagram-feed'
                        ? 'Screenshot Feed / Postingan Instagram'
                        : 'Unggah Gambar / Visual Aset'}
              </label>
              {uploadedAsset && (
                <button
                  type="button"
                  onClick={() => setUploadedAsset(null)}
                  className="text-[11px] text-red-500 hover:underline"
                >
                  Hapus gambar
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) void handleAssetFileChange(file);
                e.target.value = '';
              }}
              className="hidden"
            />

            {uploadedAsset ? (
              <div className={`relative overflow-hidden rounded-lg border ${subtleSurface}`}>
                <img
                  src={uploadedAsset.dataUrl}
                  alt="Pratinjau materi audit"
                  referrerPolicy="no-referrer"
                  className="max-h-64 w-full object-contain bg-black/20"
                />
                <div className={`flex items-center justify-between px-3 py-2 text-[11px] border-t ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                  <span className="truncate">{uploadedAsset.fileName}</span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-red-500 font-medium hover:underline whitespace-nowrap ml-2"
                  >
                    Ganti
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={e => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-7 text-center transition ${
                  isDark
                    ? 'border-slate-700 bg-slate-950/60 hover:border-red-500/60'
                    : 'border-slate-300 bg-slate-50 hover:border-red-500/60'
                }`}
              >
                <Upload size={20} className="text-red-500 mb-2" />
                <span className="text-xs font-medium">Klik atau seret desain kemasan / poster / foto ke sini</span>
                <span className={`mt-1 text-[11px] ${mutedText}`}>PNG, JPG, atau WEBP · Otomatis dioptimalkan</span>
              </div>
            )}

            {/* Quick pick from existing studio project assets */}
            {(projectLogo || brief.refImages.length > 0) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {projectLogo && (
                  <button
                    type="button"
                    onClick={() => {
                      setChannel('logo');
                      void loadDataUrlAsAsset(projectLogo, `Logo ${brief.brandName}`);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                      isDark
                        ? 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <ImageIcon size={12} />
                    Ambil Logo Proyek
                  </button>
                )}
                {brief.refImages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowMoodPicker(v => !v)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                      isDark
                        ? 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Layers size={12} />
                    Pilih dari Moodboard ({brief.refImages.length})
                  </button>
                )}
              </div>
            )}

            {showMoodPicker && brief.refImages.length > 0 && (
              <div className={`grid grid-cols-4 gap-2 rounded-lg border p-2 ${subtleSurface}`}>
                {brief.refImages.map((imgUrl, idx) => (
                  <button
                    key={`mood-pick-${idx}`}
                    type="button"
                    onClick={() => {
                      void loadDataUrlAsAsset(imgUrl, `Referensi Moodboard #${idx + 1}`);
                      setShowMoodPicker(false);
                    }}
                    className="overflow-hidden rounded-md border border-transparent hover:border-red-500 aspect-square"
                  >
                    <img
                      src={imgUrl}
                      alt={`Referensi ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Optional Copy / Caption Text */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold">
              Teks Desain / Daftar Harga Varian / Caption Pembanding (Opsional)
            </label>
            <textarea
              rows={3}
              value={copyText}
              onChange={e => setCopyText(e.target.value)}
              placeholder="Tempel copy kemasan, harga varian (mis. 250ml Rp25rb, 1L Rp60rb), atau caption agar dicek rasional harga & kata terlarang..."
              className={inputClass}
            />
          </div>

          {/* Active Brand Brain & VP Reference Strip */}
          <div className={`rounded-lg border p-3 space-y-1.5 ${subtleSurface}`}>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold">Acuan Brand Brain &amp; Packaging VP</span>
              <span className={mutedText}>
                {brandBrain.primaryColors.length} warna · {brandBrain.avoidWords.length} kata dilarang
              </span>
            </div>
            {brandBrain.packagingVP?.frontOfPack?.primaryHook && (
              <p className={`text-[11px] truncate ${mutedText}`}>
                Hook Acuan: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{brandBrain.packagingVP.frontOfPack.primaryHook}</strong>
              </p>
            )}
            <div className="flex items-center gap-1.5 pt-0.5">
              {brandBrain.primaryColors.map((hex, idx) => (
                <span
                  key={`ref-col-${idx}`}
                  title={hex}
                  className="h-4 w-6 rounded border border-black/15"
                  style={{ backgroundColor: hex }}
                />
              ))}
              <span className={`ml-auto text-[11px] truncate max-w-[170px] ${mutedText}`}>
                {brandBrain.typographyDisplay}
              </span>
            </div>
          </div>

          {analyzeError && (
            <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs text-red-400">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{analyzeError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={handleRunAudit}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition"
          >
            {isAnalyzing ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Menjalankan Dual Audit (Visual + Silent Selling)...
              </>
            ) : (
              <>
                <ScanSearch size={15} />
                Jalankan Dual Brand Audit
              </>
            )}
          </button>
        </div>

        {/* Right: Results & Cross-Channel Scorecard */}
        <div className="lg:col-span-7 space-y-5">
          {/* View Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className={`inline-flex items-center gap-1 rounded-lg p-1 ${isDark ? 'bg-slate-900 border border-slate-800' : 'bg-slate-200/70'}`}>
              <button
                type="button"
                onClick={() => setRightMode('detail')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                  rightMode === 'detail'
                    ? isDark
                      ? 'bg-slate-800 text-white'
                      : 'bg-white text-slate-900 shadow-xs'
                    : mutedText
                }`}
              >
                Detail Dual Audit
              </button>
              <button
                type="button"
                onClick={() => setRightMode('scorecard')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                  rightMode === 'scorecard'
                    ? isDark
                      ? 'bg-slate-800 text-white'
                      : 'bg-white text-slate-900 shadow-xs'
                    : mutedText
                }`}
              >
                Scorecard Lintas Kanal ({audits.length})
              </button>
            </div>

            {selectedAudit && rightMode === 'detail' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopySummary(selectedAudit)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    isDark
                      ? 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Copy size={13} />
                  Salin Ringkasan
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteAudit(selectedAudit.id)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                    isDark
                      ? 'border-slate-800 text-slate-400 hover:text-red-400'
                      : 'border-slate-200 text-slate-500 hover:text-red-600'
                  }`}
                  title="Hapus audit ini"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            )}
          </div>

          {/* Loading Skeleton */}
          {isAnalyzing && (
            <div className={`rounded-xl border p-6 space-y-4 animate-pulse ${surfaceClass}`}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`h-24 rounded-xl ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                <div className={`h-24 rounded-xl ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                {[1, 2, 3, 4, 5, 6].map(n => (
                  <div key={n} className={`h-14 rounded-lg ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                ))}
              </div>
            </div>
          )}

          {/* Empty State */}
          {!isAnalyzing && audits.length === 0 && (
            <div className={`rounded-xl border p-8 text-center space-y-3 ${surfaceClass}`}>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-600/10 text-red-500">
                <ScanSearch size={22} />
              </div>
              <h3 className="text-base font-semibold">Belum Ada Hasil Dual Brand Audit</h3>
              <p className={`mx-auto max-w-md text-xs leading-relaxed ${mutedText}`}>
                Unggah desain Kemasan, Poster Set Kemasan, Mockup 3D, hasil Photo Studio, atau Feed IG di panel kiri untuk mendapatkan 2 skor terpisah (Identitas Visual + Silent Selling), vonis 3 Alat Uji VP, serta paket revisi copy siap tempel.
              </p>
            </div>
          )}

          {/* Mode 1: Detailed Single Audit */}
          {!isAnalyzing && rightMode === 'detail' && selectedAudit && (() => {
            const visualScore = selectedAudit.visualConsistencyScore ?? selectedAudit.overallScore;
            const silentScore = selectedAudit.silentSellingScore ?? selectedAudit.overallScore;
            const verdict = getVerdictMeta(selectedAudit.verdict);

            return (
              <div className={`rounded-xl border p-5 sm:p-6 space-y-6 ${surfaceClass}`}>
                {/* Asset Meta & Thumbnail */}
                <div className="flex flex-col sm:flex-row gap-4 items-start justify-between">
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className={`flex flex-wrap items-center gap-2 text-xs ${mutedText}`}>
                      <span>{AUDIT_CHANNEL_MAP[selectedAudit.channel]?.label || selectedAudit.channel}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${verdict.textColor}`}>{verdict.label}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(selectedAudit.analyzedAt).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold leading-snug">{selectedAudit.assetTitle}</h3>
                    <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      {selectedAudit.executiveSummary}
                    </p>
                    {isSafeHttpUrl(selectedAudit.websiteUrl) && (
                      <a
                        href={selectedAudit.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-red-500 hover:underline break-all"
                      >
                        <ExternalLink size={12} />
                        {selectedAudit.websiteUrl}
                      </a>
                    )}
                  </div>

                  {selectedAudit.assetPreviewUrl && (
                    <div className="h-24 w-24 overflow-hidden rounded-lg border border-slate-700/40 bg-black/20 shrink-0">
                      <img
                        src={selectedAudit.assetPreviewUrl}
                        alt={selectedAudit.assetTitle}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                </div>

                {/* DUAL SCORING GAUGES */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderScoreGauge(
                    visualScore,
                    'Skor 1 — Identitas Visual',
                    'Palet HEX, tipografi, proporsi logo & mood foto'
                  )}
                  {renderScoreGauge(
                    silentScore,
                    'Skor 2 — VP & Silent Selling',
                    'Hook 3 detik, pemisahan segmen, harga, trust & CTA'
                  )}
                </div>

                {/* Segment Clash Warning Banner */}
                {selectedAudit.segmentClashDetected && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs">
                    <ShieldAlert size={16} className="text-amber-500 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="font-semibold text-amber-500">
                        Terdeteksi Tabrakan Segmen SKU pada Frame / Lineup (Set Kemasan)
                      </div>
                      <p className={`leading-relaxed ${isDark ? 'text-amber-200' : 'text-amber-900'}`}>
                        {selectedAudit.segmentClashRecommendation ||
                          'Pisahkan visual SKU Retail/Harian dari SKU B2B/Grosir ke dalam dua poster berbeda agar pesan tidak membingungkan pembeli.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Avoid Words Warning */}
                {selectedAudit.avoidWordsDetected.length > 0 && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs">
                    <AlertTriangle size={16} className="text-red-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-red-400">
                        Terdeteksi Kata Terlarang (Avoid Words)
                      </div>
                      <p className="mt-0.5 text-red-300">
                        Ditemukan dalam materi: {selectedAudit.avoidWordsDetected.join(', ')}
                      </p>
                    </div>
                  </div>
                )}

                {/* 5 SILENT SELLING DIMENSIONS */}
                {selectedAudit.silentSellingDimensions && selectedAudit.silentSellingDimensions.length > 0 && (
                  <div className={`space-y-3 border-t pt-5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold">
                        Skor 2 — Audit 5 Parameter Value Proposition &amp; Silent Selling
                      </h4>
                      <span className="font-mono text-xs font-bold tabular-nums text-red-500">
                        {silentScore}/100
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {selectedAudit.silentSellingDimensions.map(dim => {
                        const tone = getScoreTone(dim.score);
                        return (
                          <div key={dim.key} className={`rounded-lg border p-3 space-y-1.5 ${subtleSurface}`}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold">{dim.label}</span>
                              <span className={`font-mono text-xs font-bold tabular-nums ${tone.textColor}`}>
                                {dim.score}/100
                              </span>
                            </div>
                            <div className={`h-1.5 w-full overflow-hidden rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                              <div className={`h-full ${tone.barColor}`} style={{ width: `${dim.score}%` }} />
                            </div>
                            <p className={`text-[11px] leading-relaxed ${mutedText}`}>{dim.note}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 6 VISUAL IDENTITY DIMENSIONS */}
                <div className={`space-y-3 border-t pt-5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold">
                      Skor 1 — Audit 6 Dimensi Konsistensi Identitas Visual
                    </h4>
                    <span className="font-mono text-xs font-bold tabular-nums">{visualScore}/100</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedAudit.dimensions.map(dim => {
                      const tone = getScoreTone(dim.score);
                      return (
                        <div key={dim.key} className={`rounded-lg border p-3 space-y-1.5 ${subtleSurface}`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{dim.label}</span>
                            <span className="font-mono text-xs font-bold tabular-nums">{dim.score}/100</span>
                          </div>
                          <div className={`h-1.5 w-full overflow-hidden rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                            <div className={`h-full ${tone.barColor}`} style={{ width: `${dim.score}%` }} />
                          </div>
                          <p className={`text-[11px] leading-relaxed ${mutedText}`}>{dim.note}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* PANEL VONIS 3 ALAT UJI VALUE PROPOSITION */}
                {selectedAudit.vpTests && (
                  <div className={`space-y-3 border-t pt-5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                    <div className="flex items-center gap-2">
                      <ShieldCheck size={15} className="text-red-500" />
                      <h4 className="text-xs font-semibold">
                        Auto-Check: Vonis 3 Alat Uji Value Proposition
                      </h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {[
                        {
                          title: '1. Uji "Lalu Kenapa?" (So What?)',
                          data: selectedAudit.vpTests.soWhat,
                        },
                        {
                          title: '2. Uji "Bisa Dibantah?"',
                          data: selectedAudit.vpTests.provable,
                        },
                        {
                          title: '3. Uji "Bisa Ditiru Pesaing?"',
                          data: selectedAudit.vpTests.competitorCopyable,
                        },
                      ].map((item, idx) => {
                        const st = getVpTestStyle(item.data.verdict);
                        return (
                          <div
                            key={`vp-test-${idx}`}
                            className={`rounded-lg border p-3.5 space-y-2 ${st.borderColor} ${st.bgColor}`}
                          >
                            <div className="text-[11px] font-semibold leading-snug">{item.title}</div>
                            <div className={`font-mono text-xs font-bold tracking-wide ${st.textColor}`}>
                              {item.data.verdict}
                            </div>
                            <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                              {item.data.reason}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* PAKET REVISI TEKS DESAIN (BEFORE -> AFTER TANPA HARUS FOTO ULANG) */}
                {selectedAudit.copyRevisionKit && (
                  <div className={`space-y-3.5 border-t pt-5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-semibold">
                          Paket Revisi Teks Desain (Before → After Tanpa Harus Foto Ulang)
                        </h4>
                        <p className={`text-[11px] ${mutedText}`}>
                          Copy pengganti siap tempel ke kanvas kemasan/poster atau kirim sebagai catatan revisi ke Portal Review Klien.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText(buildRevisionBlockText(selectedAudit), 'Paket copy revisi')}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                          isDark
                            ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Copy size={12} />
                        Salin Semua Copy
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {REVISION_SLOTS.map(slot => {
                        const pair = selectedAudit.copyRevisionKit?.[slot.key];
                        if (!pair) return null;
                        return (
                          <div key={slot.key} className={`rounded-lg border p-3 space-y-2 ${subtleSurface}`}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold">{slot.label}</span>
                              <button
                                type="button"
                                onClick={() => handleCopyText(pair.after, slot.label)}
                                className="inline-flex items-center gap-1 text-[11px] text-red-500 hover:underline whitespace-nowrap"
                              >
                                <Copy size={11} />
                                Salin After
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                              <div className={`rounded-md p-2.5 ${isDark ? 'bg-slate-900/90' : 'bg-white border border-slate-200'}`}>
                                <div className={`text-[10px] font-mono uppercase mb-1 ${mutedText}`}>Before (Saat Ini)</div>
                                <p className={`leading-relaxed ${mutedText}`}>{pair.before}</p>
                              </div>
                              <div className={`rounded-md p-2.5 border ${isDark ? 'border-emerald-500/30 bg-emerald-950/20' : 'border-emerald-200 bg-emerald-50/60'}`}>
                                <div className="text-[10px] font-mono uppercase text-emerald-500 mb-1">After (Siap Pakai)</div>
                                <p className="leading-relaxed font-medium">{pair.after}</p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Direct Bridge Actions */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleApplyRevisionToPackaging(selectedAudit)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                          isDark
                            ? 'border-slate-700 bg-slate-800 text-white hover:bg-slate-700'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <Package size={14} />
                        Terapkan ke Studio Kemasan
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          exportBrandAuditPdf(brief, brandBrain, audits, selectedAudit);
                          onNotify('Laporan PDF Brand Audit diunduh.');
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                          isDark
                            ? 'border-slate-700 bg-slate-800 text-white hover:bg-slate-700'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <Download size={14} />
                        Unduh Laporan PDF
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSendRevisionToClientReview(selectedAudit)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 transition"
                      >
                        <Send size={13} />
                        Kirim ke Portal Review Klien
                      </button>

                      {brief.auditRevisionNote && (
                        <button
                          type="button"
                          onClick={() => onSwitchTab('client-review')}
                          className={`inline-flex items-center gap-1 text-xs font-medium hover:underline ml-auto ${mutedText}`}
                        >
                          <span>Buka Portal Review</span>
                          <ArrowRight size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Visual Redline Markup & Revision Prompt Studio */}
                <AuditRevisionStudioPanel
                  brief={brief}
                  brandBrain={brandBrain}
                  audit={selectedAudit}
                  theme={theme}
                  onUpdateAnnotations={handleUpdateAnnotations}
                  onNotify={onNotify}
                />

                {/* Palette Comparison */}
                {selectedAudit.detectedColors.length > 0 && (
                  <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 border-t pt-5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                    <div className="space-y-2">
                      <div className="text-xs font-semibold">Palet Resmi Brand Brain</div>
                      <div className="flex flex-wrap gap-2">
                        {brandBrain.primaryColors.map((hex, i) => (
                          <div key={`bb-c-${i}`} className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
                            <span className="h-4 w-4 rounded border border-black/20" style={{ backgroundColor: hex }} />
                            <span>{hex}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="text-xs font-semibold">Warna Terdeteksi pada Aset</div>
                      <div className="flex flex-wrap gap-2">
                        {selectedAudit.detectedColors.map((hex, i) => (
                          <div key={`det-c-${i}`} className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
                            <span className="h-4 w-4 rounded border border-black/20" style={{ backgroundColor: hex }} />
                            <span>{hex}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Strengths & Deviations */}
                <div className={`grid grid-cols-1 md:grid-cols-2 gap-5 border-t pt-5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-emerald-500">
                      Elemen yang Sudah Selaras ({selectedAudit.strengths.length})
                    </h4>
                    {selectedAudit.strengths.length > 0 ? (
                      <ul className="space-y-2 text-xs">
                        {selectedAudit.strengths.map((s, idx) => (
                          <li key={`str-${idx}`} className="flex items-start gap-2 leading-relaxed">
                            <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className={`text-xs ${mutedText}`}>Tidak ada catatan kekuatan dominan.</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-amber-500">
                      Temuan Deviasi &amp; Celah ({selectedAudit.deviations.length})
                    </h4>
                    {selectedAudit.deviations.length > 0 ? (
                      <ul className="space-y-2.5 text-xs">
                        {selectedAudit.deviations.map((dev, idx) => (
                          <li key={`dev-${idx}`} className={`rounded-lg border p-2.5 space-y-1 ${subtleSurface}`}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold">{dev.area}</span>
                              <span
                                className={`text-[10px] font-mono uppercase font-semibold ${
                                  dev.severity === 'high'
                                    ? 'text-red-500'
                                    : dev.severity === 'medium'
                                      ? 'text-amber-500'
                                      : mutedText
                                }`}
                              >
                                Prioritas {dev.severity === 'high' ? 'Tinggi' : dev.severity === 'medium' ? 'Sedang' : 'Rendah'}
                              </span>
                            </div>
                            <p className="leading-relaxed">{dev.issue}</p>
                            {dev.evidence && <p className={`text-[11px] ${mutedText}`}>Bukti: {dev.evidence}</p>}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className={`text-xs ${mutedText}`}>Tidak ditemukan deviasi signifikan.</p>
                    )}
                  </div>
                </div>

                {/* Actionable Revision Checklist */}
                <div className={`space-y-3 border-t pt-5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold">Checklist Rekomendasi Perbaikan Desainer</h4>
                    <span className={`font-mono text-[11px] tabular-nums ${mutedText}`}>
                      {selectedAudit.actionItems.filter(a => a.done).length}/{selectedAudit.actionItems.length} selesai
                    </span>
                  </div>
                  <div className="space-y-2">
                    {selectedAudit.actionItems.map(act => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => handleToggleActionDone(selectedAudit.id, act.id)}
                        className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition ${subtleSurface} ${
                          act.done ? 'opacity-65' : ''
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                            act.done
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : isDark
                                ? 'border-slate-600'
                                : 'border-slate-400'
                          }`}
                        >
                          {act.done && <Check size={11} />}
                        </span>
                        <div className="flex-1 min-w-0 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-semibold ${act.done ? 'line-through' : ''}`}>
                              {act.title}
                            </span>
                            <span
                              className={`text-[10px] font-mono uppercase shrink-0 ${
                                act.priority === 'high' ? 'text-red-500' : act.priority === 'medium' ? 'text-amber-500' : mutedText
                              }`}
                            >
                              {act.priority === 'high' ? 'Tinggi' : act.priority === 'medium' ? 'Sedang' : 'Rendah'}
                            </span>
                          </div>
                          <p className={`text-[11px] leading-relaxed ${mutedText}`}>{act.detail}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Mode 2: Cross-Channel Dual Scorecard Table */}
          {!isAnalyzing && rightMode === 'scorecard' && audits.length > 0 && (
            <div className={`rounded-xl border p-5 space-y-4 ${surfaceClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Matriks Dual Score Lintas Kanal</h3>
                  <p className={`text-xs ${mutedText}`}>
                    Perbandingan rata-rata Skor Identitas Visual vs Skor Silent Selling di seluruh kanal publikasi.
                  </p>
                </div>
                <span className="font-mono text-sm font-bold tabular-nums text-red-500">
                  Gabungan: {overallCrossChannelScore}/100
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className={`border-b ${isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                      <th className="py-2.5 pr-3 font-medium">Kanal Publikasi</th>
                      <th className="py-2.5 px-2 font-medium text-right">Aset</th>
                      <th className="py-2.5 px-2 font-medium text-right">Skor Visual</th>
                      <th className="py-2.5 px-2 font-medium text-right">Silent Selling</th>
                      <th className="py-2.5 pl-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                    {channelStats.map(st => {
                      const statusText =
                        st.avgScore === null
                          ? 'Belum diaudit'
                          : st.avgScore >= 80
                            ? 'Selaras'
                            : st.avgScore >= 60
                              ? 'Perlu penyesuaian'
                              : 'Menyimpang';
                      return (
                        <tr key={st.id}>
                          <td className="py-2.5 pr-3 font-medium">{st.label}</td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums">{st.count}</td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold">
                            {st.avgVisual !== null ? `${st.avgVisual}` : '—'}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold">
                            {st.avgSilent !== null ? `${st.avgSilent}` : '—'}
                          </td>
                          <td
                            className={`py-2.5 pl-3 ${
                              st.avgScore === null
                                ? mutedText
                                : st.avgScore >= 80
                                  ? 'text-emerald-500'
                                  : st.avgScore >= 60
                                    ? 'text-amber-500'
                                    : 'text-red-500'
                            }`}
                          >
                            {statusText}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Audit History List */}
          {audits.length > 0 && (
            <div className={`rounded-xl border p-4 space-y-3 ${surfaceClass}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 className="text-xs font-semibold">Riwayat Audit Aset ({filteredAudits.length})</h4>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search size={13} className={`absolute left-2.5 top-1/2 -translate-y-1/2 ${mutedText}`} />
                    <input
                      type="text"
                      value={historyQuery}
                      onChange={e => setHistoryQuery(e.target.value)}
                      placeholder="Cari materi..."
                      className={`rounded-lg border pl-8 pr-7 py-1.5 text-xs focus:outline-none ${
                        isDark
                          ? 'border-slate-700 bg-slate-950 text-slate-100'
                          : 'border-slate-300 bg-white text-slate-900'
                      }`}
                    />
                    {historyQuery && (
                      <button
                        type="button"
                        onClick={() => setHistoryQuery('')}
                        className={`absolute right-2 top-1/2 -translate-y-1/2 ${mutedText}`}
                        aria-label="Hapus pencarian"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  <select
                    value={historyFilterChannel}
                    onChange={e => setHistoryFilterChannel(e.target.value as BrandAuditChannel | 'all')}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                      isDark
                        ? 'border-slate-700 bg-slate-950 text-slate-100'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  >
                    <option value="all">Semua Kanal</option>
                    {AUDIT_CHANNELS.map(ch => (
                      <option key={ch.id} value={ch.id}>{ch.shortLabel}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className={`divide-y rounded-lg border ${isDark ? 'divide-slate-800 border-slate-800' : 'divide-slate-200 border-slate-200'}`}>
                {filteredAudits.map(item => {
                  const active = selectedAudit?.id === item.id && rightMode === 'detail';
                  const vMeta = getVerdictMeta(item.verdict);
                  const vis = item.visualConsistencyScore ?? item.overallScore;
                  const ss = item.silentSellingScore ?? item.overallScore;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedAuditId(item.id);
                        setRightMode('detail');
                      }}
                      className={`flex w-full items-center gap-3 p-3 text-left transition ${
                        active
                          ? isDark
                            ? 'bg-slate-800/80'
                            : 'bg-slate-100'
                          : isDark
                            ? 'hover:bg-slate-800/40'
                            : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="h-10 w-10 overflow-hidden rounded-md border border-slate-700/30 bg-slate-800/40 flex items-center justify-center shrink-0">
                        {item.assetPreviewUrl ? (
                          <img
                            src={item.assetPreviewUrl}
                            alt={item.assetTitle}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Globe size={16} className={mutedText} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold truncate">{item.assetTitle}</div>
                        <div className={`flex items-center gap-1.5 text-[11px] ${mutedText}`}>
                          <span>{AUDIT_CHANNEL_MAP[item.channel]?.shortLabel || item.channel}</span>
                          <span aria-hidden="true">·</span>
                          <span className={vMeta.textColor}>{vMeta.label}</span>
                        </div>
                      </div>
                      <div className="text-right font-mono text-[11px] tabular-nums shrink-0">
                        <div>Vis <strong>{vis}</strong></div>
                        <div className={mutedText}>VP <strong>{ss}</strong></div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
