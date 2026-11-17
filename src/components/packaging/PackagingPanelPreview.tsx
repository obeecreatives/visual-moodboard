import React, { useMemo } from 'react';
import { PackagingProject } from '../../types';
import { computeDielineLayout } from '../../utils/packagingCanvasRenderer';
import {
  buildBrandEmblemSvg,
  buildEan13BarcodeSvg,
  buildOriginStampSvg,
  buildOrnamentFrameSvg,
  nextSvgUid,
} from '../../utils/packagingSvgAssets';
import { mixColors } from '../../utils/colorSpecs';

interface PackagingPanelPreviewProps {
  pkg: PackagingProject;
  fontDisplay: string;
  fontBody: string;
  viewScope?: 'full-dieline' | 'front-only' | 'back-only';
  mode?: 'full' | 'background-only';
  showPrintMarks?: boolean;
  compact?: boolean;
  className?: string;
}

export const PackagingPanelPreview: React.FC<PackagingPanelPreviewProps> = ({
  pkg,
  fontDisplay,
  fontBody,
  viewScope = 'full-dieline',
  mode,
  showPrintMarks,
  compact = false,
  className = '',
}) => {
  const effectiveMode = mode ?? pkg.previewMode;
  const isBgOnly = effectiveMode === 'background-only';
  const marksVisible = !isBgOnly && (showPrintMarks ?? pkg.showPrintMarks);

  const layout = useMemo(() => computeDielineLayout(pkg), [pkg]);

  const panels = useMemo(() => {
    if (viewScope === 'front-only') {
      const front = layout.panels.find((p) => p.key === 'front');
      return front ? [front] : [layout.panels[0]];
    }
    if (viewScope === 'back-only') {
      const back = layout.panels.find((p) => p.key === 'back');
      return back ? [back] : [layout.panels[layout.panels.length - 1]];
    }
    return layout.panels;
  }, [layout, viewScope]);

  const originX = panels.length === 1 ? panels[0].xMm : 0;
  const originY = panels.length === 1 ? panels[0].yMm : 0;
  const trimW = panels.length === 1 ? panels[0].wMm : layout.trimWidthMm;
  const trimH = panels.length === 1 ? panels[0].hMm : layout.trimHeightMm;
  const bleedMm = marksVisible ? layout.bleedMm : 0;
  const totalW = trimW + bleedMm * 2;
  const totalH = trimH + bleedMm * 2;

  const { themeColors, brandCopy, imageBindings, ornamentStyle, dimensions, pouchShape, netWeight } = pkg;

  const svgAssets = useMemo(() => {
    if (isBgOnly) return null;
    return {
      ornament: buildOrnamentFrameSvg(
        ornamentStyle,
        themeColors.foilAccent,
        themeColors.textPrimary,
        nextSvgUid('pv-orn')
      ),
      emblem: buildBrandEmblemSvg(
        brandCopy.brandTitle,
        themeColors.foilAccent,
        themeColors.surfaceDark,
        nextSvgUid('pv-emb')
      ),
      stamp: buildOriginStampSvg(
        themeColors.foilAccent,
        themeColors.textPrimary,
        '100% NUSANTARA',
        brandCopy.variantName || 'CRAFT',
        nextSvgUid('pv-stp')
      ),
      barcode: buildEan13BarcodeSvg(brandCopy.ean13Code, nextSvgUid('pv-bar')),
    };
  }, [
    isBgOnly,
    ornamentStyle,
    themeColors.foilAccent,
    themeColors.textPrimary,
    themeColors.surfaceDark,
    brandCopy.brandTitle,
    brandCopy.variantName,
    brandCopy.ean13Code,
  ]);

  const pct = (val: number, total: number) => `${((val / total) * 100).toFixed(3)}%`;

  const foilGradientStyle: React.CSSProperties = {
    background: `linear-gradient(105deg, ${mixColors(themeColors.foilAccent, '#111111', 0.16)} 0%, ${mixColors(
      themeColors.foilAccent,
      '#FFFFFF',
      0.34
    )} 48%, ${themeColors.foilAccent} 100%)`,
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl shadow-inner select-none ${className}`}
      style={{
        aspectRatio: `${totalW} / ${totalH}`,
        backgroundColor: themeColors.canvasBase,
      }}
    >
      {/* Layer 1: Matte Base + Subtle Highlight Gradient across entire bleed */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${themeColors.highlightGrad} 0%, ${themeColors.canvasBase} 78%)`,
          opacity: 0.72,
        }}
      />

      {/* Layer 2+: Panels */}
      {panels.map((panel) => {
        const left = pct(bleedMm + (panel.xMm - originX), totalW);
        const top = pct(bleedMm + (panel.yMm - originY), totalH);
        const width = pct(panel.wMm, totalW);
        const height = pct(panel.hMm, totalH);

        const isWGusset = panel.key === 'w-gusset';
        const isGusset = panel.key === 'gusset-left' || panel.key === 'gusset-right';
        const isFront = panel.key === 'front';
        const isBack = panel.key === 'back';

        return (
          <div
            key={panel.key}
            className="absolute overflow-hidden"
            style={{
              left,
              top,
              width,
              height,
              backgroundColor: isWGusset
                ? mixColors(themeColors.canvasBase, themeColors.surfaceDark, 0.14)
                : 'transparent',
            }}
          >
            {/* Natural Seamless Alpha-Feathered Photos (Active in both Full and Background-Only) */}
            {!isWGusset && imageBindings.topAtmosphereUrl && (
              <div
                className="absolute inset-x-0 top-0 pointer-events-none"
                style={{
                  height: '47%',
                  opacity: imageBindings.topOpacity ?? 0.72,
                  WebkitMaskImage:
                    'linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.65) 40%, rgba(0,0,0,0) 100%)',
                  maskImage:
                    'linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.65) 40%, rgba(0,0,0,0) 100%)',
                }}
              >
                <img
                  src={imageBindings.topAtmosphereUrl}
                  alt="Latar Atas Kemasan"
                  className="h-full w-full object-cover"
                  style={{
                    WebkitMaskImage:
                      'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 9%, rgba(0,0,0,1) 91%, rgba(0,0,0,0) 100%)',
                    maskImage:
                      'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 9%, rgba(0,0,0,1) 91%, rgba(0,0,0,0) 100%)',
                  }}
                />
              </div>
            )}

            {!isWGusset && imageBindings.bottomProductUrl && (
              <div
                className="absolute inset-x-0 pointer-events-none"
                style={{
                  top: '48%',
                  height: '46%',
                  opacity: imageBindings.bottomOpacity ?? 0.88,
                  WebkitMaskImage:
                    'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.32) 28%, rgba(0,0,0,0.88) 72%, rgba(0,0,0,0) 100%)',
                  maskImage:
                    'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.32) 28%, rgba(0,0,0,0.88) 72%, rgba(0,0,0,0) 100%)',
                }}
              >
                <img
                  src={imageBindings.bottomProductUrl}
                  alt="Latar Produk Bawah"
                  className="h-full w-full object-cover"
                  style={{
                    WebkitMaskImage:
                      'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 9%, rgba(0,0,0,1) 91%, rgba(0,0,0,0) 100%)',
                    maskImage:
                      'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 9%, rgba(0,0,0,1) 91%, rgba(0,0,0,0) 100%)',
                  }}
                />
              </div>
            )}

            {(isFront || isBack) && imageBindings.naturalAccentUrl && (
              <div
                className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
                style={{
                  top: '33%',
                  width: '56%',
                  aspectRatio: '1 / 1',
                  opacity: imageBindings.accentOpacity ?? 0.55,
                  WebkitMaskImage:
                    'radial-gradient(circle, rgba(0,0,0,0.92) 15%, rgba(0,0,0,0.45) 56%, rgba(0,0,0,0) 80%)',
                  maskImage:
                    'radial-gradient(circle, rgba(0,0,0,0.92) 15%, rgba(0,0,0,0.45) 56%, rgba(0,0,0,0) 80%)',
                }}
              >
                <img
                  src={imageBindings.naturalAccentUrl}
                  alt="Aksen Natural"
                  className="h-full w-full object-cover rounded-full"
                />
              </div>
            )}

            {/* Plain Metallic Foil Ribbon Band near bottom (Kept plain in Background-Only mode!) */}
            {!isWGusset && (
              <div
                className="absolute inset-x-0 flex items-center justify-center"
                style={{
                  bottom: '6%',
                  height: '5.5%',
                  ...foilGradientStyle,
                  borderTop: '1px solid rgba(255,255,255,0.35)',
                  borderBottom: '1px solid rgba(255,255,255,0.3)',
                }}
              >
                {!isBgOnly && (isFront || isBack) && !compact && (
                  <span
                    className="font-mono font-bold tracking-wider uppercase truncate px-2"
                    style={{
                      color: themeColors.surfaceDark,
                      fontSize: panels.length > 1 ? 'clamp(5px, 0.72vw, 9px)' : 'clamp(8px, 1.15vw, 13px)',
                    }}
                  >
                    {isFront
                      ? `${brandCopy.certifications.split('·')[0].trim()} • NETTO ${netWeight}`
                      : `NETTO ${netWeight} • ${brandCopy.ean13Code}`}
                  </span>
                )}
              </div>
            )}

            {/* FULL ARTWORK CONTENT (Hidden 100% when Background-Only Mode is active!) */}
            {!isBgOnly && svgAssets && isFront && (
              <div className="absolute inset-0 flex flex-col items-center justify-between pointer-events-none px-[8%] pt-[16%] pb-[13%]">
                {/* Ornament Frame Behind Text */}
                <div
                  className="absolute inset-x-[6%] top-[16%] h-[66%] opacity-85 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: svgAssets.ornament }}
                />

                {/* Emblem Crest */}
                <div
                  className="relative z-10 mt-[3%] [&>svg]:w-full [&>svg]:h-full"
                  style={{ width: compact ? '20%' : '22%', aspectRatio: '1 / 1' }}
                  dangerouslySetInnerHTML={{ __html: svgAssets.emblem }}
                />

                {/* Center Brand Copy */}
                <div className="relative z-10 text-center w-full my-auto space-y-[3%]">
                  <div
                    className="font-bold uppercase tracking-[0.18em] truncate"
                    style={{
                      color: themeColors.foilAccent,
                      fontFamily: fontBody,
                      fontSize: compact ? '6px' : panels.length > 1 ? 'clamp(5px, 0.75vw, 10px)' : 'clamp(8px, 1.25vw, 14px)',
                    }}
                  >
                    {brandCopy.brandSubtitle}
                  </div>
                  <div
                    className="font-bold leading-[1.02] tracking-tight break-words"
                    style={{
                      color: themeColors.textPrimary,
                      fontFamily: fontDisplay,
                      fontSize: compact ? '12px' : panels.length > 1 ? 'clamp(10px, 1.85vw, 24px)' : 'clamp(18px, 3vw, 34px)',
                    }}
                  >
                    {brandCopy.brandTitle}
                  </div>
                  <div className="flex justify-center">
                    <span
                      className="inline-block rounded-full px-[8%] py-[2%] font-bold uppercase tracking-wider truncate max-w-[90%]"
                      style={{
                        backgroundColor: themeColors.surfaceDark,
                        color: '#FFFFFF',
                        border: `1px solid ${themeColors.foilAccent}`,
                        fontFamily: fontBody,
                        fontSize: compact ? '5px' : panels.length > 1 ? 'clamp(4.5px, 0.65vw, 9px)' : 'clamp(7px, 1vw, 12px)',
                      }}
                    >
                      {brandCopy.variantName}
                    </span>
                  </div>
                  {!compact && (
                    <>
                      <p
                        className="italic leading-snug line-clamp-2 mx-auto max-w-[92%]"
                        style={{
                          color: themeColors.textSecondary,
                          fontFamily: fontBody,
                          fontSize: panels.length > 1 ? 'clamp(4.5px, 0.68vw, 9px)' : 'clamp(8px, 1.05vw, 13px)',
                        }}
                      >
                        "{brandCopy.tagline}"
                      </p>
                      <p
                        className="font-mono font-semibold truncate"
                        style={{
                          color: themeColors.textPrimary,
                          fontSize: panels.length > 1 ? 'clamp(4px, 0.58vw, 8px)' : 'clamp(7px, 0.9vw, 11px)',
                        }}
                      >
                        {brandCopy.flavorNotes}
                      </p>
                    </>
                  )}
                </div>

                {/* Origin Stamp Bottom-Right */}
                {!compact && (
                  <div
                    className="absolute right-[7%] bottom-[13%] z-10 opacity-90 [&>svg]:w-full [&>svg]:h-full"
                    style={{ width: '21%', aspectRatio: '1 / 1' }}
                    dangerouslySetInnerHTML={{ __html: svgAssets.stamp }}
                  />
                )}
              </div>
            )}

            {/* BACK PANEL FULL ARTWORK */}
            {!isBgOnly && svgAssets && isBack && (
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none px-[10%] pt-[16%] pb-[13%]">
                <div>
                  <div
                    className="font-mono font-bold uppercase tracking-wider"
                    style={{
                      color: themeColors.foilAccent,
                      fontSize: compact ? '5px' : panels.length > 1 ? 'clamp(4.5px, 0.65vw, 8.5px)' : 'clamp(8px, 1.1vw, 12px)',
                    }}
                  >
                    CERITA PRODUK &amp; ASAL
                  </div>
                  <div
                    className="font-bold mt-0.5 truncate"
                    style={{
                      color: themeColors.textPrimary,
                      fontFamily: fontDisplay,
                      fontSize: compact ? '8px' : panels.length > 1 ? 'clamp(7px, 1.05vw, 14px)' : 'clamp(12px, 1.8vw, 20px)',
                    }}
                  >
                    {brandCopy.brandTitle}
                  </div>
                  {!compact && (
                    <p
                      className="mt-1 leading-snug line-clamp-4"
                      style={{
                        color: themeColors.textSecondary,
                        fontFamily: fontBody,
                        fontSize: panels.length > 1 ? 'clamp(4.2px, 0.62vw, 8.5px)' : 'clamp(7.5px, 1vw, 11.5px)',
                      }}
                    >
                      {brandCopy.backStory}
                    </p>
                  )}
                </div>

                {!compact && (
                  <div
                    className="rounded-lg p-[6%] space-y-[4%]"
                    style={{
                      backgroundColor: 'rgba(0,0,0,0.06)',
                      border: `1px solid ${themeColors.foilAccent}`,
                    }}
                  >
                    <div>
                      <div
                        className="font-bold uppercase"
                        style={{
                          color: themeColors.textPrimary,
                          fontSize: panels.length > 1 ? 'clamp(4px, 0.58vw, 8px)' : 'clamp(7px, 0.95vw, 11px)',
                        }}
                      >
                        SARAN PENYAJIAN:
                      </div>
                      <div
                        className="line-clamp-3 leading-tight"
                        style={{
                          color: themeColors.textSecondary,
                          fontSize: panels.length > 1 ? 'clamp(3.8px, 0.54vw, 7.5px)' : 'clamp(6.5px, 0.88vw, 10px)',
                        }}
                      >
                        {brandCopy.servingSuggestion}
                      </div>
                    </div>
                    <div>
                      <div
                        className="font-bold uppercase"
                        style={{
                          color: themeColors.textPrimary,
                          fontSize: panels.length > 1 ? 'clamp(4px, 0.58vw, 8px)' : 'clamp(7px, 0.95vw, 11px)',
                        }}
                      >
                        KOMPOSISI:
                      </div>
                      <div
                        className="line-clamp-2 leading-tight"
                        style={{
                          color: themeColors.textSecondary,
                          fontSize: panels.length > 1 ? 'clamp(3.8px, 0.54vw, 7.5px)' : 'clamp(6.5px, 0.88vw, 10px)',
                        }}
                      >
                        {brandCopy.ingredients}
                      </div>
                    </div>
                  </div>
                )}

                {!compact && (
                  <div className="flex items-end justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div
                        className="font-bold uppercase"
                        style={{
                          color: themeColors.textPrimary,
                          fontSize: panels.length > 1 ? 'clamp(3.8px, 0.52vw, 7px)' : 'clamp(6.5px, 0.85vw, 10px)',
                        }}
                      >
                        DIPRODUKSI OLEH:
                      </div>
                      <div
                        className="line-clamp-2 leading-tight"
                        style={{
                          color: themeColors.textSecondary,
                          fontSize: panels.length > 1 ? 'clamp(3.6px, 0.48vw, 6.8px)' : 'clamp(6px, 0.8vw, 9.5px)',
                        }}
                      >
                        {brandCopy.manufacturer}
                      </div>
                    </div>
                    <div
                      className="shrink-0 [&>svg]:w-full [&>svg]:h-auto shadow-xs rounded-xs overflow-hidden"
                      style={{ width: '42%' }}
                      dangerouslySetInnerHTML={{ __html: svgAssets.barcode }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* GUSSET VERTICAL TYPOGRAPHY */}
            {!isBgOnly && isGusset && !compact && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="-rotate-90 whitespace-nowrap text-center">
                  <div
                    className="font-bold uppercase tracking-widest"
                    style={{
                      color: themeColors.textPrimary,
                      fontFamily: fontDisplay,
                      fontSize: 'clamp(5px, 0.9vw, 11px)',
                    }}
                  >
                    {brandCopy.brandTitle}
                  </div>
                  <div
                    className="font-mono uppercase"
                    style={{
                      color: themeColors.foilAccent,
                      fontSize: 'clamp(4px, 0.62vw, 8px)',
                    }}
                  >
                    {panel.key === 'gusset-left' ? brandCopy.flavorNotes : `NETTO ${netWeight}`}
                  </div>
                </div>
              </div>
            )}

            {/* W-GUSSET BOTTOM LABEL */}
            {!isBgOnly && isWGusset && !compact && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span
                  className="font-mono font-bold uppercase tracking-widest opacity-80"
                  style={{
                    color: themeColors.textSecondary,
                    fontSize: 'clamp(5px, 0.85vw, 11px)',
                  }}
                >
                  LIPATAN ALAS W-GUSSET ({dimensions.widthMm} × {dimensions.gussetMm * 2} mm) • LOT &amp; EXP CODE AREA
                </span>
              </div>
            )}

            {/* PRINT MARKS PER PANEL (Hidden when Print Marks OFF or Background-Only Mode) */}
            {marksVisible && (
              <div className="absolute inset-0 pointer-events-none">
                {/* Fold / Panel Edge Border */}
                <div className="absolute inset-0 border border-dashed border-sky-500/80" />

                {/* 5mm Safe Print Zone */}
                {!isWGusset && (
                  <div
                    className="absolute border border-dashed border-emerald-500/80"
                    style={{
                      left: pct(dimensions.safeMarginMm || 5, panel.wMm),
                      right: pct(dimensions.safeMarginMm || 5, panel.wMm),
                      top: pct(dimensions.safeMarginMm || 5, panel.hMm),
                      bottom: pct(dimensions.safeMarginMm || 5, panel.hMm),
                    }}
                  />
                )}

                {/* Zipper Line & Tear Notch on Front / Back */}
                {(isFront || isBack) && (
                  <>
                    <div
                      className="absolute inset-x-0 border-t-2 border-dashed border-amber-500/90"
                      style={{ top: pct(dimensions.zipperOffsetMm || 30, panel.hMm) }}
                    >
                      {!compact && (
                        <span className="absolute right-1.5 -top-3.5 rounded bg-amber-500/90 px-1 text-[7px] font-mono font-bold text-black">
                          ZIPPER {dimensions.zipperOffsetMm || 30}mm
                        </span>
                      )}
                    </div>
                    {/* Left Tear Notch */}
                    <div
                      className="absolute left-0 w-0 h-0 border-y-[4px] border-y-transparent border-l-[6px] border-l-red-500"
                      style={{ top: pct(Math.max(12, (dimensions.zipperOffsetMm || 30) * 0.55), panel.hMm) }}
                    />
                    {/* Right Tear Notch */}
                    <div
                      className="absolute right-0 w-0 h-0 border-y-[4px] border-y-transparent border-r-[6px] border-r-red-500"
                      style={{ top: pct(Math.max(12, (dimensions.zipperOffsetMm || 30) * 0.55), panel.hMm) }}
                    />
                  </>
                )}

                {/* One-Way Degassing Valve Ø 22mm on Stand-Up Doypack Front Panel */}
                {pouchShape === 'standup-doypack' && isFront && (
                  <div
                    className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center rounded-full border-2 border-dashed border-pink-500 bg-pink-500/10"
                    style={{
                      top: pct(dimensions.valveTopOffsetMm || 44, panel.hMm),
                      width: pct(dimensions.valveDiameterMm || 22, panel.wMm),
                      aspectRatio: '1 / 1',
                    }}
                  >
                    <div className="w-full h-px bg-pink-500/70" />
                    <div className="h-full w-px bg-pink-500/70 absolute" />
                    {!compact && (
                      <span className="absolute -bottom-4 whitespace-nowrap rounded bg-pink-600 px-1 text-[7px] font-mono font-bold text-white">
                        VALVE Ø{dimensions.valveDiameterMm || 22}mm
                      </span>
                    )}
                  </div>
                )}

                {/* W-Gusset Center Fold Line */}
                {isWGusset && (
                  <div className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-sky-400" />
                )}

                {/* Panel Name Label Tag */}
                {!compact && (
                  <span className="absolute top-1 left-1.5 rounded bg-slate-900/75 px-1.5 py-0.5 font-mono text-[8px] font-bold text-sky-300 border border-sky-500/40">
                    {panel.label} ({panel.wMm}×{panel.hMm}mm)
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Outer Trim / Bleed Frame + Crop Marks */}
      {marksVisible && (
        <div
          className="absolute pointer-events-none border-2 border-red-500/85"
          style={{
            left: pct(bleedMm, totalW),
            top: pct(bleedMm, totalH),
            right: pct(bleedMm, totalW),
            bottom: pct(bleedMm, totalH),
          }}
        >
          {!compact && (
            <span className="absolute -top-4 left-0 rounded bg-red-600 px-1.5 py-0.2 font-mono text-[8px] font-bold text-white shadow">
              TRIM + BLEED {dimensions.bleedMm}mm
            </span>
          )}
        </div>
      )}
    </div>
  );
};
