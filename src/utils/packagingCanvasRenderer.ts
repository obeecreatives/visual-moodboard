import { PackagingProject } from '../types';
import { encodeEan13Bars, mixColors } from './colorSpecs';
import {
  buildBrandEmblemSvg,
  buildOriginStampSvg,
  buildOrnamentFrameSvg,
  nextSvgUid,
} from './packagingSvgAssets';

export type DielineExportScope = 'full-sheet' | 'front-only' | 'back-only';
export type DielineRenderMode = 'full' | 'background-only';

interface PanelRectMm {
  key: 'gusset-left' | 'front' | 'gusset-right' | 'back' | 'w-gusset';
  label: string;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
}

export interface ComputedDielineLayout {
  trimWidthMm: number;
  trimHeightMm: number;
  bleedMm: number;
  totalWidthMm: number;
  totalHeightMm: number;
  panels: PanelRectMm[];
}

export function computeDielineLayout(pkg: PackagingProject): ComputedDielineLayout {
  const { pouchShape, dimensions } = pkg;
  const w = Math.max(60, dimensions.widthMm || 130);
  const h = Math.max(100, dimensions.heightMm || 210);
  const g = Math.max(20, dimensions.gussetMm || 70);
  const bleedMm = Math.max(0, dimensions.bleedMm ?? 3);

  if (pouchShape === 'standup-doypack') {
    const gussetUnfoldH = Math.max(40, g * 2); // W-gusset bottom fold height
    const trimWidthMm = w * 2;
    const trimHeightMm = h + gussetUnfoldH;
    return {
      trimWidthMm,
      trimHeightMm,
      bleedMm,
      totalWidthMm: trimWidthMm + bleedMm * 2,
      totalHeightMm: trimHeightMm + bleedMm * 2,
      panels: [
        { key: 'front', label: 'PANEL DEPAN', xMm: 0, yMm: 0, wMm: w, hMm: h },
        { key: 'back', label: 'PANEL BELAKANG', xMm: w, yMm: 0, wMm: w, hMm: h },
        {
          key: 'w-gusset',
          label: 'LIPATAN ALAS W-GUSSET',
          xMm: 0,
          yMm: h,
          wMm: trimWidthMm,
          hMm: gussetUnfoldH,
        },
      ],
    };
  }

  // box-pouch or tall-gusset: 4 horizontal unwrap panels
  const trimWidthMm = g + w + g + w;
  const trimHeightMm = h;
  return {
    trimWidthMm,
    trimHeightMm,
    bleedMm,
    totalWidthMm: trimWidthMm + bleedMm * 2,
    totalHeightMm: trimHeightMm + bleedMm * 2,
    panels: [
      { key: 'gusset-left', label: 'GUSSET KIRI', xMm: 0, yMm: 0, wMm: g, hMm: h },
      { key: 'front', label: 'PANEL DEPAN', xMm: g, yMm: 0, wMm: w, hMm: h },
      { key: 'gusset-right', label: 'GUSSET KANAN', xMm: g + w, yMm: 0, wMm: g, hMm: h },
      { key: 'back', label: 'PANEL BELAKANG', xMm: g + w + g, yMm: 0, wMm: w, hMm: h },
    ],
  };
}

function loadImageSafe(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function svgToImage(svgStr: string): Promise<HTMLImageElement | null> {
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImageSafe(url);
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Draw image with seamless alpha feathering via offscreen canvas + destination-in gradient mask
 * Eliminates any horizontal/vertical hard edges when blending moodboard photography onto matte base.
 */
function drawFeatheredPhoto(
  targetCtx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  direction: 'fade-bottom' | 'fade-top' | 'radial',
  opacity: number
): void {
  if (dw <= 2 || dh <= 2) return;
  const off = document.createElement('canvas');
  off.width = Math.ceil(dw);
  off.height = Math.ceil(dh);
  const octx = off.getContext('2d');
  if (!octx) return;

  // Cover-fit image into offscreen rect
  const imgRatio = img.width / Math.max(1, img.height);
  const boxRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }

  octx.drawImage(img, sx, sy, sw, sh, 0, 0, off.width, off.height);

  // 1. Primary directional alpha mask using destination-in
  octx.globalCompositeOperation = 'destination-in';
  if (direction === 'fade-bottom') {
    const g = octx.createLinearGradient(0, 0, 0, off.height);
    g.addColorStop(0, 'rgba(0,0,0,0.92)');
    g.addColorStop(0.35, 'rgba(0,0,0,0.68)');
    g.addColorStop(0.74, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.fillRect(0, 0, off.width, off.height);
  } else if (direction === 'fade-top') {
    const g = octx.createLinearGradient(0, 0, 0, off.height);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.28, 'rgba(0,0,0,0.28)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.78)');
    g.addColorStop(0.92, 'rgba(0,0,0,0.95)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.fillRect(0, 0, off.width, off.height);
  } else {
    const cx = off.width / 2;
    const cy = off.height / 2;
    const r = Math.min(off.width, off.height) * 0.5;
    const g = octx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    g.addColorStop(0, 'rgba(0,0,0,0.92)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.52)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.fillRect(0, 0, off.width, off.height);
  }

  // 2. Soft horizontal edge feathering so adjacent panel seams never show sharp vertical lines
  const sideGrad = octx.createLinearGradient(0, 0, off.width, 0);
  sideGrad.addColorStop(0, 'rgba(0,0,0,0)');
  sideGrad.addColorStop(0.09, 'rgba(0,0,0,1)');
  sideGrad.addColorStop(0.91, 'rgba(0,0,0,1)');
  sideGrad.addColorStop(1, 'rgba(0,0,0,0)');
  octx.fillStyle = sideGrad;
  octx.fillRect(0, 0, off.width, off.height);

  targetCtx.save();
  targetCtx.globalAlpha = Math.max(0.05, Math.min(1, opacity));
  targetCtx.drawImage(off, dx, dy, dw, dh);
  targetCtx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 6
): string[] {
  const words = (text || '').split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawEan13OnCanvas(
  ctx: CanvasRenderingContext2D,
  rawCode: string,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const { modules, firstDigit, leftDigits, rightDigits } = encodeEan13Bars(rawCode);
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, w * 0.03);
  ctx.fill();

  const padX = w * 0.09;
  const barW = (w - padX * 2) / modules.length;
  const barTop = y + h * 0.1;
  const regH = h * 0.62;
  const guardH = h * 0.7;

  ctx.fillStyle = '#111827';
  for (let i = 0; i < modules.length; i++) {
    if (modules[i] === '1') {
      const isGuard = i < 3 || (i >= 45 && i < 50) || i >= 92;
      ctx.fillRect(x + padX + i * barW, barTop, Math.ceil(barW * 1.02), isGuard ? guardH : regH);
    }
  }

  ctx.font = `bold ${Math.round(h * 0.14)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(firstDigit, x + padX * 0.52, y + h * 0.9);
  ctx.fillText(leftDigits, x + w * 0.34, y + h * 0.9);
  ctx.fillText(rightDigits, x + w * 0.72, y + h * 0.9);
  ctx.restore();
}

export interface RenderDielineOptions {
  pkg: PackagingProject;
  fontDisplay: string;
  fontBody: string;
  scope: DielineExportScope;
  mode: DielineRenderMode;
  includePrintMarks?: boolean;
  pxPerMm?: number;
}

export async function renderDielineToCanvas(opts: RenderDielineOptions): Promise<HTMLCanvasElement> {
  const {
    pkg,
    fontDisplay,
    fontBody,
    scope,
    mode,
    pxPerMm = 7,
  } = opts;

  const isBgOnly = mode === 'background-only';
  const showMarks = !isBgOnly && (opts.includePrintMarks ?? pkg.showPrintMarks);

  const layout = computeDielineLayout(pkg);
  const bleedPx = showMarks ? layout.bleedMm * pxPerMm : 0;

  let targetPanels = layout.panels;
  let cropXMm = 0;
  let cropYMm = 0;
  let canvasTrimWMm = layout.trimWidthMm;
  let canvasTrimHMm = layout.trimHeightMm;

  if (scope === 'front-only') {
    const front = layout.panels.find((p) => p.key === 'front') || layout.panels[0];
    cropXMm = front.xMm;
    cropYMm = front.yMm;
    canvasTrimWMm = front.wMm;
    canvasTrimHMm = front.hMm;
    targetPanels = [front];
  } else if (scope === 'back-only') {
    const back = layout.panels.find((p) => p.key === 'back') || layout.panels[layout.panels.length - 1];
    cropXMm = back.xMm;
    cropYMm = back.yMm;
    canvasTrimWMm = back.wMm;
    canvasTrimHMm = back.hMm;
    targetPanels = [back];
  }

  const trimW = Math.round(canvasTrimWMm * pxPerMm);
  const trimH = Math.round(canvasTrimHMm * pxPerMm);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(trimW + bleedPx * 2);
  canvas.height = Math.round(trimH + bleedPx * 2);

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const { themeColors, brandCopy, imageBindings, dimensions, pouchShape, ornamentStyle, netWeight } = pkg;

  // Load images in parallel
  const [topImg, botImg, accImg, ornamentImg, emblemImg, stampImg] = await Promise.all([
    loadImageSafe(imageBindings.topAtmosphereUrl),
    loadImageSafe(imageBindings.bottomProductUrl),
    loadImageSafe(imageBindings.naturalAccentUrl),
    isBgOnly
      ? Promise.resolve(null)
      : svgToImage(
          buildOrnamentFrameSvg(
            ornamentStyle,
            themeColors.foilAccent,
            themeColors.textPrimary,
            nextSvgUid('orn')
          )
        ),
    isBgOnly
      ? Promise.resolve(null)
      : svgToImage(
          buildBrandEmblemSvg(
            brandCopy.brandTitle,
            themeColors.foilAccent,
            themeColors.surfaceDark,
            nextSvgUid('emb')
          )
        ),
    isBgOnly
      ? Promise.resolve(null)
      : svgToImage(
          buildOriginStampSvg(
            themeColors.foilAccent,
            themeColors.textPrimary,
            '100% NUSANTARA',
            brandCopy.variantName || 'CRAFT',
            nextSvgUid('stp')
          )
        ),
  ]);

  // 1. LAYER 1: Base Matte Color + Subtle Radial/Vertical Highlight (Covers full bleed area)
  ctx.fillStyle = themeColors.canvasBase;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const grad = ctx.createRadialGradient(
    canvas.width * 0.5,
    canvas.height * 0.42,
    canvas.width * 0.05,
    canvas.width * 0.5,
    canvas.height * 0.5,
    Math.max(canvas.width, canvas.height) * 0.72
  );
  grad.addColorStop(0, themeColors.highlightGrad);
  grad.addColorStop(1, themeColors.canvasBase);
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();

  // Helper to convert mm coordinate relative to cropped canvas
  const toX = (mm: number) => bleedPx + (mm - cropXMm) * pxPerMm;
  const toY = (mm: number) => bleedPx + (mm - cropYMm) * pxPerMm;

  // 2. LAYER 2 & 3 & 4: Render Seamless Alpha-Feathered Photos and Plain Foil Ribbon per Panel
  for (const panel of targetPanels) {
    const px = toX(panel.xMm);
    const py = toY(panel.yMm);
    const pw = panel.wMm * pxPerMm;
    const ph = panel.hMm * pxPerMm;

    if (panel.key === 'w-gusset') {
      // Subtle darker shade for W-gusset fold bottom
      ctx.save();
      ctx.fillStyle = mixColors(themeColors.canvasBase, themeColors.surfaceDark, 0.14);
      ctx.fillRect(px, py, pw, ph);
      ctx.restore();
      continue;
    }

    // Top Atmosphere Photo (Feathered bottom edge)
    if (topImg) {
      drawFeatheredPhoto(
        ctx,
        topImg,
        px,
        py,
        pw,
        ph * 0.46,
        'fade-bottom',
        imageBindings.topOpacity ?? 0.72
      );
    }

    // Bottom Product Photo (Feathered top & bottom edge)
    if (botImg) {
      drawFeatheredPhoto(
        ctx,
        botImg,
        px,
        py + ph * 0.48,
        pw,
        ph * 0.46,
        'fade-top',
        imageBindings.bottomOpacity ?? 0.88
      );
    }

    // Natural Accent Photo (Radial feathered blend)
    if (accImg && (panel.key === 'front' || panel.key === 'back')) {
      const size = Math.min(pw, ph) * 0.52;
      drawFeatheredPhoto(
        ctx,
        accImg,
        px + (pw - size) / 2,
        py + ph * 0.34,
        size,
        size,
        'radial',
        imageBindings.accentOpacity ?? 0.55
      );
    }

    // Plain Foil Ribbon Band near Bottom (always present, plain in Background-Only mode!)
    const ribbonH = ph * 0.055;
    const ribbonY = py + ph - ph * 0.115;
    const foilGrad = ctx.createLinearGradient(px, ribbonY, px + pw, ribbonY + ribbonH);
    foilGrad.addColorStop(0, mixColors(themeColors.foilAccent, '#111111', 0.18));
    foilGrad.addColorStop(0.45, mixColors(themeColors.foilAccent, '#FFFFFF', 0.28));
    foilGrad.addColorStop(1, themeColors.foilAccent);

    ctx.save();
    ctx.fillStyle = foilGrad;
    ctx.fillRect(px, ribbonY, pw, ribbonH);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(px, ribbonY, pw, Math.max(1.5, pxPerMm * 0.25));
    ctx.fillRect(px, ribbonY + ribbonH - Math.max(1.5, pxPerMm * 0.25), pw, Math.max(1.5, pxPerMm * 0.25));
    ctx.restore();
  }

  // If Background-Only Mode -> STOP HERE (100% pure canvas without text, emblems, barcodes, valve circle, or marks!)
  if (isBgOnly) {
    return canvas;
  }

  // 3. LAYER 5: Full Artwork Typography, Ornaments, Badges, Barcodes per Panel
  for (const panel of targetPanels) {
    const px = toX(panel.xMm);
    const py = toY(panel.yMm);
    const pw = panel.wMm * pxPerMm;
    const ph = panel.hMm * pxPerMm;
    const cx = px + pw / 2;

    if (panel.key === 'front') {
      // Ornament Frame
      if (ornamentImg) {
        const ornW = pw * 0.88;
        const ornH = (ornamentImg.height / Math.max(1, ornamentImg.width)) * ornW;
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.drawImage(ornamentImg, cx - ornW / 2, py + ph * 0.17, ornW, Math.min(ornH, ph * 0.66));
        ctx.restore();
      }

      // Emblem Crest Top
      if (emblemImg) {
        const embS = Math.min(pw, ph) * 0.16;
        ctx.drawImage(emblemImg, cx - embS / 2, py + ph * 0.21, embS, embS);
      }

      // Subtitle above brand
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = themeColors.foilAccent;
      ctx.font = `bold ${Math.round(pw * 0.036)}px "${fontBody}", sans-serif`;
      ctx.fillText(brandCopy.brandSubtitle.toUpperCase(), cx, py + ph * 0.42);

      // Brand Title
      ctx.fillStyle = themeColors.textPrimary;
      const titleSize = Math.round(pw * 0.105);
      ctx.font = `bold ${titleSize}px "${fontDisplay}", sans-serif`;
      const titleLines = wrapLines(ctx, brandCopy.brandTitle, pw * 0.8, 2);
      titleLines.forEach((line, idx) => {
        ctx.fillText(line, cx, py + ph * 0.495 + idx * titleSize * 1.08);
      });

      // Variant Pill Badge
      const pillY = py + ph * (titleLines.length > 1 ? 0.615 : 0.565);
      const pillW = pw * 0.64;
      const pillH = ph * 0.042;
      ctx.fillStyle = themeColors.surfaceDark;
      ctx.beginPath();
      ctx.roundRect(cx - pillW / 2, pillY, pillW, pillH, pillH / 2);
      ctx.fill();
      ctx.strokeStyle = themeColors.foilAccent;
      ctx.lineWidth = Math.max(1.5, pxPerMm * 0.22);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold ${Math.round(pw * 0.034)}px "${fontBody}", sans-serif`;
      ctx.fillText(brandCopy.variantName.toUpperCase(), cx, pillY + pillH * 0.65);

      // Tagline & Flavor Notes
      ctx.fillStyle = themeColors.textSecondary;
      ctx.font = `italic ${Math.round(pw * 0.034)}px "${fontBody}", sans-serif`;
      const tagLines = wrapLines(ctx, `"${brandCopy.tagline}"`, pw * 0.78, 2);
      tagLines.forEach((line, idx) => {
        ctx.fillText(line, cx, pillY + pillH + ph * 0.036 + idx * pw * 0.045);
      });

      // Flavor Notes
      ctx.fillStyle = themeColors.textPrimary;
      ctx.font = `600 ${Math.round(pw * 0.029)}px "JetBrains Mono", monospace`;
      ctx.fillText(brandCopy.flavorNotes, cx, py + ph * 0.745);

      // Stamp Bottom Right
      if (stampImg) {
        const stS = pw * 0.21;
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.drawImage(stampImg, px + pw - stS - pw * 0.07, py + ph * 0.72, stS, stS);
        ctx.restore();
      }

      // Foil Ribbon Label + Net Weight
      const ribbonY = py + ph - ph * 0.115;
      const ribbonH = ph * 0.055;
      ctx.fillStyle = themeColors.surfaceDark;
      ctx.font = `bold ${Math.round(pw * 0.033)}px "JetBrains Mono", monospace`;
      ctx.fillText(
        `${brandCopy.certifications.split('·')[0].trim()}  •  NETTO ${netWeight.toUpperCase()}`,
        cx,
        ribbonY + ribbonH * 0.64
      );
      ctx.restore();
    } else if (panel.key === 'back') {
      ctx.save();
      const padX = pw * 0.1;
      const textW = pw - padX * 2;
      let curY = py + ph * 0.19;

      // Top Header
      ctx.fillStyle = themeColors.foilAccent;
      ctx.font = `bold ${Math.round(pw * 0.036)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText('CERITA PRODUK & ASAL', padX, curY);
      curY += ph * 0.03;

      ctx.fillStyle = themeColors.textPrimary;
      ctx.font = `bold ${Math.round(pw * 0.055)}px "${fontDisplay}", sans-serif`;
      ctx.fillText(brandCopy.brandTitle, padX, curY);
      curY += ph * 0.035;

      // Story Paragraph
      ctx.fillStyle = themeColors.textSecondary;
      ctx.font = `${Math.round(pw * 0.031)}px "${fontBody}", sans-serif`;
      const storyLines = wrapLines(ctx, brandCopy.backStory, textW, 5);
      storyLines.forEach((l) => {
        ctx.fillText(l, padX, curY);
        curY += ph * 0.025;
      });

      curY += ph * 0.025;
      // Box for Serving Suggestion & Ingredients
      const boxH = ph * 0.22;
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.beginPath();
      ctx.roundRect(padX, curY, textW, boxH, pxPerMm * 2);
      ctx.fill();
      ctx.strokeStyle = themeColors.foilAccent;
      ctx.lineWidth = Math.max(1, pxPerMm * 0.2);
      ctx.stroke();

      let boxY = curY + ph * 0.034;
      ctx.fillStyle = themeColors.textPrimary;
      ctx.font = `bold ${Math.round(pw * 0.031)}px "${fontBody}", sans-serif`;
      ctx.fillText('SARAN PENYAJIAN:', padX + pxPerMm * 3, boxY);
      boxY += ph * 0.024;
      ctx.fillStyle = themeColors.textSecondary;
      ctx.font = `${Math.round(pw * 0.028)}px "${fontBody}", sans-serif`;
      wrapLines(ctx, brandCopy.servingSuggestion, textW - pxPerMm * 6, 3).forEach((l) => {
        ctx.fillText(l, padX + pxPerMm * 3, boxY);
        boxY += ph * 0.022;
      });

      boxY += ph * 0.015;
      ctx.fillStyle = themeColors.textPrimary;
      ctx.font = `bold ${Math.round(pw * 0.031)}px "${fontBody}", sans-serif`;
      ctx.fillText('KOMPOSISI:', padX + pxPerMm * 3, boxY);
      boxY += ph * 0.024;
      ctx.fillStyle = themeColors.textSecondary;
      ctx.font = `${Math.round(pw * 0.028)}px "${fontBody}", sans-serif`;
      wrapLines(ctx, brandCopy.ingredients, textW - pxPerMm * 6, 2).forEach((l) => {
        ctx.fillText(l, padX + pxPerMm * 3, boxY);
        boxY += ph * 0.022;
      });

      // Manufacturer & Legal Info
      const footerY = py + ph * 0.715;
      ctx.fillStyle = themeColors.textPrimary;
      ctx.font = `bold ${Math.round(pw * 0.028)}px "${fontBody}", sans-serif`;
      ctx.fillText('DIPRODUKSI OLEH:', padX, footerY);
      ctx.fillStyle = themeColors.textSecondary;
      ctx.font = `${Math.round(pw * 0.027)}px "${fontBody}", sans-serif`;
      wrapLines(ctx, brandCopy.manufacturer, textW * 0.55, 2).forEach((l, i) => {
        ctx.fillText(l, padX, footerY + ph * 0.024 + i * ph * 0.021);
      });

      ctx.fillStyle = themeColors.foilAccent;
      ctx.font = `bold ${Math.round(pw * 0.024)}px "JetBrains Mono", monospace`;
      ctx.fillText(brandCopy.certifications, padX, py + ph * 0.835);

      // EAN-13 Barcode on Back Panel Bottom-Right
      const barW = pw * 0.42;
      const barH = barW * 0.44;
      drawEan13OnCanvas(ctx, brandCopy.ean13Code, px + pw - padX - barW, py + ph * 0.72, barW, barH);

      // Ribbon Bar Text on Back Panel
      const ribbonY = py + ph - ph * 0.115;
      const ribbonH = ph * 0.055;
      ctx.textAlign = 'center';
      ctx.fillStyle = themeColors.surfaceDark;
      ctx.font = `bold ${Math.round(pw * 0.028)}px "JetBrains Mono", monospace`;
      ctx.fillText(`NETTO ${netWeight.toUpperCase()} • KODE ${brandCopy.ean13Code}`, cx, ribbonY + ribbonH * 0.64);
      ctx.restore();
    } else if (panel.key === 'gusset-left' || panel.key === 'gusset-right') {
      ctx.save();
      ctx.translate(cx, py + ph * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = themeColors.textPrimary;
      ctx.font = `bold ${Math.round(pw * 0.16)}px "${fontDisplay}", sans-serif`;
      ctx.fillText(brandCopy.brandTitle, 0, -pw * 0.04);
      ctx.fillStyle = themeColors.foilAccent;
      ctx.font = `600 ${Math.round(pw * 0.11)}px "JetBrains Mono", monospace`;
      ctx.fillText(
        panel.key === 'gusset-left' ? brandCopy.flavorNotes : `NET WEIGHT ${netWeight.toUpperCase()}`,
        0,
        pw * 0.14
      );
      ctx.restore();
    } else if (panel.key === 'w-gusset') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = themeColors.textSecondary;
      ctx.font = `bold ${Math.round(pxPerMm * 3.2)}px "JetBrains Mono", monospace`;
      ctx.fillText('LIPATAN ALAS W-GUSSET • EXP DATE / LOT CODE PRINT AREA', cx, py + ph * 0.52);
      ctx.restore();
    }
  }

  // 4. LAYER 6: Print Marks, Bleed, Safe Zone, Crease Lines, Zipper, Tear Notch & Degassing Valve
  if (showMarks) {
    ctx.save();
    // Bleed shaded border indicator outside trim
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = Math.max(1, pxPerMm * 0.22);
    ctx.strokeRect(bleedPx, bleedPx, trimW, trimH);

    // Corner Crop Marks
    const markLen = Math.max(12, bleedPx * 0.9);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = Math.max(1.5, pxPerMm * 0.2);
    const corners = [
      [bleedPx, bleedPx],
      [bleedPx + trimW, bleedPx],
      [bleedPx, bleedPx + trimH],
      [bleedPx + trimW, bleedPx + trimH],
    ];
    for (const [cx0, cy0] of corners) {
      const sx = cx0 === bleedPx ? -1 : 1;
      const sy = cy0 === bleedPx ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(cx0 + sx * 2, cy0);
      ctx.lineTo(cx0 + sx * markLen, cy0);
      ctx.moveTo(cx0, cy0 + sy * 2);
      ctx.lineTo(cx0, cy0 + sy * markLen);
      ctx.stroke();
    }

    // Panel Fold Creases & Safe Print Zones
    for (const panel of targetPanels) {
      const px = toX(panel.xMm);
      const py = toY(panel.yMm);
      const pw = panel.wMm * pxPerMm;
      const ph = panel.hMm * pxPerMm;

      // Panel Fold / Cut Divider
      ctx.save();
      ctx.setLineDash([pxPerMm * 2, pxPerMm * 1.5]);
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = Math.max(1, pxPerMm * 0.22);
      ctx.strokeRect(px, py, pw, ph);
      ctx.restore();

      // 5mm Safe Print Zone
      const safePx = (dimensions.safeMarginMm || 5) * pxPerMm;
      if (pw > safePx * 2 && ph > safePx * 2) {
        ctx.save();
        ctx.setLineDash([pxPerMm * 1.2, pxPerMm * 1.2]);
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = Math.max(1, pxPerMm * 0.18);
        ctx.strokeRect(px + safePx, py + safePx, pw - safePx * 2, ph - safePx * 2);
        ctx.restore();
      }

      // Zipper & Tear Notch on Front / Back panels
      if (panel.key === 'front' || panel.key === 'back') {
        const zipY = py + (dimensions.zipperOffsetMm || 30) * pxPerMm;
        ctx.save();
        ctx.setLineDash([pxPerMm * 2.5, pxPerMm * 1.2]);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = Math.max(1.2, pxPerMm * 0.22);
        ctx.beginPath();
        ctx.moveTo(px, zipY);
        ctx.lineTo(px + pw, zipY);
        ctx.stroke();

        // Tear Notch markers
        const notchY = py + Math.max(14, (dimensions.zipperOffsetMm || 30) * 0.55) * pxPerMm;
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.moveTo(px, notchY - pxPerMm * 1.5);
        ctx.lineTo(px + pxPerMm * 2.2, notchY);
        ctx.lineTo(px, notchY + pxPerMm * 1.5);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(px + pw, notchY - pxPerMm * 1.5);
        ctx.lineTo(px + pw - pxPerMm * 2.2, notchY);
        ctx.lineTo(px + pw, notchY + pxPerMm * 1.5);
        ctx.fill();
        ctx.restore();
      }

      // Degassing Valve Ø 22mm on Stand-Up Doypack Front Panel
      if (pouchShape === 'standup-doypack' && panel.key === 'front') {
        const valveR = ((dimensions.valveDiameterMm || 22) / 2) * pxPerMm;
        const vx = px + pw / 2;
        const vy = py + (dimensions.valveTopOffsetMm || 44) * pxPerMm;

        ctx.save();
        ctx.setLineDash([pxPerMm * 1.5, pxPerMm * 1.2]);
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = Math.max(1.5, pxPerMm * 0.28);
        ctx.beginPath();
        ctx.arc(vx, vy, valveR, 0, Math.PI * 2);
        ctx.stroke();

        // Crosshair
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(vx - valveR * 0.55, vy);
        ctx.lineTo(vx + valveR * 0.55, vy);
        ctx.moveTo(vx, vy - valveR * 0.55);
        ctx.lineTo(vx, vy + valveR * 0.55);
        ctx.stroke();

        ctx.fillStyle = '#EC4899';
        ctx.font = `bold ${Math.round(pxPerMm * 2.4)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`VALVE Ø${dimensions.valveDiameterMm || 22}mm`, vx, vy + valveR + pxPerMm * 3.5);
        ctx.restore();
      }

      // W-Gusset Center Fold Line
      if (panel.key === 'w-gusset') {
        ctx.save();
        ctx.setLineDash([pxPerMm * 3, pxPerMm * 2]);
        ctx.strokeStyle = '#3B82F6';
        ctx.lineWidth = Math.max(1.2, pxPerMm * 0.25);
        ctx.beginPath();
        ctx.moveTo(px, py + ph / 2);
        ctx.lineTo(px + pw, py + ph / 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  return canvas;
}

export async function downloadDielinePng(
  opts: RenderDielineOptions,
  fileName: string
): Promise<void> {
  const canvas = await renderDielineToCanvas(opts);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
  a.click();
}
