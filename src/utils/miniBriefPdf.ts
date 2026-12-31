import { jsPDF } from 'jspdf';
import {
  PackagingShapeKey,
  PersonalityScores,
  TargetMarket,
} from '../types';
import {
  APP_BRAND,
  buildBriefStudioCtaLink,
  buildInstagramProfileLink,
} from '../config/appBrand';
import { PERSONALITY_PAIRS, SHAPE_LABELS } from '../data/presets';
import {
  BRAND_PROFILE_SCHEMA_VERSION,
  BrandProfileV1Document,
  inferFontStyleFromFonts,
} from './brandProfileV1';
import { normalizeHex } from './colorSpecs';

export interface MiniBriefImageAsset {
  dataUrl: string;
  mimeType: string;
  fileName: string;
}

export interface MiniBriefFormData {
  // Langkah 1: Identitas & Produk
  brandName: string;
  contactName: string;
  category: string;
  productDescription: string;
  usp: string;
  instagramOrContact: string;
  // Langkah 2: Target Pasar & 7 Personality Visual
  targetMarket: TargetMarket;
  audienceNotes: string;
  personality: PersonalityScores;
  lookfeel: string[];
  paletteName: string;
  palette: string[];
  // Langkah 3: Jenis Kemasan & Upload Foto / Logo
  packagingShape: PackagingShapeKey;
  estimatedNetto: string;
  packagingNotes: string;
  productPhoto: MiniBriefImageAsset | null;
  logoAsset: MiniBriefImageAsset | null;
}

type RGB = [number, number, number];

function hexToRgb(hex: string, fallback: RGB = [15, 23, 42]): RGB {
  const clean = normalizeHex(hex).replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function safePdfText(val: string | undefined | null, fallback = '-'): string {
  const cleaned = (val || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned || fallback;
}

function inferImageFormat(mimeType: string, dataUrl: string): 'PNG' | 'JPEG' {
  if (mimeType.includes('png') || dataUrl.startsWith('data:image/png')) return 'PNG';
  return 'JPEG';
}

function pickRecommendedTypography(personality: PersonalityScores, lookfeel: string[]): {
  display: string;
  body: string;
  toneLabel: string;
} {
  const lf = lookfeel.map(x => x.toLowerCase());
  if (personality.ekonomisMewah >= 4 || lf.includes('mewah') || lf.includes('elegan')) {
    return {
      display: 'Playfair Display',
      body: 'Plus Jakarta Sans',
      toneLabel: 'Elegan, terpercaya, dan bernilai tinggi',
    };
  }
  if (personality.funSerius <= 2 || lf.includes('playful')) {
    return {
      display: 'Syne',
      body: 'Inter',
      toneLabel: 'Ceria, akrab, dan menonjol di rak',
    };
  }
  if (personality.tradisionalModern <= 2 || lf.includes('heritage') || lf.includes('organik')) {
    return {
      display: 'DM Serif Display',
      body: 'Plus Jakarta Sans',
      toneLabel: 'Hangat, autentik, dan berkarakter lokal',
    };
  }
  return {
    display: 'Space Grotesk',
    body: 'Inter',
    toneLabel: 'Modern, bersih, dan langsung mudah dipahami',
  };
}

/**
 * Mengonversi hasil isian publik `/brief` ke kontrak JSON standar `brand-profile.v1.json`
 * agar langsung dapat diimpor ulang di workspace studio maupun workflow konten/kampanye lainnya.
 */
export function buildMiniBriefBrandProfileV1(data: MiniBriefFormData): BrandProfileV1Document {
  const palette = (data.palette && data.palette.length > 0
    ? data.palette
    : ['#0d0d0d', '#e31e2b', '#f8f9fa', '#334155', '#94a3b8']
  ).map(normalizeHex);

  const typo = pickRecommendedTypography(data.personality, data.lookfeel);
  const shapeInfo = SHAPE_LABELS[data.packagingShape];
  const cleanHandle = data.instagramOrContact.trim().startsWith('@')
    ? data.instagramOrContact.trim()
    : '';

  return {
    schemaVersion: BRAND_PROFILE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    sourceApp: `${APP_BRAND.appName} — Mini Brand & Packaging Brief`,
    id: `brief_public_${Date.now()}`,
    brandName: data.brandName.trim() || 'Brand Baru',
    brandMode: 'business',
    industryNiche: data.category || 'Food & Beverages',
    productDetails: [
      data.productDescription.trim(),
      data.estimatedNetto.trim() ? `Estimasi ukuran/netto: ${data.estimatedNetto.trim()}.` : '',
      data.packagingNotes.trim() ? `Catatan kemasan: ${data.packagingNotes.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' '),
    usp: data.usp.trim(),
    competitors: [],
    defaultLanguage: 'id',
    targetAudience: {
      demographics: `Segmen ${data.targetMarket.economy}, rentang usia ${data.targetMarket.age}`,
      psychographics: data.audienceNotes.trim(),
      corePainPoints: [],
    },
    toneOfVoice: {
      style: typo.toneLabel,
      doUse: data.lookfeel,
      avoidWords: [],
    },
    visualIdentity: {
      primaryColor: palette[0] || '#0d0d0d',
      secondaryColor: palette[1] || palette[0] || '#e31e2b',
      accentColor: palette[2] || palette[1] || '#f59e0b',
      textColor: '#0f172a',
      fontStyle: inferFontStyleFromFonts(typo.display),
      layoutStyle: 'editorial-card',
      ...(data.logoAsset?.dataUrl ? { logoDataUrl: data.logoAsset.dataUrl } : {}),
      ...(cleanHandle ? { watermarkHandle: cleanHandle } : {}),
    },
    studioProfile: {
      personality: data.personality,
      lookfeel: data.lookfeel,
      targetMarket: data.targetMarket,
      palette: palette.slice(0, 5),
      fontDisplay: typo.display,
      fontBody: typo.body,
      keywords: data.lookfeel.slice(0, 5),
      ...(data.productPhoto?.dataUrl ? { refImages: [data.productPhoto.dataUrl] } : {}),
      mockupConfig: {
        shape: data.packagingShape,
        color: palette[0] || '#0d0d0d',
        prodName: (data.brandName.trim() || 'BRAND').toUpperCase(),
        prodTag: data.estimatedNetto.trim() || shapeInfo?.label || 'PACKAGING',
        logo: data.logoAsset?.dataUrl || null,
      },
      instagramHandle: cleanHandle || data.instagramOrContact.trim(),
    },
  };
}

/**
 * Menghasilkan PDF 1 halaman "Mini Brand & Packaging Brief" 100% di sisi client (tanpa server/DB).
 */
export function exportMiniBriefPdf(data: MiniBriefFormData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = 210;
  const pageH = 297;
  const margin = 14;
  const contentW = pageW - margin * 2;
  const accentRgb = hexToRgb(APP_BRAND.accentColor, [227, 30, 43]);
  const shapeInfo = SHAPE_LABELS[data.packagingShape];
  const typo = pickRecommendedTypography(data.personality, data.lookfeel);
  const palette = (data.palette && data.palette.length > 0
    ? data.palette
    : ['#0d0d0d', '#e31e2b', '#f8f9fa', '#334155', '#94a3b8']
  ).map(normalizeHex);

  // Top Header Band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 28, 'F');
  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.rect(0, 28, pageW, 1.4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('MINI BRAND & PACKAGING BRIEF', margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`${APP_BRAND.appName} — ${APP_BRAND.productSubtitle}`, margin, 18.5);

  const dateLabel = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Tanggal: ${dateLabel}`, pageW - margin, 12, { align: 'right' });
  doc.text('Dokumen 1 Halaman (Client-Side)', pageW - margin, 18.5, { align: 'right' });

  let y = 36;

  // Section 1: Brand Identity Hero Row
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, 38, 2.5, 2.5, 'FD');

  const hasLogo = Boolean(data.logoAsset?.dataUrl);
  const textMaxW = hasLogo ? contentW - 42 : contentW - 10;

  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('01 · IDENTITAS & PRODUK', margin + 5, y + 6.5);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(safePdfText(data.brandName, 'Brand Baru').slice(0, 44), margin + 5, y + 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  const metaLine = [
    `Kategori: ${safePdfText(data.category)}`,
    data.contactName.trim() ? `PIC: ${safePdfText(data.contactName)}` : '',
    data.instagramOrContact.trim() ? `Kontak/IG: ${safePdfText(data.instagramOrContact)}` : '',
  ]
    .filter(Boolean)
    .join('   ·   ');
  doc.text(metaLine.slice(0, 105), margin + 5, y + 19.8);

  const descLines = doc.splitTextToSize(
    `Produk: ${safePdfText(data.productDescription, 'Belum diisi.')}`,
    textMaxW
  );
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(8.3);
  doc.text(descLines.slice(0, 2), margin + 5, y + 25.8);

  if (data.usp.trim()) {
    const uspLines = doc.splitTextToSize(`Keunggulan Utama (USP): ${safePdfText(data.usp)}`, textMaxW);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(8);
    doc.text(uspLines.slice(0, 1), margin + 5, y + 34.2);
  }

  if (hasLogo && data.logoAsset) {
    try {
      const boxX = pageW - margin - 33;
      const boxY = y + 5;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(boxX, boxY, 28, 28, 2, 2, 'FD');
      const fmt = inferImageFormat(data.logoAsset.mimeType, data.logoAsset.dataUrl);
      doc.addImage(data.logoAsset.dataUrl, fmt, boxX + 2, boxY + 2, 24, 24, undefined, 'FAST');
    } catch {
      // Abaikan jika gambar tidak bisa disematkan ke PDF
    }
  }

  y += 44;

  // Two-column middle section: Left = 7 Personality Visual, Right = Target Market, Look & Feel, Palette
  const colGap = 6;
  const leftW = 92;
  const rightW = contentW - leftW - colGap;
  const midH = 84;

  // Left card: 7 Personality Scale
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, leftW, midH, 2.5, 2.5, 'FD');

  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('02 · SKALA 7 PERSONALITY VISUAL', margin + 5, y + 6.5);

  let py = y + 14;
  PERSONALITY_PAIRS.forEach(pair => {
    const score = Math.max(1, Math.min(5, Number(data.personality[pair.key]) || 3));
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(51, 65, 85);
    doc.text(pair.left, margin + 5, py);
    doc.text(pair.right, margin + leftW - 5, py, { align: 'right' });

    const barX = margin + 5;
    const barW = leftW - 10;
    const barY = py + 1.8;
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(barX, barY, barW, 2.2, 1, 1, 'F');

    const fillW = ((score - 1) / 4) * barW;
    doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.roundedRect(barX, barY, Math.max(4, fillW), 2.2, 1, 1, 'F');

    const markerX = barX + ((score - 1) / 4) * barW;
    doc.setFillColor(15, 23, 42);
    doc.circle(markerX, barY + 1.1, 1.8, 'F');

    py += 9.8;
  });

  // Right card: Target Market + Look & Feel + Palette + Typography
  const rightX = margin + leftW + colGap;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(rightX, y, rightW, midH, 2.5, 2.5, 'FD');

  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('03 · TARGET PASAR & ARAH VISUAL', rightX + 5, y + 6.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text('Segmen & Rentang Usia', rightX + 5, y + 13.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(
    `${data.targetMarket.economy}  ·  ${data.targetMarket.age}`,
    rightX + 5,
    y + 18.2
  );

  if (data.audienceNotes.trim()) {
    const audLines = doc.splitTextToSize(safePdfText(data.audienceNotes), rightW - 10);
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(audLines.slice(0, 2), rightX + 5, y + 23);
  }

  // Look & Feel
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text('Look & Feel Pilihan', rightX + 5, y + 34);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  const lfText = data.lookfeel.length > 0 ? data.lookfeel.join(' · ') : 'Modern · Clean';
  const lfLines = doc.splitTextToSize(lfText, rightW - 10);
  doc.text(lfLines.slice(0, 2), rightX + 5, y + 38.8);

  // Recommended Typography
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text('Rekomendasi Tipografi & Tone', rightX + 5, y + 49);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.9);
  doc.setTextColor(51, 65, 85);
  doc.text(`Display: ${typo.display}  /  Body: ${typo.body}`, rightX + 5, y + 53.8);
  doc.setTextColor(100, 116, 139);
  doc.text(typo.toneLabel, rightX + 5, y + 58.2);

  // Palette swatches
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text(`Palet Warna Awal (${safePdfText(data.paletteName, 'Kustom')})`, rightX + 5, y + 66);

  const swatchW = (rightW - 10 - 8) / 5;
  palette.slice(0, 5).forEach((hex, idx) => {
    const sx = rightX + 5 + idx * (swatchW + 2);
    const sy = y + 69;
    const rgb = hexToRgb(hex, [15, 23, 42]);
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(sx, sy, swatchW, 7.5, 1.2, 1.2, 'FD');

    doc.setFont('courier', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(71, 85, 105);
    doc.text(hex.toUpperCase(), sx + swatchW / 2, sy + 11.2, { align: 'center' });
  });

  y += midH + 6;

  // Section 3: Packaging Choice + Uploaded Product Photo
  const packH = 74;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, packH, 2.5, 2.5, 'FD');

  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('04 · SPESIFIKASI KEMASAN & REFERENSI PRODUK', margin + 5, y + 6.5);

  const hasPhoto = Boolean(data.productPhoto?.dataUrl);
  const packTextW = hasPhoto ? contentW - 68 : contentW - 10;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(shapeInfo?.name || 'Kemasan Pilihan', margin + 5, y + 14.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  const shapeDescLines = doc.splitTextToSize(
    `Kategori wadah: ${shapeInfo?.category || '-'} — ${shapeInfo?.desc || ''}`,
    packTextW
  );
  doc.text(shapeDescLines.slice(0, 2), margin + 5, y + 20.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text('Estimasi Netto / Dimensi:', margin + 5, y + 32);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(safePdfText(data.estimatedNetto, 'Akan ditentukan bersama tim desain'), margin + 45, y + 32);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Catatan Khusus Kemasan / Legalitas:', margin + 5, y + 39);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  const packNotesLines = doc.splitTextToSize(
    safePdfText(
      data.packagingNotes,
      'Belum ada catatan tambahan. Siap dilanjutkan ke tahap eksplorasi mockup 3D & dieline cetak.'
    ),
    packTextW
  );
  doc.text(packNotesLines.slice(0, 4), margin + 5, y + 44);

  // Ready checklist strip
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin + 5, y + 60, packTextW, 9, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(15, 23, 42);
  doc.text(
    'Langkah Berikutnya:  1) Validasi Ukuran Dieline   ·   2) Mockup 3D & Palet Final   ·   3) File Siap Cetak',
    margin + 8,
    y + 65.6
  );

  if (hasPhoto && data.productPhoto) {
    try {
      const pX = pageW - margin - 58;
      const pY = y + 9;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(pX, pY, 53, 59, 2, 2, 'FD');
      const fmt = inferImageFormat(data.productPhoto.mimeType, data.productPhoto.dataUrl);
      doc.addImage(data.productPhoto.dataUrl, fmt, pX + 2.5, pY + 2.5, 48, 48, undefined, 'FAST');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text('Foto Produk / Referensi', pX + 26.5, pY + 55.5, { align: 'center' });
    } catch {
      // Abaikan jika foto tidak bisa disematkan
    }
  }

  y += packH + 7;

  // CTA Band at bottom
  const ctaH = 26;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, y, contentW, ctaH, 2.5, 2.5, 'F');
  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.rect(margin, y, 2.5, ctaH, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Siap Lanjut ke Desain Kemasan, Mockup 3D & File Siap Cetak?', margin + 7, y + 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Kirimkan dokumen Mini Brief ini kepada tim ${APP_BRAND.appName} untuk mempercepat proses diskusi & estimasi produksi.`,
    margin + 7,
    y + 14.2
  );

  const ctaUrl = buildBriefStudioCtaLink(data.brandName);
  const igUrl = buildInstagramProfileLink();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(248, 250, 252);
  doc.textWithLink(`${APP_BRAND.briefCtaLabel} →`, margin + 7, y + 21, { url: ctaUrl });
  doc.setTextColor(148, 163, 184);
  doc.textWithLink(`Instagram: @${APP_BRAND.instagramHandle}`, pageW - margin - 6, y + 21, {
    align: 'right',
    url: igUrl,
  });

  // Quiet Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageH - 13, pageW - margin, pageH - 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text(APP_BRAND.copyrightLabel, margin, pageH - 8);
  doc.text(
    `${APP_BRAND.watermarkHandle} · Format standar brand-profile.v1.json`,
    pageW - margin,
    pageH - 8,
    { align: 'right' }
  );

  const slug = (data.brandName || 'brand')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'brand';
  doc.save(`mini-brand-packaging-brief-${slug}.pdf`);
}
