import React, { useEffect, useMemo, useState } from 'react';
import {
  BrandAuditRecord,
  BrandBrainProfile,
  BriefProject,
  VisualAuditAnnotation,
} from '../../types';
import { annotateBrandAssetViaAi } from '../../services/brandAiService';
import {
  buildRevisionPrompts,
  COPY_KIT_LABELS,
  CopyKitSlotKey,
  describeBoxPosition,
  exportRedlinePng,
  RevisionPromptLanguage,
  RevisionPromptPreset,
} from '../../utils/revisionStudio';
import {
  ArrowRight,
  Check,
  Copy,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  SplitSquareHorizontal,
  Wand2,
} from 'lucide-react';

interface AuditRevisionStudioPanelProps {
  brief: BriefProject;
  brandBrain: BrandBrainProfile;
  audit: BrandAuditRecord;
  theme: 'dark' | 'light';
  onUpdateAnnotations: (auditId: string, annotations: VisualAuditAnnotation[]) => void;
  onNotify: (message: string) => void;
}

const ALL_COPY_KEYS: CopyKitSlotKey[] = [
  'frontHeadline',
  'proofSubheadline',
  'priceVariantLabel',
  'trustSignals',
  'footerCta',
];

function extractBase64FromDataUrl(dataUrl: string): { base64: string; mimeType: string } | null {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

export const AuditRevisionStudioPanel: React.FC<AuditRevisionStudioPanelProps> = ({
  brief,
  brandBrain,
  audit,
  theme,
  onUpdateAnnotations,
  onNotify,
}) => {
  const isDark = theme === 'dark';
  const surfaceClass = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subtleSurface = isDark
    ? 'bg-slate-950/60 border-slate-800'
    : 'bg-slate-50 border-slate-200';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';

  const annotations = audit.visualAnnotations || [];
  const fixAnnotations = useMemo(
    () => annotations.filter(a => a.kind === 'fix'),
    [annotations]
  );
  const keepAnnotations = useMemo(
    () => annotations.filter(a => a.kind === 'keep'),
    [annotations]
  );

  const [studioTab, setStudioTab] = useState<'redline' | 'prompt'>(
    audit.assetPreviewUrl ? 'redline' : 'prompt'
  );
  const [filterKind, setFilterKind] = useState<'all' | 'fix' | 'keep'>('all');
  const [showOverlay, setShowOverlay] = useState(true);
  const [activePinId, setActivePinId] = useState<string | null>(null);

  const [isAnnotating, setIsAnnotating] = useState(false);
  const [annotateError, setAnnotateError] = useState('');
  const [isExportingPng, setIsExportingPng] = useState(false);

  // Prompt studio state
  const [preset, setPreset] = useState<RevisionPromptPreset>(
    audit.segmentClashDetected ? 'gemini-edit' : 'gemini-edit'
  );
  const [language, setLanguage] = useState<RevisionPromptLanguage>('en-id');
  const [selectedAnnotationIds, setSelectedAnnotationIds] = useState<string[]>(() =>
    (audit.visualAnnotations || []).filter(a => a.kind === 'fix').map(a => a.id)
  );
  const [selectedCopyKeys, setSelectedCopyKeys] = useState<CopyKitSlotKey[]>(ALL_COPY_KEYS);
  const [includeSegmentSplit, setIncludeSegmentSplit] = useState<boolean>(
    Boolean(audit.segmentClashDetected)
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Sync selections when switching audited record or when annotations arrive
  useEffect(() => {
    setSelectedAnnotationIds(
      (audit.visualAnnotations || []).filter(a => a.kind === 'fix').map(a => a.id)
    );
    setSelectedCopyKeys(ALL_COPY_KEYS);
    setIncludeSegmentSplit(Boolean(audit.segmentClashDetected));
    setActivePinId(null);
    setAnnotateError('');
    if (!audit.assetPreviewUrl) {
      setStudioTab('prompt');
    }
  }, [audit.id, audit.visualAnnotations?.length, audit.segmentClashDetected, audit.assetPreviewUrl]);

  const visibleAnnotations = useMemo(() => {
    if (filterKind === 'all') return annotations;
    return annotations.filter(a => a.kind === filterKind);
  }, [annotations, filterKind]);

  const promptOutput = useMemo(
    () =>
      buildRevisionPrompts({
        brief,
        brandBrain,
        audit,
        preset,
        language,
        selectedAnnotationIds,
        selectedCopyKeys,
        includeSegmentSplit,
      }),
    [
      brief,
      brandBrain,
      audit,
      preset,
      language,
      selectedAnnotationIds,
      selectedCopyKeys,
      includeSegmentSplit,
    ]
  );

  const handleGenerateAnnotations = async () => {
    if (!audit.assetPreviewUrl) {
      setAnnotateError('Aset ini tidak memiliki gambar pratinjau untuk dipetakan.');
      return;
    }
    const parsed = extractBase64FromDataUrl(audit.assetPreviewUrl);
    if (!parsed) {
      setAnnotateError('Format pratinjau gambar tidak didukung untuk pemetaan otomatis.');
      return;
    }

    setIsAnnotating(true);
    setAnnotateError('');
    try {
      const res = await annotateBrandAssetViaAi({
        brandName: brief.brandName,
        assetTitle: audit.assetTitle,
        imageBase64: parsed.base64,
        imageMimeType: parsed.mimeType,
        executiveSummary: audit.executiveSummary,
        segmentClashRecommendation: audit.segmentClashRecommendation,
        copyRevisionKit: audit.copyRevisionKit,
        actionItems: audit.actionItems,
        strengths: audit.strengths,
      });
      const list = res.annotations || [];
      onUpdateAnnotations(audit.id, list);
      setSelectedAnnotationIds(list.filter(a => a.kind === 'fix').map(a => a.id));
      onNotify(`Peta Redline berhasil dibuat (${list.length} titik anotasi visual).`);
    } catch (err: unknown) {
      setAnnotateError(
        err instanceof Error ? err.message : 'Gagal memetakan anotasi visual redline.'
      );
    } finally {
      setIsAnnotating(false);
    }
  };

  const handleDownloadRedlinePng = async () => {
    if (!audit.assetPreviewUrl || annotations.length === 0) return;
    setIsExportingPng(true);
    try {
      await exportRedlinePng(
        audit.assetPreviewUrl,
        visibleAnnotations.length > 0 ? visibleAnnotations : annotations,
        audit.assetTitle,
        brief.brandName
      );
      onNotify('Gambar Redline Revisi (.PNG) berhasil diunduh.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengekspor gambar Redline PNG.');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleCopyText = (text: string, id: string, label: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(id);
    onNotify(`${label} disalin ke clipboard.`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleAnnotationSelected = (id: string) => {
    setSelectedAnnotationIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const toggleCopyKey = (key: CopyKitSlotKey) => {
    setSelectedCopyKeys(prev =>
      prev.includes(key) ? prev.filter(item => item !== key) : [...prev, key]
    );
  };

  return (
    <div className={`border-t pt-5 space-y-4 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
      {/* Section Header + Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold flex items-center gap-1.5">
            <Crosshair size={15} className="text-red-500" />
            <span>Tindak Lanjut Revisi Visual: Peta Redline &amp; Prompt Revisi</span>
          </h4>
          <p className={`text-xs mt-0.5 ${mutedText}`}>
            Tandai titik revisi langsung pada gambar asli (otomatis masuk PDF) &amp; hasilkan prompt siap tempel ke Gemini / Google Flow tanpa mengubah bagian yang sudah bagus.
          </p>
        </div>

        <div className={`inline-flex rounded-lg border p-0.5 self-start ${subtleSurface}`}>
          <button
            type="button"
            onClick={() => setStudioTab('redline')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
              studioTab === 'redline'
                ? 'bg-red-600 text-white'
                : isDark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Crosshair size={13} />
            <span>Peta Redline ({annotations.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('prompt')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
              studioTab === 'prompt'
                ? 'bg-red-600 text-white'
                : isDark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wand2 size={13} />
            <span>Prompt Revisi</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: VISUAL REDLINE MARKUP MAP                                      */}
      {/* ===================================================================== */}
      {studioTab === 'redline' && (
        <div className={`rounded-xl border p-4 space-y-4 ${subtleSurface}`}>
          {!audit.assetPreviewUrl ? (
            <div className={`py-8 text-center text-xs ${mutedText}`}>
              Audit ini hanya berisi URL website / teks tanpa unggahan gambar, sehingga Peta Redline Visual tidak tersedia. Gunakan tab <strong>Prompt Revisi</strong> di samping.
            </div>
          ) : annotations.length === 0 ? (
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <img
                src={audit.assetPreviewUrl}
                alt={audit.assetTitle}
                className="h-28 w-28 rounded-lg object-cover border border-black/15 shrink-0"
              />
              <div className="space-y-2 flex-1">
                <div className="text-sm font-semibold">
                  Belum ada Peta Anotasi Redline pada aset ini
                </div>
                <p className={`text-xs leading-relaxed ${mutedText}`}>
                  Klik tombol di bawah untuk memetakan kotak &amp; pin bernomor tepat di area yang perlu diperbaiki (merah/oranye) dan area yang wajib dipertahankan (hijau). Hasilnya bisa diunduh sebagai PNG dan otomatis masuk ke Laporan PDF.
                </p>
                {annotateError && (
                  <p className="text-xs text-red-500 font-medium">{annotateError}</p>
                )}
                <button
                  type="button"
                  disabled={isAnnotating}
                  onClick={handleGenerateAnnotations}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition"
                >
                  {isAnnotating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Memetakan titik revisi...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      <span>Petakan Anotasi Visual Otomatis</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `Semua (${annotations.length})` },
                      { id: 'fix', label: `Perbaiki (${fixAnnotations.length})` },
                      { id: 'keep', label: `Pertahankan (${keepAnnotations.length})` },
                    ] as const
                  ).map(btn => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setFilterKind(btn.id)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                        filterKind === btn.id
                          ? 'border-red-500 bg-red-600 text-white'
                          : isDark
                            ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setShowOverlay(v => !v)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                      isDark
                        ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {showOverlay ? <EyeOff size={12} /> : <Eye size={12} />}
                    <span>{showOverlay ? 'Sembunyikan Kotak' : 'Tampilkan Kotak'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isAnnotating}
                    onClick={handleGenerateAnnotations}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition disabled:opacity-50 ${
                      isDark
                        ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {isAnnotating ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <RefreshCw size={12} />
                    )}
                    <span>Petakan Ulang</span>
                  </button>

                  <button
                    type="button"
                    disabled={isExportingPng}
                    onClick={handleDownloadRedlinePng}
                    className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition"
                  >
                    {isExportingPng ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Download size={12} />
                    )}
                    <span>Unduh Gambar Redline (.PNG)</span>
                  </button>
                </div>
              </div>

              {annotateError && (
                <p className="text-xs text-red-500 font-medium">{annotateError}</p>
              )}

              {/* 2-Column Interactive Annotated Image + Pin Legend */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Annotated Image Stage */}
                <div className="lg:col-span-7">
                  <div className="relative w-full overflow-hidden rounded-lg border border-black/20 bg-slate-950">
                    <img
                      src={audit.assetPreviewUrl}
                      alt={audit.assetTitle}
                      className="block w-full h-auto select-none"
                    />
                    {showOverlay &&
                      visibleAnnotations.map(ann => {
                        const [ymin, xmin, ymax, xmax] = ann.box;
                        const isKeep = ann.kind === 'keep';
                        const isActive = activePinId === ann.id;
                        const borderColor = isKeep
                          ? 'border-emerald-400 bg-emerald-500/15'
                          : ann.priority === 'high'
                            ? 'border-red-500 bg-red-500/15'
                            : 'border-amber-400 bg-amber-500/15';
                        const pinBg = isKeep
                          ? 'bg-emerald-600'
                          : ann.priority === 'high'
                            ? 'bg-red-600'
                            : 'bg-amber-500';

                        return (
                          <button
                            key={ann.id}
                            type="button"
                            onClick={() => setActivePinId(isActive ? null : ann.id)}
                            onMouseEnter={() => setActivePinId(ann.id)}
                            title={`#${ann.pinNumber} ${ann.areaLabel}`}
                            style={{
                              top: `${ymin / 10}%`,
                              left: `${xmin / 10}%`,
                              height: `${Math.max(4, (ymax - ymin) / 10)}%`,
                              width: `${Math.max(4, (xmax - xmin) / 10)}%`,
                            }}
                            className={`absolute rounded border-2 text-left transition ${borderColor} ${
                              isKeep ? 'border-dashed' : 'border-solid'
                            } ${isActive ? 'ring-2 ring-white z-20' : 'z-10'}`}
                          >
                            <span
                              className={`absolute -top-2.5 -left-2.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow ${pinBg}`}
                            >
                              {ann.pinNumber}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                  <p className={`mt-1.5 text-[11px] ${mutedText}`}>
                    Merah / Oranye = Area Revisi · Hijau putus-putus = Area Dipertahankan. Klik pin untuk menyorot catatan.
                  </p>
                </div>

                {/* Numbered Legend & Selection List */}
                <div className="lg:col-span-5 space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {visibleAnnotations.map(ann => {
                    const isKeep = ann.kind === 'keep';
                    const isActive = activePinId === ann.id;
                    const isChecked = selectedAnnotationIds.includes(ann.id);
                    const pinBg = isKeep
                      ? 'bg-emerald-600'
                      : ann.priority === 'high'
                        ? 'bg-red-600'
                        : 'bg-amber-500';

                    return (
                      <div
                        key={ann.id}
                        onMouseEnter={() => setActivePinId(ann.id)}
                        onClick={() => setActivePinId(ann.id)}
                        className={`rounded-lg border p-2.5 text-xs transition cursor-pointer ${
                          isActive
                            ? isKeep
                              ? 'border-emerald-500 bg-emerald-500/10'
                              : 'border-red-500 bg-red-500/10'
                            : surfaceClass
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${pinBg}`}
                          >
                            {ann.pinNumber}
                          </span>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold leading-snug">{ann.areaLabel}</span>
                              <span
                                className={`text-[10px] font-mono uppercase shrink-0 ${
                                  isKeep ? 'text-emerald-500' : 'text-red-500'
                                }`}
                              >
                                {isKeep ? 'Pertahankan' : 'Perbaiki'}
                              </span>
                            </div>
                            <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                              {ann.instruction}
                            </p>
                            <div className="flex items-center justify-between pt-1">
                              <span className={`text-[10px] font-mono ${mutedText}`}>
                                Lokasi: {describeBoxPosition(ann.box, 'id')}
                              </span>
                              {!isKeep && (
                                <label
                                  onClick={e => e.stopPropagation()}
                                  className="inline-flex items-center gap-1.5 text-[10px] font-medium cursor-pointer select-none"
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleAnnotationSelected(ann.id)}
                                    className="rounded border-slate-600 accent-red-600"
                                  />
                                  <span>Masuk Prompt</span>
                                </label>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setStudioTab('prompt')}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500 hover:bg-red-500/20 transition"
                  >
                    <Wand2 size={13} />
                    <span>Buka Prompt Revisi Siap Tempel</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: REVISION PROMPT STUDIO (GEMINI / GOOGLE FLOW / SPLIT / BRIEF)  */}
      {/* ===================================================================== */}
      {studioTab === 'prompt' && (
        <div className={`rounded-xl border p-4 space-y-4 ${subtleSurface}`}>
          {/* Preset Bar + Language Toggle */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'gemini-edit', label: 'Gemini Image Edit', icon: Sparkles },
                  { id: 'google-flow', label: 'Google Flow / Scene', icon: Wand2 },
                  {
                    id: 'split-retail-b2b',
                    label: audit.segmentClashDetected
                      ? 'Split: Retail & B2B (Disarankan)'
                      : 'Split: Retail & B2B',
                    icon: SplitSquareHorizontal,
                  },
                  { id: 'designer-brief', label: 'Brief Desainer', icon: ShieldCheck },
                ] as const
              ).map(p => {
                const Icon = p.icon;
                const active = preset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-red-600 bg-red-600 text-white'
                        : p.id === 'split-retail-b2b' && audit.segmentClashDetected
                          ? 'border-amber-500/60 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20'
                          : isDark
                            ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon size={13} />
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>

            {preset !== 'designer-brief' && preset !== 'split-retail-b2b' && (
              <div className={`inline-flex rounded-lg border p-0.5 self-start ${surfaceClass}`}>
                <button
                  type="button"
                  onClick={() => setLanguage('en-id')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    language === 'en-id' ? 'bg-slate-800 text-white' : mutedText
                  }`}
                >
                  EN + Copy ID
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('id')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    language === 'id' ? 'bg-slate-800 text-white' : mutedText
                  }`}
                >
                  Full ID
                </button>
              </div>
            )}
          </div>

          {/* Selective Checkboxes: Choose Which Revisions to Apply */}
          <div className={`rounded-lg border p-3 space-y-2 ${surfaceClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold">
                Pilih Revisi yang Dimasukkan ke Prompt (Elemen Bagus Tetap Dikunci):
              </span>
              <span className={`font-mono ${mutedText}`}>
                {selectedAnnotationIds.length} pin redline · {selectedCopyKeys.length} slot copy
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {audit.segmentClashDetected && (
                <label className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSegmentSplit}
                    onChange={e => setIncludeSegmentSplit(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span>Pisahkan Tabrakan Segmen SKU</span>
                </label>
              )}

              {ALL_COPY_KEYS.map(key => {
                const checked = selectedCopyKeys.includes(key);
                return (
                  <label
                    key={key}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition ${
                      checked
                        ? isDark
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-emerald-500/50 bg-emerald-50 text-emerald-700'
                        : isDark
                          ? 'border-slate-700 bg-slate-900 text-slate-400'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCopyKey(key)}
                      className="accent-emerald-600"
                    />
                    <span>{COPY_KIT_LABELS[key].idLabel}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Generated Prompt Output(s) */}
          <div
            className={`grid grid-cols-1 ${
              promptOutput.secondaryPrompt ? 'xl:grid-cols-2' : ''
            } gap-4`}
          >
            {/* Primary Prompt Card */}
            <div className={`rounded-lg border p-3.5 space-y-2.5 ${surfaceClass}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{promptOutput.primaryTitle}</span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      promptOutput.primaryPrompt,
                      'primary',
                      promptOutput.primaryTitle
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700 transition shrink-0"
                >
                  {copiedId === 'primary' ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedId === 'primary' ? 'Tersalin' : 'Salin Prompt'}</span>
                </button>
              </div>
              <textarea
                readOnly
                rows={13}
                value={promptOutput.primaryPrompt}
                className={`w-full rounded-lg border p-3 font-mono text-[11px] leading-relaxed focus:outline-none ${
                  isDark
                    ? 'border-slate-800 bg-slate-950 text-slate-200'
                    : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              />
            </div>

            {/* Optional Secondary Prompt Card (for Split Retail vs B2B) */}
            {promptOutput.secondaryPrompt && (
              <div className={`rounded-lg border p-3.5 space-y-2.5 ${surfaceClass}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{promptOutput.secondaryTitle}</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        promptOutput.secondaryPrompt || '',
                        'secondary',
                        promptOutput.secondaryTitle || 'Prompt B'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 transition shrink-0"
                  >
                    {copiedId === 'secondary' ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedId === 'secondary' ? 'Tersalin' : 'Salin Prompt B'}</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={13}
                  value={promptOutput.secondaryPrompt}
                  className={`w-full rounded-lg border p-3 font-mono text-[11px] leading-relaxed focus:outline-none ${
                    isDark
                      ? 'border-slate-800 bg-slate-950 text-slate-200'
                      : 'border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                />
              </div>
            )}
          </div>

          <p className={`text-[11px] ${mutedText}`}>
            <strong>Cara pakai di Gemini / Google Flow:</strong> Unggah gambar asli <em>{audit.assetTitle}</em> terlebih dahulu sebagai gambar referensi, lalu tempel prompt di atas agar pencahayaan, botol, dan logo yang sudah bagus tetap dipertahankan.
          </p>
        </div>
      )}
    </div>
  );
};
