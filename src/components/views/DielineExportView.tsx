import React, { useMemo, useState } from 'react';
import { BriefProject, PackagingProject } from '../../types';
import {
  ORNAMENT_PRESETS,
  POUCH_SHAPE_TEMPLATES,
  createDefaultPackagingProject,
} from '../../utils/packagingDefaults';
import {
  DielineExportScope,
  DielineRenderMode,
  computeDielineLayout,
  downloadDielinePng,
} from '../../utils/packagingCanvasRenderer';
import {
  buildKitAssets,
  downloadSvgAsset,
  downloadSvgAssetAsTransparentPng,
  nextSvgUid,
} from '../../utils/packagingSvgAssets';
import { formatCmykString, matchPantoneAndFinishing, normalizeEan13 } from '../../utils/colorSpecs';
import { PackagingPanelPreview } from '../packaging/PackagingPanelPreview';
import {
  Printer,
  Download,
  Eye,
  EyeOff,
  Scissors,
  Layers,
  Image as ImageIcon,
  Check,
  Copy,
  FileCode2,
  Palette,
  Type,
  Ruler,
  Loader2,
  Sparkles,
} from 'lucide-react';

interface DielineExportViewProps {
  brief: BriefProject;
  onUpdateBrief: (updated: Partial<BriefProject>) => void;
  theme: 'dark' | 'light';
  onNotify?: (msg: string) => void;
}

export const DielineExportView: React.FC<DielineExportViewProps> = ({
  brief,
  onUpdateBrief,
  onNotify,
}) => {
  const pkg = brief.packagingProject || createDefaultPackagingProject(brief);
  const [viewScope, setViewScope] = useState<'full-dieline' | 'front-only' | 'back-only'>('full-dieline');
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const updatePkg = (changes: Partial<PackagingProject>) => {
    onUpdateBrief({
      packagingProject: {
        ...pkg,
        ...changes,
      },
    });
  };

  const template = POUCH_SHAPE_TEMPLATES[pkg.pouchShape];
  const layout = useMemo(() => computeDielineLayout(pkg), [pkg]);
  const kitAssets = useMemo(() => buildKitAssets(pkg), [pkg]);

  // Pre-build unique-ID SVG strings per render for preview & export
  const renderedKitSvgs = useMemo(() => {
    return kitAssets.map((asset) => ({
      asset,
      svg: asset.buildSvg(nextSvgUid(`kit-${asset.id}`)),
    }));
  }, [kitAssets]);

  const safeSlug = (brief.brandName || 'Brand').replace(/\s+/g, '-');

  const handleExportCanvasPng = async (
    key: string,
    scope: DielineExportScope,
    mode: DielineRenderMode,
    fileName: string
  ) => {
    setExportingKey(key);
    try {
      await downloadDielinePng(
        {
          pkg,
          fontDisplay: brief.fontDisplay || 'Space Grotesk',
          fontBody: brief.fontBody || 'Inter',
          scope,
          mode,
          includePrintMarks: mode === 'background-only' ? false : pkg.showPrintMarks,
          pxPerMm: 8,
        },
        fileName
      );
      onNotify?.(`Berhasil mengunduh ${fileName}`);
    } catch (err) {
      onNotify?.(`Gagal ekspor PNG: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setExportingKey(null);
    }
  };

  const handleCopyText = (id: string, value: string, label: string) => {
    navigator.clipboard.writeText(value);
    setCopiedId(id);
    onNotify?.(`${label} disalin ke clipboard!`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const colorSpecsList = useMemo(() => {
    const items: Array<{
      id: string;
      role: string;
      hex: string;
      hint: 'base' | 'highlight' | 'foil' | 'text';
    }> = [
      { id: 'c-base', role: 'Canvas Base (Latar Matte)', hex: pkg.themeColors.canvasBase, hint: 'base' },
      { id: 'c-grad', role: 'Highlight / Gradasi', hex: pkg.themeColors.highlightGrad, hint: 'highlight' },
      { id: 'c-foil', role: 'Aksen Foil / Pita Bawah', hex: pkg.themeColors.foilAccent, hint: 'foil' },
      { id: 'c-text1', role: 'Teks Judul Utama', hex: pkg.themeColors.textPrimary, hint: 'text' },
      { id: 'c-text2', role: 'Teks Sekunder / Story', hex: pkg.themeColors.textSecondary, hint: 'text' },
      { id: 'c-dark', role: 'Kontras Gelap / Badge', hex: pkg.themeColors.surfaceDark, hint: 'text' },
    ];
    return items.map((item) => {
      const cmyk = formatCmykString(item.hex);
      const match = matchPantoneAndFinishing(item.hex, item.hint);
      return { ...item, cmyk, ...match };
    });
  }, [pkg.themeColors]);

  const fullCopySummaryText = useMemo(() => {
    const c = pkg.brandCopy;
    return [
      `=== COPYWRITING KEMASAN: ${c.brandTitle} ===`,
      `Bentuk: ${template.name} (${pkg.dimensions.widthMm}x${pkg.dimensions.heightMm}x${pkg.dimensions.gussetMm} mm)`,
      `Netto: ${pkg.netWeight}`,
      `Sub-Judul: ${c.brandSubtitle}`,
      `Varian: ${c.variantName}`,
      `Tagline: ${c.tagline}`,
      `Catatan Rasa / Highlight: ${c.flavorNotes}`,
      `Sertifikasi: ${c.certifications}`,
      ``,
      `[CERITA PRODUK / PANEL BELAKANG]`,
      c.backStory,
      ``,
      `[SARAN PENYAJIAN]`,
      c.servingSuggestion,
      ``,
      `[KOMPOSISI]`,
      c.ingredients,
      ``,
      `[PRODUSEN]`,
      c.manufacturer,
      `EAN-13 Barcode: ${normalizeEan13(c.ean13Code)}`,
      `Font Display: ${brief.fontDisplay} | Font Body: ${brief.fontBody}`,
    ].join('\n');
  }, [pkg, template.name, brief.fontDisplay, brief.fontBody]);

  return (
    <div className="space-y-6">
      {/* TOP BAR: UNWRAP DIELINE VIEWPORT & PREVIEW MODE TOGGLES */}
      <div className="rounded-2xl border border-slate-700/80 bg-slate-900 p-4 sm:p-5 space-y-4 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-red-600/20 px-2 py-0.5 text-[10px] font-mono font-bold text-red-400 border border-red-500/30">
                UNWRAP FULL PRINT DIELINE
              </span>
              <span className="text-xs font-mono text-slate-400">
                {layout.trimWidthMm} × {layout.trimHeightMm} mm (Total + Bleed: {layout.totalWidthMm} × {layout.totalHeightMm} mm)
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white font-display mt-1">
              {template.name} — {ORNAMENT_PRESETS[pkg.ornamentStyle].name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope switcher */}
            <div className="flex rounded-xl border border-slate-700 bg-slate-950 p-0.5 text-xs font-bold">
              {[
                { id: 'full-dieline' as const, label: 'Full Dieline' },
                { id: 'front-only' as const, label: 'Depan' },
                { id: 'back-only' as const, label: 'Belakang' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setViewScope(s.id)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    viewScope === s.id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Desain Lengkap vs Background Saja */}
            <div className="flex rounded-xl border border-slate-700 bg-slate-950 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => updatePkg({ previewMode: 'full' })}
                className={`flex items-center gap-1 rounded-lg px-3 py-1 transition ${
                  pkg.previewMode === 'full' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Eye size={13} />
                <span>Desain Lengkap</span>
              </button>
              <button
                type="button"
                onClick={() => updatePkg({ previewMode: 'background-only' })}
                className={`flex items-center gap-1 rounded-lg px-3 py-1 transition ${
                  pkg.previewMode === 'background-only'
                    ? 'bg-amber-500 text-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <EyeOff size={13} />
                <span>Background Saja</span>
              </button>
            </div>

            {/* Print Marks Toggle */}
            <button
              type="button"
              onClick={() => updatePkg({ showPrintMarks: !pkg.showPrintMarks })}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                pkg.showPrintMarks
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-slate-800 text-slate-400'
              }`}
            >
              <Scissors size={13} />
              <span>Bleed &amp; Print Marks: {pkg.showPrintMarks ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* Mode Banner */}
        {pkg.previewMode === 'background-only' ? (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3.5 py-2 text-xs text-amber-200">
            <Sparkles size={14} className="text-amber-400 shrink-0" />
            <span>
              <strong>Mode Background Saja Aktif:</strong> Seluruh teks, emblem, ornamen, stempel, barcode, lingkaran katup putus-putus, dan crop marks disembunyikan 100% — murni warna dasar, gradasi, foto natural ter-feather halus, dan pita foil polos.
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <i className="h-2.5 w-2.5 rounded-xs border border-red-500 bg-red-500/20 inline-block" /> Garis Trim &amp; Bleed {pkg.dimensions.bleedMm}mm
            </span>
            <span className="flex items-center gap-1">
              <i className="h-2.5 w-2.5 rounded-xs border border-emerald-500 bg-emerald-500/20 inline-block" /> Zona Aman Teks {pkg.dimensions.safeMarginMm}mm
            </span>
            <span className="flex items-center gap-1">
              <i className="h-2.5 w-2.5 rounded-xs border border-amber-500 bg-amber-500/20 inline-block" /> Zipper &amp; Tear Notch
            </span>
            {pkg.pouchShape === 'standup-doypack' && (
              <span className="flex items-center gap-1">
                <i className="h-2.5 w-2.5 rounded-full border border-pink-500 bg-pink-500/20 inline-block" /> Zona Degassing Valve Ø{pkg.dimensions.valveDiameterMm || 22}mm
              </span>
            )}
          </div>
        )}

        {/* Unwrap Dieline Sheet Preview Stage */}
        <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4 sm:p-6 flex items-center justify-center overflow-x-auto">
          <div className={viewScope === 'full-dieline' ? 'w-full max-w-4xl' : 'w-full max-w-sm'}>
            <PackagingPanelPreview
              pkg={pkg}
              fontDisplay={brief.fontDisplay || 'Space Grotesk'}
              fontBody={brief.fontBody || 'Inter'}
              viewScope={viewScope}
            />
          </div>
        </div>
      </div>

      {/* TIER 1 & TIER 2: HIGH-RES CANVAS PNG EXPORT ENGINE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Tier 1: Desain Lengkap Siap Cetak */}
        <div className="rounded-2xl border border-red-500/30 bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-mono font-bold text-white">
                KATEGORI 1 • SIAP CETAK
              </span>
              <h3 className="text-base font-bold text-white font-display mt-1.5 flex items-center gap-2">
                <Printer size={17} className="text-red-400" />
                <span>Desain Lengkap Siap Cetak (High-Res PNG)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Mengekspor artwork lengkap termasuk foto blending natural, ornamen, tipografi, barcode EAN-13, dan garis bantu cetak (jika toggle Print Marks ON).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              disabled={exportingKey !== null}
              onClick={() =>
                handleExportCanvasPng(
                  'full-sheet',
                  'full-sheet',
                  'full',
                  `${safeSlug}-Dieline-Full-Cetak.png`
                )
              }
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 p-3 text-xs font-bold text-white shadow transition disabled:opacity-50"
            >
              {exportingKey === 'full-sheet' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              <span>Full Dieline Sheet</span>
              <span className="text-[10px] font-mono opacity-80">Semua Panel</span>
            </button>

            <button
              type="button"
              disabled={exportingKey !== null}
              onClick={() =>
                handleExportCanvasPng(
                  'full-front',
                  'front-only',
                  'full',
                  `${safeSlug}-Panel-Depan-Cetak.png`
                )
              }
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 p-3 text-xs font-bold text-white transition disabled:opacity-50"
            >
              {exportingKey === 'full-front' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} className="text-red-400" />}
              <span>Panel Depan Saja</span>
              <span className="text-[10px] font-mono text-slate-400">{pkg.dimensions.widthMm}×{pkg.dimensions.heightMm}mm</span>
            </button>

            <button
              type="button"
              disabled={exportingKey !== null}
              onClick={() =>
                handleExportCanvasPng(
                  'full-back',
                  'back-only',
                  'full',
                  `${safeSlug}-Panel-Belakang-Cetak.png`
                )
              }
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 p-3 text-xs font-bold text-white transition disabled:opacity-50"
            >
              {exportingKey === 'full-back' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} className="text-red-400" />}
              <span>Panel Belakang Saja</span>
              <span className="text-[10px] font-mono text-slate-400">Story + EAN-13</span>
            </button>
          </div>
        </div>

        {/* Tier 2: Background Murni / Background Saja */}
        <div className="rounded-2xl border border-amber-500/30 bg-slate-900 p-5 space-y-4">
          <div>
            <span className="rounded bg-amber-500 px-2 py-0.5 text-[10px] font-mono font-bold text-black">
              KATEGORI 2 • BACKGROUND MURNI
            </span>
            <h3 className="text-base font-bold text-white font-display mt-1.5 flex items-center gap-2">
              <ImageIcon size={17} className="text-amber-400" />
              <span>Background Murni / Background Saja (PNG)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Menghilangkan <strong>100% teks, emblem, ornamen, stempel, barcode, lingkaran katup, &amp; crop marks</strong>. Murni warna dasar, gradasi, foto natural seamless feathering, &amp; pita foil polos.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              disabled={exportingKey !== null}
              onClick={() =>
                handleExportCanvasPng(
                  'bg-sheet',
                  'full-sheet',
                  'background-only',
                  `${safeSlug}-Background-Murni-FullSheet.png`
                )
              }
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 p-3 text-xs font-bold text-black shadow transition disabled:opacity-50"
            >
              {exportingKey === 'bg-sheet' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              <span>Background Full Sheet</span>
              <span className="text-[10px] font-mono opacity-80">Polos Tanpa Teks</span>
            </button>

            <button
              type="button"
              disabled={exportingKey !== null}
              onClick={() =>
                handleExportCanvasPng(
                  'bg-front',
                  'front-only',
                  'background-only',
                  `${safeSlug}-Background-Depan.png`
                )
              }
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-950/30 hover:bg-amber-900/50 p-3 text-xs font-bold text-amber-200 transition disabled:opacity-50"
            >
              {exportingKey === 'bg-front' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} className="text-amber-400" />}
              <span>Background Depan Saja</span>
              <span className="text-[10px] font-mono text-amber-300/70">Feathering + Foil</span>
            </button>

            <button
              type="button"
              disabled={exportingKey !== null}
              onClick={() =>
                handleExportCanvasPng(
                  'bg-back',
                  'back-only',
                  'background-only',
                  `${safeSlug}-Background-Belakang.png`
                )
              }
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-950/30 hover:bg-amber-900/50 p-3 text-xs font-bold text-amber-200 transition disabled:opacity-50"
            >
              {exportingKey === 'bg-back' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} className="text-amber-400" />}
              <span>Background Belakang</span>
              <span className="text-[10px] font-mono text-amber-300/70">Feathering + Foil</span>
            </button>
          </div>
        </div>
      </div>

      {/* TIER 3A: KIT ELEMEN PEMBENTUK DESAIN (INDIVIDUAL SVG & TRANSPARENT PNG) */}
      <div className="rounded-2xl border border-slate-700/80 bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="rounded bg-emerald-600/20 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-400 border border-emerald-500/30">
              KATEGORI 3 • KIT ELEMEN VEKTOR &amp; PNG TRANSPARAN
            </span>
            <h3 className="text-base font-bold text-white font-display mt-1.5 flex items-center gap-2">
              <Layers size={17} className="text-emerald-400" />
              <span>Aset Elemen Terpisah (SVG Vektor ID Unik &amp; PNG Transparan)</span>
            </h3>
            <p className="text-xs text-slate-400">
              Unduh tiap ornamen, emblem, stempel, ikon sertifikasi, ikon penyajian, dan barcode EAN-13 secara terpisah untuk layout lanjutan di Adobe Illustrator / CorelDRAW / Figma.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {renderedKitSvgs.map(({ asset, svg }) => (
            <div
              key={asset.id}
              className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[9px] font-mono font-bold text-emerald-300 border border-slate-700 uppercase">
                    {asset.category}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {asset.width}×{asset.height}
                  </span>
                </div>

                {/* Checkerboard Transparent Preview */}
                <div
                  className="h-32 rounded-xl border border-slate-800 flex items-center justify-center p-3 overflow-hidden"
                  style={{
                    backgroundColor: '#1e293b',
                    backgroundImage:
                      'linear-gradient(45deg, #0f172a 25%, transparent 25%), linear-gradient(-45deg, #0f172a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #0f172a 75%), linear-gradient(-45deg, transparent 75%, #0f172a 75%)',
                    backgroundSize: '16px 16px',
                    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  }}
                >
                  <div
                    className="max-h-full max-w-full flex items-center justify-center [&>svg]:max-h-24 [&>svg]:w-auto"
                    dangerouslySetInnerHTML={{ __html: svg }}
                  />
                </div>

                <h4 className="text-xs font-bold text-white mt-2.5">{asset.title}</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">{asset.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    downloadSvgAsset(svg, `${safeSlug}-${asset.id}.svg`);
                    onNotify?.(`Aset vektor ${asset.title} (.svg) diunduh!`);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 py-2 text-[11px] font-bold text-white transition"
                >
                  <FileCode2 size={13} className="text-sky-400" />
                  <span>Unduh SVG</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadSvgAssetAsTransparentPng(
                      svg,
                      asset.width,
                      asset.height,
                      `${safeSlug}-${asset.id}.png`,
                      4
                    );
                    onNotify?.(`PNG Transparan ${asset.title} diunduh!`);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/30 hover:bg-emerald-900/50 py-2 text-[11px] font-bold text-emerald-300 transition"
                >
                  <Download size={13} />
                  <span>PNG Transparan</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* TIER 3B: PALET WARNA HEX/CMYK/PANTONE + COPYWRITING SUMMARY + TABEL SPESIFIKASI PERCETAKAN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Color Palette Spec (5 Cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-700/80 bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white font-display flex items-center gap-2">
              <Palette size={16} className="text-red-400" />
              <span>Palet Warna Cetak (HEX • CMYK • Pantone)</span>
            </h3>
          </div>

          <div className="space-y-2.5">
            {colorSpecsList.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5"
              >
                <div
                  className="h-12 w-12 rounded-xl border border-white/15 shrink-0 shadow-inner"
                  style={{ backgroundColor: c.hex }}
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{c.role}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(c.id, `${c.hex} | ${c.cmyk} | ${c.pantone}`, c.role)}
                      className="flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-mono text-slate-300 hover:bg-slate-700 hover:text-white shrink-0"
                    >
                      {copiedId === c.id ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                      <span>Salin</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                    <span className="text-amber-300 font-bold">{c.hex}</span>
                    <span className="text-slate-400">• {c.cmyk}</span>
                  </div>
                  <div className="text-[10px] text-emerald-400 truncate">
                    {c.pantone} — <span className="text-slate-400">{c.finishing}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Copywriting & Print Spec Table (7 Cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Typography & Copywriting Summary */}
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white font-display flex items-center gap-2">
                <Type size={16} className="text-amber-400" />
                <span>Ringkasan Tipografi &amp; Copywriting Kemasan</span>
              </h3>
              <button
                type="button"
                onClick={() => handleCopyText('all-copy', fullCopySummaryText, 'Seluruh Teks Kemasan')}
                className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-bold text-black transition"
              >
                {copiedId === 'all-copy' ? <Check size={13} /> : <Copy size={13} />}
                <span>Salin Seluruh Teks Kemasan</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <span className="text-[10px] uppercase font-bold text-slate-400">Pasangan Font</span>
                <p className="font-semibold text-white mt-0.5">
                  Display: {brief.fontDisplay} • Body: {brief.fontBody}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <span className="text-[10px] uppercase font-bold text-slate-400">Judul, Varian &amp; EAN-13</span>
                <p className="font-semibold text-white mt-0.5">
                  {pkg.brandCopy.brandTitle} ({pkg.brandCopy.variantName}) • {normalizeEan13(pkg.brandCopy.ean13Code)}
                </p>
              </div>
            </div>

            <pre className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-[11px] font-mono text-slate-300 whitespace-pre-wrap max-h-48 overflow-y-auto leading-relaxed">
              {fullCopySummaryText}
            </pre>
          </div>

          {/* Dynamic Technical Print Specifications Table */}
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white font-display flex items-center gap-2">
              <Ruler size={16} className="text-sky-400" />
              <span>Tabel Spesifikasi Teknis Percetakan ({template.shortName})</span>
            </h3>

            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-slate-800">
                  <tr className="bg-slate-950/60">
                    <td className="px-3.5 py-2.5 font-semibold text-slate-400 w-48">Bentuk Kemasan Aktif</td>
                    <td className="px-3.5 py-2.5 font-bold text-white">{template.name}</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-400">Dimensi Jadi (W × H × Gusset)</td>
                    <td className="px-3.5 py-2.5 font-mono text-amber-300">
                      {pkg.dimensions.widthMm} × {pkg.dimensions.heightMm} × {pkg.dimensions.gussetMm} mm (Netto {pkg.netWeight})
                    </td>
                  </tr>
                  <tr className="bg-slate-950/60">
                    <td className="px-3.5 py-2.5 font-semibold text-slate-400">Ukuran Dieline Total + Bleed</td>
                    <td className="px-3.5 py-2.5 font-mono text-white">
                      {layout.totalWidthMm} × {layout.totalHeightMm} mm (Bleed Keliling {pkg.dimensions.bleedMm} mm)
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-400">Susunan Panel Unwrap</td>
                    <td className="px-3.5 py-2.5 text-slate-200">{template.panelSummary}</td>
                  </tr>
                  <tr className="bg-slate-950/60">
                    <td className="px-3.5 py-2.5 font-semibold text-slate-400">Margin Seal &amp; Zona Aman</td>
                    <td className="px-3.5 py-2.5 font-mono text-emerald-300">
                      Seal {pkg.dimensions.sealMarginMm} mm • Safe Zone Teks {pkg.dimensions.safeMarginMm} mm • Zipper {pkg.dimensions.zipperOffsetMm} mm dari atas
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-400">Katup Udara (Degassing Valve)</td>
                    <td className="px-3.5 py-2.5 text-slate-200">
                      {template.hasValve
                        ? `One-Way Valve Ø ${pkg.dimensions.valveDiameterMm || 22} mm (Posisi ${pkg.dimensions.valveTopOffsetMm || 44} mm dari tepi atas tengah)`
                        : 'Tidak digunakan pada format ini (Opsional sesuai kebutuhan kopi sangrai)'}
                    </td>
                  </tr>
                  <tr className="bg-slate-950/60">
                    <td className="px-3.5 py-2.5 font-semibold text-slate-400">Material Laminasi Rekomendasi</td>
                    <td className="px-3.5 py-2.5 text-slate-200">{pkg.laminationMaterial}</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-400">Spot Finishing &amp; Ornamen</td>
                    <td className="px-3.5 py-2.5 text-slate-200">
                      {pkg.spotFinishing} • Ornamen {ORNAMENT_PRESETS[pkg.ornamentStyle].name}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
