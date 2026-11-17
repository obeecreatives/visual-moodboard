import React, { useEffect, useState } from 'react';
import {
  ActiveTab,
  BriefProject,
  OrnamentStyleId,
  PackagingComparisonSnapshot,
  PackagingProject,
  PouchShapeId,
} from '../../types';
import {
  ORNAMENT_PRESETS,
  POUCH_SHAPE_TEMPLATES,
  createDefaultPackagingProject,
  mapPaletteToPackagingTheme,
} from '../../utils/packagingDefaults';
import { renderDielineToCanvas } from '../../utils/packagingCanvasRenderer';
import { PackagingPanelPreview } from '../packaging/PackagingPanelPreview';
import { ThreeMockupCanvas } from '../mockups/ThreeMockupCanvas';
import { MockupView } from './MockupView';
import {
  Box,
  Sparkles,
  Layers,
  Eye,
  EyeOff,
  Scissors,
  Wand2,
  BookmarkPlus,
  Check,
  ArrowRight,
  Sliders,
  Type,
  Image as ImageIcon,
  Upload,
  Trash2,
  Columns,
  Cuboid,
} from 'lucide-react';
import { normalizeEan13 } from '../../utils/colorSpecs';

interface PackagingStudioViewProps {
  brief: BriefProject;
  onUpdateBrief: (updated: Partial<BriefProject>) => void;
  theme: 'dark' | 'light';
  onSwitchTab?: (tab: ActiveTab) => void;
  onNotify?: (msg: string) => void;
}

export const PackagingStudioView: React.FC<PackagingStudioViewProps> = ({
  brief,
  onUpdateBrief,
  theme,
  onSwitchTab,
  onNotify,
}) => {
  const [studioMode, setStudioMode] = useState<'full-print' | 'classic-17'>('full-print');
  const [editorSection, setEditorSection] = useState<'shape' | 'colors' | 'images' | 'copy'>('shape');
  const [panelScope, setPanelScope] = useState<'front-only' | 'back-only' | 'full-dieline'>('front-only');
  const [textureCanvas, setTextureCanvas] = useState<HTMLCanvasElement | null>(null);
  const [textureVersion, setTextureVersion] = useState(0);

  const pkg = brief.packagingProject || createDefaultPackagingProject(brief);

  const updatePkg = (changes: Partial<PackagingProject>) => {
    const next: PackagingProject = {
      ...pkg,
      ...changes,
    };
    onUpdateBrief({
      packagingProject: next,
    });
  };

  // Re-generate front panel canvas texture for live 3D WebGL preview
  useEffect(() => {
    if (studioMode !== 'full-print') return;
    let cancelled = false;

    const timer = setTimeout(() => {
      renderDielineToCanvas({
        pkg,
        fontDisplay: brief.fontDisplay || 'Space Grotesk',
        fontBody: brief.fontBody || 'Inter',
        scope: 'front-only',
        mode: pkg.previewMode,
        includePrintMarks: false,
        pxPerMm: 5,
      })
        .then((canvas) => {
          if (!cancelled) {
            setTextureCanvas(canvas);
            setTextureVersion((v) => v + 1);
          }
        })
        .catch(() => {});
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pkg, brief.fontDisplay, brief.fontBody, studioMode]);

  const handleSelectShapeTemplate = (shapeId: PouchShapeId) => {
    const tpl = POUCH_SHAPE_TEMPLATES[shapeId];
    updatePkg({
      pouchShape: shapeId,
      dimensions: { ...tpl.defaultDimensions },
      netWeight: tpl.defaultNetWeight,
      laminationMaterial: tpl.laminationDefault,
      spotFinishing: tpl.finishingDefault,
    });
    onNotify?.(`Template bentuk diubah ke ${tpl.name} (${tpl.dimensionsLabel})`);
  };

  const handleSaveSnapshot = () => {
    const snap: PackagingComparisonSnapshot = {
      id: `snap-${Date.now()}`,
      label: `${POUCH_SHAPE_TEMPLATES[pkg.pouchShape].shortName} • ${ORNAMENT_PRESETS[pkg.ornamentStyle].name.split(' ')[0]}`,
      pouchShape: pkg.pouchShape,
      ornamentStyle: pkg.ornamentStyle,
      dimensions: { ...pkg.dimensions },
      netWeight: pkg.netWeight,
      themeColors: { ...pkg.themeColors },
      createdAt: new Date().toISOString(),
    };
    const existing = pkg.comparisonSnapshots || [];
    updatePkg({
      comparisonSnapshots: [snap, ...existing].slice(0, 6),
    });
    onNotify?.('Snapshot desain disimpan ke Galeri Pembanding!');
  };

  const handleApplySnapshot = (snap: PackagingComparisonSnapshot) => {
    updatePkg({
      pouchShape: snap.pouchShape,
      ornamentStyle: snap.ornamentStyle,
      dimensions: { ...snap.dimensions },
      netWeight: snap.netWeight,
      themeColors: { ...snap.themeColors },
    });
    onNotify?.(`Berpindah ke versi: ${snap.label}`);
  };

  const handleUploadLayerPhoto = (
    slot: 'topAtmosphereUrl' | 'bottomProductUrl' | 'naturalAccentUrl',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        updatePkg({
          imageBindings: {
            ...pkg.imageBindings,
            [slot]: ev.target.result as string,
          },
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const activeTemplate = POUCH_SHAPE_TEMPLATES[pkg.pouchShape];

  const comparisonVariants: Array<{
    title: string;
    subtitle: string;
    dimsLabel: string;
    patch: Partial<PackagingProject>;
  }> = [
    {
      title: 'Box Pouch Side-Gusset',
      subtitle: '4 Panel Unwrap (Kiri + Depan + Kanan + Belakang)',
      dimsLabel: '130 × 210 × 70 mm',
      patch: {
        pouchShape: 'box-pouch',
        ornamentStyle: 'heritage-mandala',
        dimensions: { ...POUCH_SHAPE_TEMPLATES['box-pouch'].defaultDimensions },
        netWeight: '250 g',
      },
    },
    {
      title: 'Stand-Up Doypack + Valve',
      subtitle: 'Depan + Belakang + Alas W-Gusset + Katup Ø 22 mm',
      dimsLabel: '150 × 220 + 40 mm',
      patch: {
        pouchShape: 'standup-doypack',
        ornamentStyle: 'botanical-foil',
        dimensions: { ...POUCH_SHAPE_TEMPLATES['standup-doypack'].defaultDimensions },
        netWeight: '200 g',
      },
    },
    {
      title: 'Tall Gusset • Heritage Mandala',
      subtitle: 'Variasi Ornamen 1: Medallion Nusantara',
      dimsLabel: '100 × 240 × 65 mm',
      patch: {
        pouchShape: 'tall-gusset',
        ornamentStyle: 'heritage-mandala',
        dimensions: { ...POUCH_SHAPE_TEMPLATES['tall-gusset'].defaultDimensions },
        netWeight: '150 g',
      },
    },
    {
      title: 'Tall Gusset • Botanical Foil',
      subtitle: 'Variasi Ornamen 2: Bingkai Daun Organik',
      dimsLabel: '100 × 240 × 65 mm',
      patch: {
        pouchShape: 'tall-gusset',
        ornamentStyle: 'botanical-foil',
        dimensions: { ...POUCH_SHAPE_TEMPLATES['tall-gusset'].defaultDimensions },
        netWeight: '150 g',
      },
    },
    {
      title: 'Tall Gusset • Geometric Sash',
      subtitle: 'Variasi Ornamen 3: Sash Diagonal Presisi',
      dimsLabel: '100 × 240 × 65 mm',
      patch: {
        pouchShape: 'tall-gusset',
        ornamentStyle: 'geometric-sash',
        dimensions: { ...POUCH_SHAPE_TEMPLATES['tall-gusset'].defaultDimensions },
        netWeight: '150 g',
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Studio Sub-Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-900 p-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStudioMode('full-print')}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              studioMode === 'full-print'
                ? 'bg-red-600 text-white shadow'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Layers size={14} />
            <span>Studio Kemasan Full-Print &amp; Pembanding</span>
          </button>
          <button
            type="button"
            onClick={() => setStudioMode('classic-17')}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              studioMode === 'classic-17'
                ? 'bg-red-600 text-white shadow'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Cuboid size={14} />
            <span>Katalog 17 Bentuk Mockup (3D &amp; 2D)</span>
          </button>
        </div>

        {onSwitchTab && (
          <button
            type="button"
            onClick={() => onSwitchTab('dieline-studio')}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-900/50 transition"
          >
            <span>Buka Tab 3: Dieline, Kit Elemen &amp; Ekspor Cetak</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>

      {studioMode === 'classic-17' ? (
        <MockupView brief={brief} onUpdateBrief={onUpdateBrief} theme={theme} />
      ) : (
        <>
          {/* Main Interactive Full-Print Studio Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* LEFT EDITOR PANEL (4 Cols) */}
            <div className="xl:col-span-4 rounded-2xl border border-slate-700/80 bg-slate-900 p-4 shadow-sm space-y-4">
              {/* Editor Sub-Tabs */}
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-950 p-1 border border-slate-800">
                {[
                  { id: 'shape' as const, label: 'Bentuk', icon: Box },
                  { id: 'colors' as const, label: 'Warna', icon: Sliders },
                  { id: 'images' as const, label: 'Foto Blend', icon: ImageIcon },
                  { id: 'copy' as const, label: 'Teks/EAN', icon: Type },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setEditorSection(t.id)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-bold transition ${
                        editorSection === t.id
                          ? 'bg-red-600 text-white'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      <Icon size={13} />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* SECTION 1: SHAPE & ORNAMENT & DIMENSIONS */}
              {editorSection === 'shape' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-2">
                      Template Bentuk Standar Industri
                    </label>
                    <div className="space-y-2">
                      {(Object.keys(POUCH_SHAPE_TEMPLATES) as PouchShapeId[]).map((id) => {
                        const tpl = POUCH_SHAPE_TEMPLATES[id];
                        const active = pkg.pouchShape === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => handleSelectShapeTemplate(id)}
                            className={`w-full rounded-xl border p-2.5 text-left transition ${
                              active
                                ? 'border-red-500 bg-red-600/15 text-white'
                                : 'border-slate-800 bg-slate-800/60 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold">{tpl.name}</span>
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-950 text-amber-300 border border-slate-700">
                                {tpl.dimensionsLabel}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-1">{tpl.subtitle}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-2">
                      Gaya Ornamen Vektor Kemasan
                    </label>
                    <div className="space-y-1.5">
                      {(Object.keys(ORNAMENT_PRESETS) as OrnamentStyleId[]).map((ornId) => {
                        const orn = ORNAMENT_PRESETS[ornId];
                        const active = pkg.ornamentStyle === ornId;
                        return (
                          <button
                            key={ornId}
                            type="button"
                            onClick={() => updatePkg({ ornamentStyle: ornId })}
                            className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                              active
                                ? 'border-amber-500 bg-amber-500/15 text-white'
                                : 'border-slate-800 bg-slate-800/60 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold">{orn.name}</span>
                              {active && <Check size={13} className="text-amber-400" />}
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">{orn.description}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dimensions in mm */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2.5">
                    <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                      Dimensi Cetak (mm) &amp; Netto
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400">Lebar Panel (mm)</label>
                        <input
                          type="number"
                          min={60}
                          max={300}
                          value={pkg.dimensions.widthMm}
                          onChange={(e) =>
                            updatePkg({
                              dimensions: { ...pkg.dimensions, widthMm: Number(e.target.value) || 130 },
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400">Tinggi (mm)</label>
                        <input
                          type="number"
                          min={100}
                          max={400}
                          value={pkg.dimensions.heightMm}
                          onChange={(e) =>
                            updatePkg({
                              dimensions: { ...pkg.dimensions, heightMm: Number(e.target.value) || 210 },
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400">
                          {pkg.pouchShape === 'standup-doypack' ? 'Alas W-Gusset (mm)' : 'Side Gusset (mm)'}
                        </label>
                        <input
                          type="number"
                          min={20}
                          max={140}
                          value={pkg.dimensions.gussetMm}
                          onChange={(e) =>
                            updatePkg({
                              dimensions: { ...pkg.dimensions, gussetMm: Number(e.target.value) || 70 },
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400">Berat Bersih (Netto)</label>
                        <input
                          type="text"
                          value={pkg.netWeight}
                          onChange={(e) => updatePkg({ netWeight: e.target.value })}
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 2: COLORS & MOODBOARD BRIDGE */}
              {editorSection === 'colors' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      const mapped = mapPaletteToPackagingTheme(brief.palette);
                      updatePkg({ themeColors: mapped });
                      onNotify?.('Warna diambil ulang dari Palet Moodboard aktif!');
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 py-2 text-xs font-bold text-white hover:bg-red-700 transition"
                  >
                    <Wand2 size={13} />
                    <span>Sinkronkan Ulang dari Moodboard Palette</span>
                  </button>

                  <div className="space-y-2.5">
                    {[
                      { key: 'canvasBase' as const, label: 'Warna Dasar Kemasan (Matte Base)' },
                      { key: 'highlightGrad' as const, label: 'Warna Highlight / Gradasi Halus' },
                      { key: 'foilAccent' as const, label: 'Warna Aksen Foil / Pita Bawah' },
                      { key: 'textPrimary' as const, label: 'Warna Teks Judul Utama' },
                      { key: 'textSecondary' as const, label: 'Warna Teks Deskripsi / Sekunder' },
                      { key: 'surfaceDark' as const, label: 'Warna Badge & Gelap Kontras' },
                    ].map((field) => (
                      <div key={field.key} className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2">
                        <span className="text-[11px] text-slate-300">{field.label}</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={pkg.themeColors[field.key]}
                            onChange={(e) =>
                              updatePkg({
                                themeColors: { ...pkg.themeColors, [field.key]: e.target.value.toUpperCase() },
                              })
                            }
                            className="h-7 w-10 rounded border border-slate-700 bg-slate-900 cursor-pointer"
                          />
                          <span className="font-mono text-[10px] text-slate-400 w-16 text-right">
                            {pkg.themeColors[field.key]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION 3: SEAMLESS PHOTO FEATHERING BINDINGS */}
              {editorSection === 'images' && (
                <div className="space-y-3">
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Foto natural dipadukan dengan <strong>Seamless Alpha Feathering</strong> agar tepi foto meluruh halus ke warna dasar tanpa garis potong horizontal.
                  </p>

                  {[
                    {
                      slot: 'topAtmosphereUrl' as const,
                      opacityKey: 'topOpacity' as const,
                      title: 'Foto Atmosfer Atas (Opsional)',
                      badge: 'Fade Bawah',
                    },
                    {
                      slot: 'bottomProductUrl' as const,
                      opacityKey: 'bottomOpacity' as const,
                      title: 'Foto Produk Bawah',
                      badge: 'Fade Atas-Bawah',
                    },
                    {
                      slot: 'naturalAccentUrl' as const,
                      opacityKey: 'accentOpacity' as const,
                      title: 'Aksen Natural Tengah (Opsional)',
                      badge: 'Radial Feather',
                    },
                  ].map((layer) => {
                    const currentUrl = pkg.imageBindings[layer.slot];
                    const opacityVal = pkg.imageBindings[layer.opacityKey] ?? 0.75;
                    return (
                      <div key={layer.slot} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">{layer.title}</span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-mono text-sky-300 border border-slate-700">
                            {layer.badge}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {currentUrl ? (
                            <div className="relative h-12 w-12 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                              <img src={currentUrl} alt={layer.title} className="h-full w-full object-cover" />
                              <button
                                type="button"
                                onClick={() =>
                                  updatePkg({
                                    imageBindings: { ...pkg.imageBindings, [layer.slot]: null },
                                  })
                                }
                                className="absolute top-0.5 right-0.5 rounded bg-black/80 p-0.5 text-red-400 hover:text-white"
                                title="Lepas foto"
                              >
                                <Trash2 size={10} />
                              </button>
                            </div>
                          ) : (
                            <div className="h-12 w-12 rounded-lg border border-dashed border-slate-700 bg-slate-900 flex items-center justify-center text-[9px] text-slate-500 shrink-0">
                              Kosong
                            </div>
                          )}

                          <label className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 py-2 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer transition">
                            <Upload size={12} className="text-red-400" />
                            <span>Unggah Foto</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleUploadLayerPhoto(layer.slot, e)}
                              className="hidden"
                            />
                          </label>
                        </div>

                        {/* Quick Pick from Moodboard */}
                        {(brief.refImages || []).length > 0 && (
                          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                            <span className="text-[9px] text-slate-500 shrink-0">Moodboard:</span>
                            {brief.refImages.map((refUrl, rIdx) => (
                              <button
                                key={rIdx}
                                type="button"
                                onClick={() =>
                                  updatePkg({
                                    imageBindings: { ...pkg.imageBindings, [layer.slot]: refUrl },
                                  })
                                }
                                className={`h-8 w-8 rounded-md overflow-hidden border-2 shrink-0 transition ${
                                  currentUrl === refUrl ? 'border-red-500 scale-105' : 'border-slate-700 opacity-75 hover:opacity-100'
                                }`}
                              >
                                <img src={refUrl} alt={`Ref ${rIdx}`} className="h-full w-full object-cover" />
                              </button>
                            ))}
                          </div>
                        )}

                        <div>
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>Intensitas Blend</span>
                            <span className="font-mono">{Math.round(opacityVal * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0.15}
                            max={1}
                            step={0.05}
                            value={opacityVal}
                            onChange={(e) =>
                              updatePkg({
                                imageBindings: {
                                  ...pkg.imageBindings,
                                  [layer.opacityKey]: parseFloat(e.target.value),
                                },
                              })
                            }
                            className="w-full accent-red-500"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* SECTION 4: BRAND COPY & EAN-13 */}
              {editorSection === 'copy' && (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  {[
                    { key: 'brandTitle' as const, label: 'Judul Merek (Depan)' },
                    { key: 'brandSubtitle' as const, label: 'Sub-Judul Kategori' },
                    { key: 'variantName' as const, label: 'Varian Produk (Badge)' },
                    { key: 'tagline' as const, label: 'Tagline Utama' },
                    { key: 'flavorNotes' as const, label: 'Catatan Rasa / Highlight' },
                    { key: 'certifications' as const, label: 'Baris Sertifikasi (Halal / P-IRT)' },
                  ].map((f) => (
                    <div key={f.key}>
                      <label className="block text-[10px] text-slate-400 mb-0.5">{f.label}</label>
                      <input
                        type="text"
                        value={pkg.brandCopy[f.key]}
                        onChange={(e) =>
                          updatePkg({ brandCopy: { ...pkg.brandCopy, [f.key]: e.target.value } })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-red-500 focus:outline-none"
                      />
                    </div>
                  ))}

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Cerita Produk (Panel Belakang)</label>
                    <textarea
                      rows={3}
                      value={pkg.brandCopy.backStory}
                      onChange={(e) =>
                        updatePkg({ brandCopy: { ...pkg.brandCopy, backStory: e.target.value } })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Saran Penyajian</label>
                    <textarea
                      rows={2}
                      value={pkg.brandCopy.servingSuggestion}
                      onChange={(e) =>
                        updatePkg({
                          brandCopy: { ...pkg.brandCopy, servingSuggestion: e.target.value },
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Komposisi Bahan</label>
                    <input
                      type="text"
                      value={pkg.brandCopy.ingredients}
                      onChange={(e) =>
                        updatePkg({ brandCopy: { ...pkg.brandCopy, ingredients: e.target.value } })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Produsen &amp; Lokasi</label>
                    <input
                      type="text"
                      value={pkg.brandCopy.manufacturer}
                      onChange={(e) =>
                        updatePkg({ brandCopy: { ...pkg.brandCopy, manufacturer: e.target.value } })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Kode Barcode EAN-13 (Auto Checksum)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={13}
                        value={pkg.brandCopy.ean13Code}
                        onChange={(e) =>
                          updatePkg({
                            brandCopy: { ...pkg.brandCopy, ean13Code: e.target.value.replace(/\D/g, '') },
                          })
                        }
                        onBlur={() =>
                          updatePkg({
                            brandCopy: {
                              ...pkg.brandCopy,
                              ean13Code: normalizeEan13(pkg.brandCopy.ean13Code),
                            },
                          })
                        }
                        className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-white focus:border-red-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updatePkg({
                            brandCopy: {
                              ...pkg.brandCopy,
                              ean13Code: normalizeEan13(pkg.brandCopy.ean13Code),
                            },
                          })
                        }
                        className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-[10px] font-bold text-slate-200 hover:bg-slate-700"
                      >
                        Validasi
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* CENTER/RIGHT STAGE: LIVE FULL-PRINT CANVAS + 3D MOCKUP PREVIEW (8 Cols) */}
            <div className="xl:col-span-8 space-y-4">
              {/* Preview Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-700/80 bg-slate-900 px-4 py-3">
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'front-only' as const, label: 'Panel Depan' },
                    { id: 'back-only' as const, label: 'Panel Belakang' },
                    { id: 'full-dieline' as const, label: 'Full Unwrap' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setPanelScope(s.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                        panelScope === s.id
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Preview Mode: Desain Lengkap vs Background Saja */}
                  <div className="flex rounded-xl border border-slate-700 bg-slate-950 p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => updatePkg({ previewMode: 'full' })}
                      className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                        pkg.previewMode === 'full' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Eye size={12} />
                      <span>Desain Lengkap</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePkg({ previewMode: 'background-only' })}
                      className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                        pkg.previewMode === 'background-only'
                          ? 'bg-amber-500 text-black'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <EyeOff size={12} />
                      <span>Background Saja</span>
                    </button>
                  </div>

                  {/* Bleed & Print Marks ON/OFF */}
                  <button
                    type="button"
                    onClick={() => updatePkg({ showPrintMarks: !pkg.showPrintMarks })}
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition ${
                      pkg.showPrintMarks
                        ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Scissors size={12} />
                    <span>Bleed &amp; Print Marks: {pkg.showPrintMarks ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              </div>

              {/* Dual Live Stage: Left Interactive Canvas, Right Live 3D Mockup */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                {/* 2D Interactive Print Canvas */}
                <div className="rounded-2xl border border-slate-700/80 bg-slate-900 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Sparkles size={13} className="text-red-400" />
                      <span>Kanvas Desain Kemasan ({activeTemplate.shortName})</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {pkg.dimensions.widthMm}×{pkg.dimensions.heightMm}×{pkg.dimensions.gussetMm}mm
                    </span>
                  </div>

                  <div className="flex items-center justify-center rounded-xl bg-slate-950/90 p-4 border border-slate-800 min-h-[380px]">
                    <div className={panelScope === 'full-dieline' ? 'w-full' : 'w-full max-w-[280px]'}>
                      <PackagingPanelPreview
                        pkg={pkg}
                        fontDisplay={brief.fontDisplay || 'Space Grotesk'}
                        fontBody={brief.fontBody || 'Inter'}
                        viewScope={panelScope}
                      />
                    </div>
                  </div>
                </div>

                {/* Live 3D WebGL Preview */}
                <div className="space-y-2">
                  <ThreeMockupCanvas
                    config={{
                      ...brief.mockupConfig,
                      shape: activeTemplate.mapped3DShape,
                      color: pkg.themeColors.canvasBase,
                      prodName: pkg.brandCopy.brandTitle,
                      prodTag: pkg.brandCopy.tagline,
                    }}
                    onUpdateConfig={(upd) =>
                      onUpdateBrief({
                        mockupConfig: { ...brief.mockupConfig, ...upd },
                      })
                    }
                    brandName={pkg.brandCopy.brandTitle}
                    theme={theme}
                    customTextureCanvas={textureCanvas}
                    customTextureVersion={textureVersion}
                    heightClass="h-[440px]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* GALERI PEMBANDING BENTUK KEMASAN & VARIASI ORNAMEN */}
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white font-display flex items-center gap-2">
                  <Columns size={16} className="text-red-400" />
                  <span>Galeri Pembanding Bentuk Kemasan &amp; Variasi Ornamen</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Bandingkan Box Pouch, Stand-Up Doypack (+ Katup Ø 22 mm), dan 3 gaya ornamen Tall Gusset Bag secara berdampingan tanpa menimpa versi sebelumnya.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveSnapshot}
                className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500 hover:text-black transition"
              >
                <BookmarkPlus size={14} />
                <span>Simpan Versi Aktif ke Pembanding</span>
              </button>
            </div>

            {/* 5 Built-In Industrial Comparison Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {comparisonVariants.map((variant, idx) => {
                const variantPkg: PackagingProject = {
                  ...pkg,
                  ...variant.patch,
                };
                const isSelected =
                  pkg.pouchShape === variant.patch.pouchShape &&
                  pkg.ornamentStyle === variant.patch.ornamentStyle;

                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border p-3 flex flex-col justify-between transition ${
                      isSelected
                        ? 'border-red-500 bg-red-950/20 shadow-lg'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 border border-slate-700">
                          {variant.dimsLabel}
                        </span>
                        {isSelected && (
                          <span className="text-[9px] font-bold text-emerald-400">✓ Aktif</span>
                        )}
                      </div>

                      <div className="mx-auto max-w-[130px] mb-2.5">
                        <PackagingPanelPreview
                          pkg={variantPkg}
                          fontDisplay={brief.fontDisplay || 'Space Grotesk'}
                          fontBody={brief.fontBody || 'Inter'}
                          viewScope="front-only"
                          mode="full"
                          showPrintMarks={variant.patch.pouchShape === 'standup-doypack'}
                          compact
                        />
                      </div>

                      <h4 className="text-xs font-bold text-white leading-tight">{variant.title}</h4>
                      <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{variant.subtitle}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        updatePkg(variant.patch);
                        onNotify?.(`Berpindah ke ${variant.title} (${variant.dimsLabel})`);
                      }}
                      className={`mt-3 w-full rounded-xl py-1.5 text-[11px] font-bold transition ${
                        isSelected
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {isSelected ? 'Sedang Diedit' : 'Bandingkan / Aktifkan'}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Saved User Snapshots */}
            {(pkg.comparisonSnapshots || []).length > 0 && (
              <div className="pt-3 border-t border-slate-800">
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-2">
                  Snapshot Tersimpan Proyek ({pkg.comparisonSnapshots?.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {pkg.comparisonSnapshots?.map((snap) => (
                    <button
                      key={snap.id}
                      type="button"
                      onClick={() => handleApplySnapshot(snap)}
                      className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs text-slate-200 hover:border-red-500 transition"
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-white/20"
                        style={{ backgroundColor: snap.themeColors.canvasBase }}
                      />
                      <span className="font-semibold">{snap.label}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        ({snap.dimensions.widthMm}×{snap.dimensions.heightMm})
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
