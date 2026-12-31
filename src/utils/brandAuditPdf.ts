import { jsPDF } from 'jspdf';
import {
  BrandAuditRecord,
  BrandBrainProfile,
  BriefProject,
  VpTestVerdict,
} from '../types';
import { AUDIT_CHANNEL_MAP } from './brandBrainDefaults';
import { APP_BRAND } from '../config/appBrand';

type RGB = [number, number, number];

const COLOR_NAVY: RGB = [15, 23, 42];
const COLOR_SLATE_900: RGB = [15, 23, 42];
const COLOR_SLATE_700: RGB = [51, 65, 85];
const COLOR_SLATE_500: RGB = [100, 116, 139];
const COLOR_BORDER: RGB = [226, 232, 240];
const COLOR_CARD_BG: RGB = [248, 250, 252];
const COLOR_TRACK: RGB = [226, 232, 240];

const COLOR_RED: RGB = [220, 38, 38];
const COLOR_RED_BG: RGB = [254, 242, 242];
const COLOR_RED_BORDER: RGB = [252, 165, 165];

const COLOR_AMBER: RGB = [217, 119, 6];
const COLOR_AMBER_DARK: RGB = [180, 83, 9];
const COLOR_AMBER_BG: RGB = [255, 251, 235];
const COLOR_AMBER_BORDER: RGB = [252, 211, 77];

const COLOR_EMERALD: RGB = [5, 150, 105];
const COLOR_EMERALD_BG: RGB = [236, 253, 245];
const COLOR_EMERALD_BORDER: RGB = [110, 231, 183];

function verdictLabel(verdict: BrandAuditRecord['verdict']): string {
  if (verdict === 'on-brand') return 'Selaras (On-Brand)';
  if (verdict === 'needs-adjustment') return 'Perlu Penyesuaian';
  return 'Menyimpang (Off-Brand)';
}

function scoreStatusLabel(score: number): string {
  if (score >= 78) return 'Kuat / Selaras';
  if (score >= 60) return 'Perlu Penyesuaian';
  return 'Lemah / Menyimpang';
}

function scoreColor(score: number): RGB {
  if (score >= 78) return COLOR_EMERALD;
  if (score >= 60) return COLOR_AMBER;
  return COLOR_RED;
}

function verdictStyle(verdict: VpTestVerdict): { text: RGB; bg: RGB; border: RGB } {
  if (verdict === 'LOLOS') {
    return { text: COLOR_EMERALD, bg: COLOR_EMERALD_BG, border: COLOR_EMERALD_BORDER };
  }
  if (verdict === 'SETENGAH LOLOS') {
    return { text: COLOR_AMBER_DARK, bg: COLOR_AMBER_BG, border: COLOR_AMBER_BORDER };
  }
  return { text: COLOR_RED, bg: COLOR_RED_BG, border: COLOR_RED_BORDER };
}

function pdfSafeText(text: string | undefined | null): string {
  if (!text) return '-';
  return String(text)
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/[\u2014\u2013]/g, '-')
    .replace(/[\u00B7\u2022]/g, ' | ')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2026/g, '...')
    .replace(/\u00D7/g, 'x')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, ' ')
    .replace(/\s+\|\s+\|\s+/g, ' | ');
}

function hexToRgb(hex: string): RGB | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function stripLeadingNumber(text: string): string {
  return text.replace(/^\d+[\.\)]\s*/, '').trim();
}

function drawRingGauge(
  doc: jsPDF,
  cx: number,
  cy: number,
  radius: number,
  score: number,
  color: RGB
): void {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const segments = 56;

  // Background track ring
  doc.setDrawColor(...COLOR_TRACK);
  doc.setLineWidth(2.3);
  doc.circle(cx, cy, radius, 'S');

  // Colored progress arc starting from 12 o'clock clockwise
  if (clamped > 0) {
    const activeSegments = Math.max(1, Math.round((clamped / 100) * segments));
    doc.setDrawColor(...color);
    doc.setLineWidth(2.4);
    for (let i = 0; i < activeSegments; i++) {
      const a1 = -Math.PI / 2 + (i / segments) * Math.PI * 2;
      const a2 = -Math.PI / 2 + ((i + 1) / segments) * Math.PI * 2;
      doc.line(
        cx + radius * Math.cos(a1),
        cy + radius * Math.sin(a1),
        cx + radius * Math.cos(a2),
        cy + radius * Math.sin(a2)
      );
    }
  }

  // Center numeric score (larger, easier to read)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COLOR_SLATE_900);
  doc.text(String(clamped), cx, cy + 1.2, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLOR_SLATE_500);
  doc.text('/100', cx, cy + 5.6, { align: 'center' });
}

function drawProgressBar(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
  score: number,
  color: RGB
): void {
  const clamped = Math.max(0, Math.min(100, score));
  doc.setFillColor(...COLOR_TRACK);
  doc.roundedRect(x, y, width, height, height / 2, height / 2, 'F');
  if (clamped > 0) {
    const fillW = Math.max(height, (clamped / 100) * width);
    doc.setFillColor(...color);
    doc.roundedRect(x, y, fillW, height, height / 2, height / 2, 'F');
  }
}

function drawHeaderBanner(
  doc: jsPDF,
  title: string,
  brief: BriefProject,
  subtitleExtra?: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  doc.setFillColor(...COLOR_NAVY);
  doc.rect(0, 0, pageWidth, 33, 'F');
  doc.setFillColor(...COLOR_RED);
  doc.rect(0, 0, pageWidth, 2.8, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.text(pdfSafeText(title), margin, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(
    pdfSafeText(`${brief.brandName}  |  ${brief.clientName}  |  ${brief.briefNumber}`),
    margin,
    21.5
  );
  const dateStr = new Date().toLocaleDateString('id-ID', { dateStyle: 'long' });
  doc.setFontSize(9.2);
  doc.text(
    pdfSafeText(
      subtitleExtra
        ? `${subtitleExtra}  |  Tanggal cetak: ${dateStr}`
        : `Tanggal cetak: ${dateStr}  |  ${APP_BRAND.appName} — ${APP_BRAND.productSubtitle}`
    ),
    margin,
    28
  );

  return 40;
}

function addFootersToAllPages(doc: jsPDF, brief: BriefProject): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.25);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR_SLATE_500);
    doc.text(
      pdfSafeText(`${APP_BRAND.appName} | ${brief.brandName} (${brief.briefNumber})`),
      margin,
      pageHeight - 7
    );
    doc.text(`Halaman ${p} / ${totalPages}`, pageWidth - margin, pageHeight - 7, {
      align: 'right',
    });
  }
}

function tryEmbedPreviewImage(
  doc: jsPDF,
  dataUrl: string | null | undefined,
  x: number,
  y: number,
  boxW: number,
  boxH: number
): boolean {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return false;
  const format = dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
  try {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, boxW, boxH, 2, 2, 'FD');
    doc.addImage(dataUrl, format, x + 1, y + 1, boxW - 2, boxH - 2, undefined, 'FAST');
    return true;
  } catch {
    return false;
  }
}

/**
 * Appends full visual Dual Audit report pages (matching the app UI cards with comfortable,
 * larger executive-report typography) onto an existing jsPDF document (mm units, portrait A4).
 */
export function appendVisualAuditPagesToDoc(
  doc: jsPDF,
  brief: BriefProject,
  brandBrain: BrandBrainProfile,
  audits: BrandAuditRecord[],
  selectedAudit?: BrandAuditRecord | null,
  startOnNewPage = false
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 17;

  const targets = selectedAudit ? [selectedAudit] : audits;
  if (targets.length === 0) return;

  targets.forEach((record, recordIndex) => {
    if (startOnNewPage || recordIndex > 0) {
      doc.addPage();
    }

    const chName = AUDIT_CHANNEL_MAP[record.channel]?.label || record.channel;
    const vis = record.visualConsistencyScore ?? record.overallScore;
    const ss = record.silentSellingScore ?? record.overallScore;

    let y = drawHeaderBanner(
      doc,
      'LAPORAN BRAND AUDIT - VISUAL & SILENT SELLING',
      brief,
      `Aset: ${record.assetTitle} (${chName})`
    );

    const ensureSpace = (needed: number) => {
      if (y + needed > bottomLimit) {
        doc.addPage();
        y = 17;
      }
    };

    // ------------------------------------------------------------------
    // 1. HERO EXECUTIVE SUMMARY CARD + ARTWORK THUMBNAIL
    // ------------------------------------------------------------------
    const hasThumb = Boolean(
      record.assetPreviewUrl && record.assetPreviewUrl.startsWith('data:image/')
    );
    const thumbSize = 35;
    const textColW = hasThumb ? contentW - thumbSize - 11 : contentW - 10;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const summaryLines = doc.splitTextToSize(pdfSafeText(record.executiveSummary), textColW);
    const heroTextHeight = 16 + summaryLines.length * 4.8;
    const heroCardH = Math.max(hasThumb ? thumbSize + 9 : 30, heroTextHeight + 7);

    ensureSpace(heroCardH + 5);
    doc.setFillColor(...COLOR_CARD_BG);
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.32);
    doc.roundedRect(margin, y, contentW, heroCardH, 2.5, 2.5, 'FD');

    const analyzedDate = record.analyzedAt
      ? new Date(record.analyzedAt).toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...COLOR_SLATE_500);
    doc.text(pdfSafeText(chName), margin + 4.5, y + 6.5);

    const chTextW = doc.getTextWidth(pdfSafeText(chName));
    const vColor =
      record.verdict === 'on-brand'
        ? COLOR_EMERALD
        : record.verdict === 'needs-adjustment'
          ? COLOR_AMBER_DARK
          : COLOR_RED;
    doc.setTextColor(...vColor);
    const verdictTxt = pdfSafeText(`  |  ${verdictLabel(record.verdict)}`);
    doc.text(verdictTxt, margin + 4.5 + chTextW, y + 6.5);

    if (analyzedDate) {
      const vTextW = doc.getTextWidth(verdictTxt);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLOR_SLATE_500);
      doc.text(pdfSafeText(`  |  ${analyzedDate}`), margin + 4.5 + chTextW + vTextW, y + 6.5);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...COLOR_SLATE_900);
    doc.text(pdfSafeText(record.assetTitle), margin + 4.5, y + 13.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...COLOR_SLATE_700);
    doc.text(summaryLines, margin + 4.5, y + 19.5);

    if (hasThumb) {
      tryEmbedPreviewImage(
        doc,
        record.assetPreviewUrl,
        margin + contentW - thumbSize - 4.5,
        y + 4.5,
        thumbSize,
        thumbSize
      );
    }

    y += heroCardH + 5;

    // ------------------------------------------------------------------
    // 2. DUAL SCORE CARDS (2 SIDE-BY-SIDE CARDS WITH RING GAUGES)
    // ------------------------------------------------------------------
    const dualH = 31;
    ensureSpace(dualH + 5);
    const gap = 4;
    const halfW = (contentW - gap) / 2;

    const scoreCards = [
      {
        x: margin,
        title: 'Skor 1 - Identitas Visual',
        score: vis,
        desc: 'Palet HEX, tipografi, proporsi logo & mood foto',
      },
      {
        x: margin + halfW + gap,
        title: 'Skor 2 - VP & Silent Selling',
        score: ss,
        desc: 'Hook 3 detik, pemisahan segmen, harga, trust & CTA',
      },
    ];

    for (const sc of scoreCards) {
      const col = scoreColor(sc.score);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...COLOR_BORDER);
      doc.setLineWidth(0.35);
      doc.roundedRect(sc.x, y, halfW, dualH, 2.5, 2.5, 'FD');

      drawRingGauge(doc, sc.x + 15.5, y + dualH / 2, 10.5, sc.score, col);

      const tx = sc.x + 29.5;
      const tw = halfW - 33;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...COLOR_SLATE_900);
      doc.text(pdfSafeText(sc.title), tx, y + 8.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...col);
      doc.text(pdfSafeText(scoreStatusLabel(sc.score)), tx, y + 14.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...COLOR_SLATE_500);
      const descLines = doc.splitTextToSize(pdfSafeText(sc.desc), tw);
      doc.text(descLines, tx, y + 19.6);
    }

    y += dualH + 5;

    // ------------------------------------------------------------------
    // 3. SEGMENT CLASH WARNING CALLOUT BOX
    // ------------------------------------------------------------------
    if (record.segmentClashDetected && record.segmentClashRecommendation) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.8);
      const clashLines = doc.splitTextToSize(
        pdfSafeText(record.segmentClashRecommendation),
        contentW - 11
      );
      const clashH = 12 + clashLines.length * 4.7;
      ensureSpace(clashH + 5);

      doc.setFillColor(...COLOR_AMBER_BG);
      doc.setDrawColor(...COLOR_AMBER_BORDER);
      doc.setLineWidth(0.35);
      doc.roundedRect(margin, y, contentW, clashH, 2.5, 2.5, 'FD');

      doc.setFillColor(...COLOR_AMBER);
      doc.rect(margin, y + 1.5, 2, clashH - 3, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...COLOR_AMBER_DARK);
      doc.text(
        'Terdeteksi Tabrakan Segmen SKU pada Frame / Lineup (Set Kemasan)',
        margin + 5.5,
        y + 6.8
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.6);
      doc.setTextColor(120, 53, 15);
      doc.text(clashLines, margin + 5.5, y + 12.2);

      y += clashH + 5.5;
    }

    // ------------------------------------------------------------------
    // 4. SKOR 2 — AUDIT 5 PARAMETER SILENT SELLING (PROGRESS BAR CARDS)
    // ------------------------------------------------------------------
    if (record.silentSellingDimensions && record.silentSellingDimensions.length > 0) {
      ensureSpace(18);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.2);
      doc.setTextColor(...COLOR_SLATE_900);
      doc.text('Skor 2 - Audit 5 Parameter Value Proposition & Silent Selling', margin, y + 4.5);
      doc.setTextColor(...scoreColor(ss));
      doc.text(`${ss}/100`, margin + contentW, y + 4.5, { align: 'right' });
      y += 8.2;

      for (const dim of record.silentSellingDimensions) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        const noteLines = doc.splitTextToSize(pdfSafeText(dim.note), contentW - 9);
        const cardH = 14.5 + noteLines.length * 4.5;
        ensureSpace(cardH + 3);

        const col = scoreColor(dim.score);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...COLOR_BORDER);
        doc.setLineWidth(0.3);
        doc.roundedRect(margin, y, contentW, cardH, 2.2, 2.2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(...COLOR_SLATE_900);
        doc.text(pdfSafeText(dim.label), margin + 4.5, y + 6.2);

        doc.setTextColor(...col);
        doc.text(`${dim.score}/100`, margin + contentW - 4.5, y + 6.2, { align: 'right' });

        drawProgressBar(doc, margin + 4.5, y + 8.4, contentW - 9, 2.5, dim.score, col);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(...COLOR_SLATE_700);
        doc.text(noteLines, margin + 4.5, y + 15);

        y += cardH + 3;
      }
      y += 4;
    }

    // ------------------------------------------------------------------
    // 5. SKOR 1 — AUDIT 6 DIMENSI VISUAL (2-COLUMN PROGRESS BAR CARDS)
    // ------------------------------------------------------------------
    if (record.dimensions.length > 0) {
      ensureSpace(20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.2);
      doc.setTextColor(...COLOR_SLATE_900);
      doc.text('Skor 1 - Audit 6 Dimensi Konsistensi Identitas Visual', margin, y + 4.5);
      doc.setTextColor(...scoreColor(vis));
      doc.text(`${vis}/100`, margin + contentW, y + 4.5, { align: 'right' });
      y += 8.2;

      const colW = (contentW - 4) / 2;
      for (let i = 0; i < record.dimensions.length; i += 2) {
        const pair = record.dimensions.slice(i, i + 2);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.2);

        const wrappedPair = pair.map(d => doc.splitTextToSize(pdfSafeText(d.note), colW - 8));
        const maxLines = Math.max(...wrappedPair.map(lines => lines.length));
        const rowH = 14.5 + maxLines * 4.35;

        ensureSpace(rowH + 3.5);

        pair.forEach((dim, idx) => {
          const cx = margin + idx * (colW + 4);
          const col = scoreColor(dim.score);

          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(...COLOR_BORDER);
          doc.setLineWidth(0.3);
          doc.roundedRect(cx, y, colW, rowH, 2.2, 2.2, 'FD');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9.6);
          doc.setTextColor(...COLOR_SLATE_900);
          doc.text(pdfSafeText(dim.label), cx + 4, y + 6.2);

          doc.setTextColor(...col);
          doc.text(`${dim.score}/100`, cx + colW - 4, y + 6.2, { align: 'right' });

          drawProgressBar(doc, cx + 4, y + 8.3, colW - 8, 2.3, dim.score, col);

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9.2);
          doc.setTextColor(...COLOR_SLATE_700);
          doc.text(wrappedPair[idx], cx + 4, y + 14.6);
        });

        y += rowH + 3.2;
      }
      y += 4;
    }

    // ------------------------------------------------------------------
    // 6. AUTO-CHECK: VONIS 3 ALAT UJI VALUE PROPOSITION (3-COLUMN CARDS)
    // ------------------------------------------------------------------
    if (record.vpTests) {
      const vpCards = [
        { title: '1. Uji "Lalu Kenapa?" (So What?)', item: record.vpTests.soWhat },
        { title: '2. Uji "Bisa Dibantah?"', item: record.vpTests.provable },
        { title: '3. Uji "Bisa Ditiru Pesaing?"', item: record.vpTests.competitorCopyable },
      ];
      const triGap = 3.2;
      const triW = (contentW - triGap * 2) / 3;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      const titleBlocks = vpCards.map(c => doc.splitTextToSize(pdfSafeText(c.title), triW - 6.5));
      const maxTitleLines = Math.max(...titleBlocks.map(t => t.length));

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.9);
      const reasonBlocks = vpCards.map(c =>
        doc.splitTextToSize(pdfSafeText(c.item.reason), triW - 6.5)
      );
      const maxReasonLines = Math.max(...reasonBlocks.map(r => r.length));

      const triH = 14 + maxTitleLines * 4.3 + maxReasonLines * 4.25;
      ensureSpace(triH + 12);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.2);
      doc.setTextColor(...COLOR_SLATE_900);
      doc.text('Auto-Check: Vonis 3 Alat Uji Value Proposition', margin, y + 4.5);
      y += 8.2;

      vpCards.forEach((card, idx) => {
        const cx = margin + idx * (triW + triGap);
        const st = verdictStyle(card.item.verdict);

        doc.setFillColor(...st.bg);
        doc.setDrawColor(...st.border);
        doc.setLineWidth(0.35);
        doc.roundedRect(cx, y, triW, triH, 2.2, 2.2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.2);
        doc.setTextColor(...COLOR_SLATE_900);
        doc.text(titleBlocks[idx], cx + 3.2, y + 6);

        const badgeY = y + 6 + maxTitleLines * 4.3 + 1.8;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.8);
        doc.setTextColor(...st.text);
        doc.text(pdfSafeText(card.item.verdict), cx + 3.2, badgeY);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.9);
        doc.setTextColor(...COLOR_SLATE_700);
        doc.text(reasonBlocks[idx], cx + 3.2, badgeY + 5.2);
      });

      y += triH + 6;
    }

    // ------------------------------------------------------------------
    // 7. PAKET REVISI TEKS DESAIN (BEFORE -> AFTER SIDE-BY-SIDE CARDS)
    // ------------------------------------------------------------------
    if (record.copyRevisionKit) {
      ensureSpace(18);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.2);
      doc.setTextColor(...COLOR_SLATE_900);
      doc.text('Paket Revisi Teks Desain (Before -> After Tanpa Harus Foto Ulang)', margin, y + 4.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...COLOR_SLATE_500);
      doc.text(
        'Copy pengganti siap tempel ke kanvas kemasan/poster atau kirim ke klien tanpa pemotretan ulang.',
        margin,
        y + 9.4
      );
      y += 12.8;

      const kit = record.copyRevisionKit;
      const entries = [
        { label: 'Headline Depan (Hook 3 Detik)', pair: kit.frontHeadline },
        { label: 'Sub-headline Bukti Teknis', pair: kit.proofSubheadline },
        { label: 'Label Harga / Varian & Anchoring', pair: kit.priceVariantLabel },
        { label: 'Trust Signals & Legalitas', pair: kit.trustSignals },
        { label: 'Footer CTA & Jalur Beli Mobile', pair: kit.footerCta },
      ];

      const innerGap = 3.5;
      const innerW = (contentW - 9 - innerGap) / 2;

      for (const entry of entries) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.4);
        const beforeLines = doc.splitTextToSize(pdfSafeText(entry.pair.before), innerW - 7);
        doc.setFont('helvetica', 'bold');
        const afterLines = doc.splitTextToSize(pdfSafeText(entry.pair.after), innerW - 7);
        const boxTextLines = Math.max(beforeLines.length, afterLines.length);
        const innerBoxH = 9.5 + boxTextLines * 4.45;
        const outerCardH = 9.8 + innerBoxH + 4;

        ensureSpace(outerCardH + 3);

        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...COLOR_BORDER);
        doc.setLineWidth(0.3);
        doc.roundedRect(margin, y, contentW, outerCardH, 2.2, 2.2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.8);
        doc.setTextColor(...COLOR_SLATE_900);
        doc.text(pdfSafeText(entry.label), margin + 4.5, y + 6.4);

        const innerY = y + 9.2;

        // Left box: BEFORE
        const leftX = margin + 4.5;
        doc.setFillColor(...COLOR_CARD_BG);
        doc.setDrawColor(...COLOR_BORDER);
        doc.setLineWidth(0.25);
        doc.roundedRect(leftX, innerY, innerW, innerBoxH, 1.8, 1.8, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.8);
        doc.setTextColor(...COLOR_SLATE_500);
        doc.text('BEFORE (SAAT INI)', leftX + 3.5, innerY + 5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.4);
        doc.setTextColor(...COLOR_SLATE_700);
        doc.text(beforeLines, leftX + 3.5, innerY + 9.8);

        // Right box: AFTER
        const rightX = leftX + innerW + innerGap;
        doc.setFillColor(...COLOR_EMERALD_BG);
        doc.setDrawColor(...COLOR_EMERALD_BORDER);
        doc.setLineWidth(0.35);
        doc.roundedRect(rightX, innerY, innerW, innerBoxH, 1.8, 1.8, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.8);
        doc.setTextColor(...COLOR_EMERALD);
        doc.text('AFTER (SIAP PAKAI)', rightX + 3.5, innerY + 5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.4);
        doc.setTextColor(...COLOR_SLATE_900);
        doc.text(afterLines, rightX + 3.5, innerY + 9.8);

        y += outerCardH + 3;
      }
      y += 3;
    }

    // ------------------------------------------------------------------
    // 7B. PETA REVISI VISUAL (REDLINE MARKUP + PIN BERNOMOR)
    // ------------------------------------------------------------------
    if (
      record.assetPreviewUrl &&
      record.assetPreviewUrl.startsWith('data:image/') &&
      record.visualAnnotations &&
      record.visualAnnotations.length > 0
    ) {
      const anns = record.visualAnnotations;
      const imgFormat = record.assetPreviewUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      let imgRatio = 1;
      try {
        const props = doc.getImageProperties(record.assetPreviewUrl);
        if (props.width > 0 && props.height > 0) {
          imgRatio = props.height / props.width;
        }
      } catch {
        imgRatio = 1;
      }

      const redlineImgW = 86;
      const redlineImgH = Math.max(56, Math.min(112, Math.round(redlineImgW * imgRatio)));
      const legendX = margin + redlineImgW + 5;
      const legendW = contentW - redlineImgW - 5;

      ensureSpace(redlineImgH + 18);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.2);
      doc.setTextColor(...COLOR_SLATE_900);
      doc.text('Peta Revisi Visual (Redline Markup pada Gambar Asli)', margin, y + 4.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...COLOR_SLATE_500);
      doc.text(
        'Kotak merah/oranye = area yang harus diperbaiki  |  Kotak hijau = area yang dipertahankan',
        margin,
        y + 9.4
      );
      y += 12.6;

      const imgTopY = y;
      try {
        doc.setFillColor(15, 23, 42);
        doc.setDrawColor(...COLOR_BORDER);
        doc.setLineWidth(0.35);
        doc.roundedRect(margin, imgTopY, redlineImgW, redlineImgH, 2, 2, 'FD');
        doc.addImage(
          record.assetPreviewUrl,
          imgFormat,
          margin + 0.6,
          imgTopY + 0.6,
          redlineImgW - 1.2,
          redlineImgH - 1.2,
          undefined,
          'FAST'
        );

        const innerImgX = margin + 0.6;
        const innerImgY = imgTopY + 0.6;
        const innerImgW = redlineImgW - 1.2;
        const innerImgH = redlineImgH - 1.2;

        for (const ann of anns) {
          const [ymin, xmin, ymax, xmax] = ann.box;
          const bx = innerImgX + (xmin / 1000) * innerImgW;
          const by = innerImgY + (ymin / 1000) * innerImgH;
          const bw = Math.max(4, ((xmax - xmin) / 1000) * innerImgW);
          const bh = Math.max(4, ((ymax - ymin) / 1000) * innerImgH);

          const col: RGB =
            ann.kind === 'keep'
              ? COLOR_EMERALD
              : ann.priority === 'high'
                ? COLOR_RED
                : COLOR_AMBER;

          doc.setDrawColor(255, 255, 255);
          doc.setLineWidth(1.0);
          doc.rect(bx, by, bw, bh, 'S');

          doc.setDrawColor(...col);
          doc.setLineWidth(0.6);
          doc.rect(bx, by, bw, bh, 'S');

          const pinR = 2.6;
          const pinX = Math.max(innerImgX + pinR, Math.min(innerImgX + innerImgW - pinR, bx));
          const pinY = Math.max(innerImgY + pinR, Math.min(innerImgY + innerImgH - pinR, by));
          doc.setFillColor(255, 255, 255);
          doc.circle(pinX, pinY, pinR + 0.45, 'F');
          doc.setFillColor(...col);
          doc.circle(pinX, pinY, pinR, 'F');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          doc.setTextColor(255, 255, 255);
          doc.text(String(ann.pinNumber), pinX, pinY + 1, { align: 'center' });
        }
      } catch {
        // Ignore if preview image cannot be embedded
      }

      let ly = imgTopY;
      for (const ann of anns) {
        const isBeside = ly < imgTopY + redlineImgH - 8;
        const cardX = isBeside ? legendX : margin;
        const cardW = isBeside ? legendW : contentW;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        const instLines = doc.splitTextToSize(pdfSafeText(ann.instruction), cardW - 11);
        const itemH = 9 + instLines.length * 4.15;

        if (!isBeside && ly + itemH > bottomLimit) {
          doc.addPage();
          ly = 17;
        }

        const isKeep = ann.kind === 'keep';
        const col: RGB = isKeep
          ? COLOR_EMERALD
          : ann.priority === 'high'
            ? COLOR_RED
            : COLOR_AMBER;
        const bg: RGB = isKeep
          ? COLOR_EMERALD_BG
          : ann.priority === 'high'
            ? COLOR_RED_BG
            : COLOR_AMBER_BG;
        const brd: RGB = isKeep
          ? COLOR_EMERALD_BORDER
          : ann.priority === 'high'
            ? COLOR_RED_BORDER
            : COLOR_AMBER_BORDER;

        doc.setFillColor(...bg);
        doc.setDrawColor(...brd);
        doc.setLineWidth(0.28);
        doc.roundedRect(cardX, ly, cardW, itemH, 1.8, 1.8, 'FD');

        doc.setFillColor(...col);
        doc.circle(cardX + 4.8, ly + 4.8, 2.5, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(255, 255, 255);
        doc.text(String(ann.pinNumber), cardX + 4.8, ly + 5.7, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(...COLOR_SLATE_900);
        doc.text(
          pdfSafeText(`${ann.areaLabel} (${isKeep ? 'PERTAHANKAN' : 'PERBAIKI'})`),
          cardX + 9,
          ly + 5.8
        );

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(...COLOR_SLATE_700);
        doc.text(instLines, cardX + 9, ly + 10.6);

        ly += itemH + 2.4;
      }

      y = Math.max(imgTopY + redlineImgH, ly) + 5;
    }

    // ------------------------------------------------------------------
    // 8. PALETTE SWATCH COMPARISON + DESIGNER CHECKLIST
    // ------------------------------------------------------------------
    if (record.detectedColors.length > 0 || brandBrain.primaryColors.length > 0) {
      ensureSpace(26);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.8);
      doc.setTextColor(...COLOR_SLATE_900);
      doc.text('Perbandingan Palet Warna (Brand Brain vs Aset Terdeteksi)', margin, y + 4.5);
      y += 8.2;

      const drawSwatchRow = (label: string, colors: string[], startX: number, rowW: number) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.setTextColor(...COLOR_SLATE_500);
        doc.text(label, startX, y + 3.5);
        const list = colors.slice(0, 6);
        if (list.length === 0) return;
        const sw = Math.min(14, (rowW - (list.length - 1) * 1.5) / list.length);
        list.forEach((hex, idx) => {
          const rgb = hexToRgb(hex) || [148, 163, 184];
          const sx = startX + idx * (sw + 1.5);
          doc.setFillColor(...rgb);
          doc.setDrawColor(...COLOR_BORDER);
          doc.roundedRect(sx, y + 5.2, sw, 6.2, 1, 1, 'FD');
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.8);
          doc.setTextColor(...COLOR_SLATE_700);
          doc.text(pdfSafeText(hex.toUpperCase()), sx + sw / 2, y + 14.8, { align: 'center' });
        });
      };

      const palHalfW = (contentW - 6) / 2;
      drawSwatchRow('PALET RESMI BRAND BRAIN', brandBrain.primaryColors, margin, palHalfW);
      drawSwatchRow(
        'WARNA TERDETEKSI PADA ASET',
        record.detectedColors,
        margin + palHalfW + 6,
        palHalfW
      );
      y += 20;
    }

    if (record.actionItems.length > 0) {
      ensureSpace(16);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.8);
      doc.setTextColor(...COLOR_SLATE_900);
      doc.text('Checklist Perbaikan Desainer', margin, y + 4.5);
      y += 8.2;

      for (const act of record.actionItems) {
        const prefix = act.done ? '[SELESAI]' : `[${act.priority.toUpperCase()}]`;
        const line = pdfSafeText(`${prefix} ${act.title} - ${act.detail}`);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.4);
        const wrapped = doc.splitTextToSize(line, contentW - 8);
        const boxH = wrapped.length * 4.5 + 4.5;
        ensureSpace(boxH + 2.5);

        doc.setFillColor(...COLOR_CARD_BG);
        doc.setDrawColor(...COLOR_BORDER);
        doc.setLineWidth(0.25);
        doc.roundedRect(margin, y, contentW, boxH, 1.8, 1.8, 'FD');
        doc.setTextColor(...COLOR_SLATE_700);
        doc.text(wrapped, margin + 4, y + 5.5);
        y += boxH + 2.4;
      }
    }
  });
}

/**
 * Appends Brand Brain DNA + Packaging & Visual Value Proposition pages onto an existing jsPDF doc (mm units).
 */
export function appendBrandBrainPagesToDoc(
  doc: jsPDF,
  brief: BriefProject,
  brandBrain: BrandBrainProfile,
  startOnNewPage = false
): void {
  if (startOnNewPage) doc.addPage();

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const maxWidth = pageWidth - margin * 2;
  let y = drawHeaderBanner(
    doc,
    'LAPORAN BRAND BRAIN & VALUE PROPOSITION KEMASAN',
    brief
  );

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 17) {
      doc.addPage();
      y = 17;
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...COLOR_SLATE_900);
    doc.text(pdfSafeText(title), margin, y);
    y += 2;
    doc.setDrawColor(...COLOR_RED);
    doc.setLineWidth(0.6);
    doc.line(margin, y, margin + 30, y);
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.25);
    doc.line(margin + 30, y, pageWidth - margin, y);
    y += 6;
  };

  const addField = (label: string, value: string, indent = 0) => {
    const cleanVal = pdfSafeText(value || '-');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(...COLOR_SLATE_900);
    ensureSpace(10);
    doc.text(pdfSafeText(label), margin + indent, y);
    y += 4.6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.8);
    doc.setTextColor(...COLOR_SLATE_700);
    const wrapped = doc.splitTextToSize(cleanVal, maxWidth - indent);
    ensureSpace(wrapped.length * 4.7 + 2.5);
    doc.text(wrapped, margin + indent, y);
    y += wrapped.length * 4.7 + 3.2;
  };

  // 1. Brand DNA & Visual Identity
  addSectionHeading('01. Identitas & DNA Brand');
  addField('Tagline Utama', brandBrain.tagline || '-');
  addField('USP (Unique Selling Proposition)', brandBrain.usp || '-');
  addField(
    'Ringkasan & Janji Merek',
    [brandBrain.brandSummary, brandBrain.brandPromise].filter(Boolean).join(' - ') || '-'
  );
  addField('Target Audiens', brandBrain.targetAudience || '-');
  addField(
    'Tipografi & Gaya Visual',
    `Display: ${brandBrain.typographyDisplay || '-'} | Body: ${brandBrain.typographyBody || '-'} | Gaya Foto: ${brandBrain.photographyDirection || '-'}`
  );

  // Color Palette Swatches
  if (brandBrain.primaryColors.length > 0) {
    ensureSpace(19);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(...COLOR_SLATE_900);
    doc.text('Palet Warna Resmi:', margin, y);
    y += 4;

    const swatchW = Math.min(
      30,
      (maxWidth - (brandBrain.primaryColors.length - 1) * 3) / brandBrain.primaryColors.length
    );
    brandBrain.primaryColors.forEach((hex, idx) => {
      const rgb = hexToRgb(hex) || [100, 116, 139];
      const x = margin + idx * (swatchW + 3);
      doc.setFillColor(...rgb);
      doc.setDrawColor(...COLOR_BORDER);
      doc.roundedRect(x, y, swatchW, 8, 1.2, 1.2, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(...COLOR_SLATE_700);
      doc.text(pdfSafeText(hex.toUpperCase()), x + swatchW / 2, y + 12.6, { align: 'center' });
    });
    y += 17.5;
  }

  // 2. Packaging & Visual Value Proposition
  const vp = brandBrain.packagingVP;
  if (vp) {
    addSectionHeading('02. Packaging & Visual Value Proposition (Silent Selling)');
    addField('Formula 1 Kalimat Value Proposition', vp.vpOneLiner);

    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.4);
    doc.setTextColor(...COLOR_SLATE_900);
    doc.text('A. Pemisahan Target Segmen Kemasan (1 Varian = 1 Fokus Pembeli)', margin, y);
    y += 5.5;
    addField('Retail / Pemakai Harian', vp.segments.retail, 2);
    addField('Kado / Hampers', vp.segments.giftHampers, 2);
    addField('B2B / Grosir / Curah', vp.segments.b2bWholesale, 2);

    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.4);
    doc.setTextColor(...COLOR_SLATE_900);
    doc.text('B. Hirarki Teks Panel Depan (Front-of-Pack - 3 Detik Pertama)', margin, y);
    y += 5.5;
    addField('Hook Pembeda Utama (3-6 kata)', vp.frontOfPack.primaryHook, 2);
    addField('Bukti Teknis / Material Singkat', vp.frontOfPack.technicalProof, 2);
    addField('Slot Netto / Berat Bersih', vp.frontOfPack.netWeightSlot, 2);

    if (vp.frontOfPack.trustBadgeSlots.length > 0) {
      ensureSpace(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.8);
      doc.setTextColor(...COLOR_SLATE_900);
      doc.text('Slot Wajib Trust Badge (Logo + Nomor BPOM / P-IRT / Halal):', margin + 2, y);
      y += 4.8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.6);
      for (const slot of vp.frontOfPack.trustBadgeSlots) {
        const line = pdfSafeText(`- ${slot}`);
        const wrapped = doc.splitTextToSize(line, maxWidth - 4);
        ensureSpace(wrapped.length * 4.6 + 1.8);
        doc.setTextColor(
          ...(slot.includes('Wajib Verifikasi') ? COLOR_AMBER_DARK : COLOR_SLATE_700)
        );
        doc.text(wrapped, margin + 4, y);
        y += wrapped.length * 4.6 + 1.6;
      }
      y += 2.5;
    }

    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.4);
    doc.setTextColor(...COLOR_SLATE_900);
    doc.text('C. Blok Teks Panel Belakang & Kepatuhan Klaim', margin, y);
    y += 5.5;

    if (vp.backOfPack.measuredUsageSteps.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.8);
      doc.setTextColor(...COLOR_SLATE_900);
      doc.text('Cara Pakai / Penyajian Terukur:', margin + 2, y);
      y += 4.8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.6);
      doc.setTextColor(...COLOR_SLATE_700);
      vp.backOfPack.measuredUsageSteps.forEach((step, idx) => {
        const cleanStep = pdfSafeText(`${idx + 1}. ${stripLeadingNumber(step)}`);
        const wrapped = doc.splitTextToSize(cleanStep, maxWidth - 4);
        ensureSpace(wrapped.length * 4.6 + 1.8);
        doc.text(wrapped, margin + 4, y);
        y += wrapped.length * 4.6 + 1.6;
      });
      y += 2.5;
    }

    addField('Batas Etika / Disclaimer (Anti-Overclaim Medis)', vp.backOfPack.ethicsDisclaimer, 2);

    if (vp.backOfPack.verificationFlags.length > 0) {
      addSectionHeading('03. Daftar Data Belum Lengkap [Wajib Verifikasi Klien]');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.6);
      for (const flag of vp.backOfPack.verificationFlags) {
        const line = pdfSafeText(`[ ] ${flag}`);
        const wrapped = doc.splitTextToSize(line, maxWidth - 2);
        ensureSpace(wrapped.length * 4.6 + 2);
        doc.setTextColor(...COLOR_AMBER_DARK);
        doc.text(wrapped, margin + 2, y);
        y += wrapped.length * 4.6 + 2;
      }
      y += 2.5;
    }
  }

  if (brandBrain.avoidWords.length > 0 || brandBrain.doUseWords.length > 0) {
    addSectionHeading('04. Panduan Bahasa & Kata Terlarang');
    if (brandBrain.doUseWords.length > 0) {
      addField('Kata Kunci Wajib / Disarankan', brandBrain.doUseWords.join(', '));
    }
    if (brandBrain.avoidWords.length > 0) {
      addField('Kata / Klaim Terlarang (Avoid Words)', brandBrain.avoidWords.join(', '));
    }
  }
}

/**
 * Exports Brand Brain & VP Kemasan PDF — and automatically appends full visual Dual Audit
 * report pages when Brand Audits exist on this project.
 */
export function exportBrandBrainPdf(
  brief: BriefProject,
  brandBrain: BrandBrainProfile,
  audits: BrandAuditRecord[] = []
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  appendBrandBrainPagesToDoc(doc, brief, brandBrain, false);

  if (audits.length > 0) {
    appendVisualAuditPagesToDoc(doc, brief, brandBrain, audits, null, true);
  }

  addFootersToAllPages(doc, brief);
  const safeSlug = brief.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`brand-brain-vp-${safeSlug}.pdf`);
}

/**
 * Generates a client-ready visual PDF report matching the app's Dual Audit layout
 * with comfortable executive-report font sizes.
 */
export function exportBrandAuditPdf(
  brief: BriefProject,
  brandBrain: BrandBrainProfile,
  audits: BrandAuditRecord[],
  selectedAudit?: BrandAuditRecord | null
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const targets = selectedAudit ? [selectedAudit] : audits;

  if (targets.length === 0) {
    appendBrandBrainPagesToDoc(doc, brief, brandBrain, false);
  } else {
    appendVisualAuditPagesToDoc(doc, brief, brandBrain, audits, selectedAudit, false);
  }

  addFootersToAllPages(doc, brief);
  const safeSlug = brief.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`dual-brand-audit-${safeSlug}.pdf`);
}
