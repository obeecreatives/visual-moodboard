import {
  BrandAuditRecord,
  BrandBrainProfile,
  BriefProject,
  CopyRevisionKit,
  VisualAuditAnnotation,
} from '../types';

export type RevisionPromptPreset =
  | 'gemini-edit'
  | 'google-flow'
  | 'split-retail-b2b'
  | 'designer-brief';

export type RevisionPromptLanguage = 'en-id' | 'id';

export type CopyKitSlotKey = keyof CopyRevisionKit;

export const COPY_KIT_LABELS: Record<CopyKitSlotKey, { idLabel: string; enLabel: string }> = {
  frontHeadline: {
    idLabel: 'Headline Depan (Hook 3 Detik)',
    enLabel: 'Top Primary Headline (3-Second Hook)',
  },
  proofSubheadline: {
    idLabel: 'Sub-headline Bukti Teknis',
    enLabel: 'Technical Proof Sub-headline',
  },
  priceVariantLabel: {
    idLabel: 'Label Harga / Varian & Anchoring',
    enLabel: 'Variant & Price Anchoring Callout',
  },
  trustSignals: {
    idLabel: 'Trust Signals & Legalitas',
    enLabel: 'Official Trust Badges & Legality Area',
  },
  footerCta: {
    idLabel: 'Footer CTA & Jalur Beli Mobile',
    enLabel: 'Bottom CTA & Contact Bar (Mobile-Legible)',
  },
};

export function describeBoxPosition(box: [number, number, number, number], lang: 'id' | 'en'): string {
  const [ymin, xmin, ymax, xmax] = box;
  const cy = (ymin + ymax) / 2;
  const cx = (xmin + xmax) / 2;

  const vId = cy < 330 ? 'bagian atas' : cy > 670 ? 'bagian bawah' : 'area tengah';
  const hId = cx < 330 ? 'sisi kiri' : cx > 670 ? 'sisi kanan' : 'tengah';

  const vEn = cy < 330 ? 'top section' : cy > 670 ? 'bottom section' : 'middle section';
  const hEn = cx < 330 ? 'left side' : cx > 670 ? 'right side' : 'center';

  if (lang === 'en') {
    return `${vEn} (${hEn})`;
  }
  return `${vId} (${hId})`;
}

export interface BuildRevisionPromptInput {
  brief: BriefProject;
  brandBrain: BrandBrainProfile;
  audit: BrandAuditRecord;
  preset: RevisionPromptPreset;
  language: RevisionPromptLanguage;
  selectedAnnotationIds: string[];
  selectedCopyKeys: CopyKitSlotKey[];
  includeSegmentSplit: boolean;
}

export interface RevisionPromptOutput {
  primaryTitle: string;
  primaryPrompt: string;
  secondaryTitle?: string;
  secondaryPrompt?: string;
}

export function buildRevisionPrompts(input: BuildRevisionPromptInput): RevisionPromptOutput {
  const {
    brief,
    brandBrain,
    audit,
    preset,
    language,
    selectedAnnotationIds,
    selectedCopyKeys,
    includeSegmentSplit,
  } = input;

  const annotations = audit.visualAnnotations || [];
  const keepAnnotations = annotations.filter(a => a.kind === 'keep');
  const selectedFixes = annotations.filter(
    a => a.kind === 'fix' && selectedAnnotationIds.includes(a.id)
  );

  // Build "KEEP / PERTAHANKAN" lines from strong visual dimensions (>= 78) + strengths + keep pins
  const strongDims = audit.dimensions.filter(d => d.score >= 78);
  const keepBullets: string[] = [];

  if (brandBrain.primaryColors.length > 0) {
    keepBullets.push(
      language === 'en-id'
        ? `Brand color palette: ${brandBrain.primaryColors.join(', ')}`
        : `Palet warna resmi brand: ${brandBrain.primaryColors.join(', ')}`
    );
  }
  if (brandBrain.typographyDisplay || brandBrain.typographyBody) {
    keepBullets.push(
      language === 'en-id'
        ? `Typography pairing: ${brandBrain.typographyDisplay || 'Display Serif'} (headline) + ${brandBrain.typographyBody || 'Clean Sans'} (body/labels)`
        : `Tipografi resmi: ${brandBrain.typographyDisplay || 'Display'} (judul) + ${brandBrain.typographyBody || 'Body'} (teks pendukung)`
    );
  }
  if (brandBrain.photographyDirection) {
    keepBullets.push(
      language === 'en-id'
        ? `Photography lighting & mood: ${brandBrain.photographyDirection}`
        : `Pencahayaan & mood foto: ${brandBrain.photographyDirection}`
    );
  }
  for (const dim of strongDims) {
    keepBullets.push(`${dim.label} (${dim.score}/100): ${dim.note}`);
  }
  for (const k of keepAnnotations) {
    keepBullets.push(
      `[Pin #${k.pinNumber} - ${describeBoxPosition(k.box, language === 'en-id' ? 'en' : 'id')}] ${k.areaLabel}: ${k.instruction}`
    );
  }
  for (const s of (audit.strengths || []).slice(0, 3)) {
    if (!keepBullets.some(b => b.includes(s.slice(0, 28)))) {
      keepBullets.push(s);
    }
  }

  // Build "EDIT / UBAH" lines from selected fix pins + selected copy revision slots + segment clash
  const editBullets: string[] = [];
  if (includeSegmentSplit && audit.segmentClashDetected && audit.segmentClashRecommendation) {
    editBullets.push(
      language === 'en-id'
        ? `RESOLVE SKU SEGMENT CLASH: ${audit.segmentClashRecommendation}`
        : `ATASI TABRAKAN SEGMEN SKU: ${audit.segmentClashRecommendation}`
    );
  }

  for (const fix of selectedFixes) {
    const pos = describeBoxPosition(fix.box, language === 'en-id' ? 'en' : 'id');
    editBullets.push(`[Pin #${fix.pinNumber} - ${pos}] ${fix.areaLabel}: ${fix.instruction}`);
  }

  const kit = audit.copyRevisionKit;
  if (kit) {
    for (const key of selectedCopyKeys) {
      const pair = kit[key];
      if (!pair) continue;
      const lbl = language === 'en-id' ? COPY_KIT_LABELS[key].enLabel : COPY_KIT_LABELS[key].idLabel;
      editBullets.push(
        language === 'en-id'
          ? `${lbl}: Replace "${pair.before}" -> with exact Indonesian text "${pair.after}"`
          : `${lbl}: Ganti "${pair.before}" -> menjadi "${pair.after}"`
      );
    }
  }

  if (editBullets.length === 0) {
    editBullets.push(
      language === 'en-id'
        ? 'Sharpen top headline hierarchy, add clear variant pricing, and improve mobile legibility.'
        : 'Pertajam hierarki headline atas, lengkapi harga varian, dan tingkatkan keterbacaan di layar ponsel.'
    );
  }

  const avoidRule =
    brandBrain.avoidWords.length > 0
      ? brandBrain.avoidWords.join(', ')
      : 'klaim obat/menyembuhkan penyakit, nomor izin palsu';

  // ------------------------------------------------------------------
  // PRESET 1: GEMINI IMAGE EDIT (UTUH — PERTAHANKAN VS UBAH)
  // ------------------------------------------------------------------
  if (preset === 'gemini-edit') {
    if (language === 'en-id') {
      const prompt = [
        `[ATTACH THE ORIGINAL "${audit.assetTitle}" IMAGE TOGETHER WITH THIS PROMPT IN GEMINI]`,
        '',
        `ROLE: Senior Packaging & Commercial Art Director. Edit the attached "${brief.brandName}" (${audit.assetTitle}) image with surgical precision. Preserve what already works well and ONLY apply the requested revisions below.`,
        '',
        `=== 1. KEEP & PRESERVE (DO NOT CHANGE) ===`,
        ...keepBullets.map(b => `- ${b}`),
        `- Keep the brand logo proportions, bottle/packaging geometry, and natural product realism 100% consistent.`,
        '',
        `=== 2. APPLY ONLY THESE REVISIONS ===`,
        ...editBullets.map((b, i) => `${i + 1}. ${b}`),
        '',
        `=== 3. TYPOGRAPHY, COMPLIANCE & QUALITY GUARDRAILS ===`,
        `- Render all Indonesian text accurately with crisp contrast, generous margins, and high mobile readability.`,
        `- Do NOT invent fake BPOM/P-IRT/Halal numbers or prices; if a text contains "[Wajib Verifikasi Klien]", leave a clean visual placeholder badge/box ready for final typography.`,
        `- Strictly AVOID: ${avoidRule}.`,
        `- Output a clean, studio-grade commercial layout with zero distorted text or artifacts.`,
      ].join('\n');

      return {
        primaryTitle: 'Prompt Edit Gambar — Gemini (Instruksi Inggris + Teks Indonesia)',
        primaryPrompt: prompt,
      };
    }

    const promptId = [
      `[LAMPIRKAN GAMBAR ASLI "${audit.assetTitle}" BERSAMA PROMPT INI DI GEMINI]`,
      '',
      `PERAN: Art Director Kemasan & Desain Komersial Senior. Edit gambar "${brief.brandName}" (${audit.assetTitle}) terlampir secara terarah: PERTAHANKAN semua elemen visual yang sudah bagus, dan HANYA UBAH bagian yang diminta di bawah ini.`,
      '',
      `=== 1. WAJIB DIPERTAHANKAN (JANGAN DIUBAH) ===`,
      ...keepBullets.map(b => `- ${b}`),
      `- Pertahankan proporsi logo brand, bentuk kemasan utama, dan tampilan produk agar tetap realistis & konsisten.`,
      '',
      `=== 2. PERBAIKAN YANG HARUS DITERAPKAN ===`,
      ...editBullets.map((b, i) => `${i + 1}. ${b}`),
      '',
      `=== 3. ATURAN TIPOGRAFI & KEPATUHAN ===`,
      `- Tampilkan seluruh teks Bahasa Indonesia dengan kontras tajam, rapi, dan mudah dibaca di layar HP.`,
      `- JANGAN mengarang nomor BPOM/P-IRT/Halal atau angka harga; untuk bagian bertanda "[Wajib Verifikasi Klien]", sediakan slot badge/label bersih yang siap diisi angka resmi.`,
      `- Hindari total: ${avoidRule}.`,
    ].join('\n');

    return {
      primaryTitle: 'Prompt Edit Gambar — Gemini (Full Bahasa Indonesia)',
      primaryPrompt: promptId,
    };
  }

  // ------------------------------------------------------------------
  // PRESET 2: GOOGLE FLOW / PRODUCT SCENE DIRECTION
  // ------------------------------------------------------------------
  if (preset === 'google-flow') {
    const retailSegment =
      brandBrain.packagingVP?.segments?.retail ||
      'Kemasan ritel harian dengan staging bersih dan hangat.';
    const hook =
      kit?.frontHeadline?.after ||
      brandBrain.packagingVP?.frontOfPack?.primaryHook ||
      brandBrain.tagline;

    const prompt =
      language === 'en-id'
        ? [
            `[GOOGLE FLOW / WHISK / IMAGEN — PRODUCT SCENE & POSTER RE-STAGE]`,
            `Reference: Upload the original "${brief.brandName}" bottle/product image as Subject Reference.`,
            '',
            `SCENE & COMPOSITION:`,
            `- Commercial editorial product photography for "${brief.brandName}" (${brief.category || 'Packaging'}).`,
            `- Keep authentic hero packaging from the reference image cleanly centered/grouped on the podium.`,
            audit.segmentClashDetected && includeSegmentSplit
              ? `- REMOVE any clashing industrial/bulk containers from this frame; keep ONLY harmonious retail hero SKUs (${retailSegment}).`
              : `- Maintain clean hero SKU staging with balanced breathing room.`,
            `- Reserve clean, uncluttered negative space at the top (25% height) and bottom bar (15% height) so crisp typography ("${hook}") and trust badges can sit cleanly without overlapping products.`,
            '',
            `LIGHTING, PALETTE & MOOD (LOCKED FROM BRAND BRAIN):`,
            `- Lighting & photography style: ${brandBrain.photographyDirection || 'Warm natural morning sunlight, soft dappled shadows, clean studio realism'}`,
            `- Official brand palette accents: ${brandBrain.primaryColors.join(', ') || 'Natural organic tones'}`,
            ...keepAnnotations.map(k => `- Preserve: ${k.areaLabel} (${k.instruction})`),
            '',
            `VISUAL IMPROVEMENTS TO APPLY:`,
            ...selectedFixes.map(f => `- ${f.areaLabel}: ${f.instruction}`),
            `- Avoid cluttered text baked into small product labels; prioritize photorealistic glass/packaging texture, crisp reflections, and authentic natural props.`,
          ].join('\n')
        : [
            `[GOOGLE FLOW / SCENE PRODUK — RE-STAGING VISUAL KEMASAN]`,
            `Referensi: Unggah foto produk/botol "${brief.brandName}" sebagai Subject Reference.`,
            '',
            `KOMPOSISI & ADEGAN:`,
            `- Foto produk komersial editorial untuk "${brief.brandName}" (${brief.category || 'Kemasan'}).`,
            `- Pertahankan bentuk botol/kemasan utama dari referensi agar tetap autentik dan tajam.`,
            audit.segmentClashDetected && includeSegmentSplit
              ? `- HILANGKAN kemasan curah/jerigen industri yang bertabrakan dari frame ini; fokus HANYA pada lini ritel yang serasi (${retailSegment}).`
              : `- Jaga penataan produk utama tetap bersih dan seimbang.`,
            `- Sisakan ruang kosong (negative space) yang bersih di 25% area atas dan 15% area bawah untuk menempatkan headline "${hook}", harga varian, dan badge legalitas resmi.`,
            '',
            `PENCAHAYAAN, PALET & MOOD (DIKUNCI DARI BRAND BRAIN):`,
            `- Arah fotografi: ${brandBrain.photographyDirection || 'Cahaya pagi alami hangat, bayangan lembut, nuansa bersih & premium'}`,
            `- Aksen palet warna brand: ${brandBrain.primaryColors.join(', ') || '-'}`,
            '',
            `PERBAIKAN VISUAL:`,
            ...selectedFixes.map(f => `- ${f.areaLabel}: ${f.instruction}`),
          ].join('\n');

    return {
      primaryTitle: 'Prompt Scene & Produk — Google Flow / Imagen',
      primaryPrompt: prompt,
    };
  }

  // ------------------------------------------------------------------
  // PRESET 3: SPLIT POSTER RETAIL VS POSTER B2B (SEGMENT CLASH FIX)
  // ------------------------------------------------------------------
  if (preset === 'split-retail-b2b') {
    const retailFocus =
      brandBrain.packagingVP?.segments?.retail ||
      'Fokus pembeli harian & keluarga (botol kecil, sedang, hingga 1 Liter paling hemat).';
    const b2bFocus =
      brandBrain.packagingVP?.segments?.b2bWholesale ||
      'Fokus mitra usaha, kafe, katering, dan reseller (kemasan curah/jerigen grosir).';
    const headlineAfter =
      kit?.frontHeadline?.after || brandBrain.packagingVP?.frontOfPack?.primaryHook || brief.brandName;
    const proofAfter =
      kit?.proofSubheadline?.after || brandBrain.packagingVP?.frontOfPack?.technicalProof || brandBrain.usp;
    const priceAfter =
      kit?.priceVariantLabel?.after || 'Tampilkan harga tiap varian + highlight varian paling hemat';
    const trustAfter =
      kit?.trustSignals?.after || 'Slot Logo + Nomor Resmi BPOM/P-IRT & Halal [Wajib Verifikasi Klien]';
    const ctaAfter =
      kit?.footerCta?.after || 'Order via WhatsApp & Marketplace Resmi';

    const retailPrompt = [
      `[POSTER A — KHUSUS SEGMEN RETAIL & HAMPERS]`,
      `Attach the original "${brief.brandName}" poster as reference.`,
      '',
      `GOAL: Create a clean RETAIL & FAMILY-FOCUSED poster by REMOVING industrial/bulk B2B containers (e.g. blue 30L jerrycan) completely from the frame.`,
      '',
      `1. KEEP FROM ORIGINAL:`,
      `- Keep the retail bottles/packs, warm morning sunlight lighting, travertine podium, fresh props, brand logo, and official palette (${brandBrain.primaryColors.join(', ')}).`,
      `- Retail segment focus: ${retailFocus}`,
      '',
      `2. REPLACE & ADD (EXACT INDONESIAN COPY):`,
      `- Top Headline (large, high contrast): "${headlineAfter}"`,
      `- Sub-headline Technical Proof: "${proofAfter}"`,
      `- Price Anchoring Callout (highlight best-value bottle): "${priceAfter}"`,
      `- Trust Signals (replace abstract icons): "${trustAfter}"`,
      `- Bottom Mobile-Legible CTA Bar: "${ctaAfter}"`,
      '',
      `3. GUARDRAILS:`,
      `- Keep layout airy, aspirational, and readable on a smartphone thumbnail.`,
      `- Do NOT fabricate permit numbers or medical cure claims (${avoidRule}).`,
    ].join('\n');

    const b2bPrompt = [
      `[POSTER B — KHUSUS SEGMEN B2B, GROSIR & MITRA USAHA]`,
      `Attach the original "${brief.brandName}" bulk/jerrycan SKU photo as reference.`,
      '',
      `GOAL: Create a dedicated B2B / WHOLESALE / HORECA supply poster focused exclusively on bulk packaging (without mixing aesthetic small gift bottles).`,
      '',
      `1. VISUAL DIRECTION:`,
      `- Clean, trustworthy commercial supply look using brand primary dark/neutral tones (${brandBrain.primaryColors.join(', ')}) with high-contrast label legibility.`,
      `- B2B segment focus: ${b2bFocus}`,
      `- Feature the bulk/jerrycan SKU prominently with clear capacity callout and clean kitchen/supply-chain confidence.`,
      '',
      `2. B2B SILENT SELLING COPY (INDONESIAN):`,
      `- Top Headline: "Pasokan Grosir ${brief.brandName} — ${brandBrain.packagingVP?.frontOfPack?.primaryHook || '100% Murni & Konsisten'}"`,
      `- Technical & Supply Proof: "${proofAfter} | Pasokan langsung produsen untuk Kafe, Katering, & Reseller"`,
      `- Pricing / MOQ Slot: "Harga Grosir & MOQ Khusus Mitra [Wajib Verifikasi Klien] · Hemat Biaya Bahan Baku"`,
      `- Official Legality & Food-Grade Slot: "${trustAfter}"`,
      `- B2B CTA Bar: "Minta Pricelist Grosir & Sampel via WA Bisnis [Wajib Verifikasi Klien]"`,
      '',
      `3. GUARDRAILS:`,
      `- High readability on WhatsApp broadcast & mobile catalog.`,
      `- Avoid medical cure claims (${avoidRule}).`,
    ].join('\n');

    return {
      primaryTitle: 'Prompt A — Poster Retail & Hampers (Bebas Jerigen B2B)',
      primaryPrompt: retailPrompt,
      secondaryTitle: 'Prompt B — Poster B2B & Grosir (Khusus Mitra Usaha)',
      secondaryPrompt: b2bPrompt,
    };
  }

  // ------------------------------------------------------------------
  // PRESET 4: BRIEF REVISI DESAINER (FIGMA / CANVA / ILLUSTRATOR / WA)
  // ------------------------------------------------------------------
  const designerBrief = [
    `BRIEF REVISI DESAIN — ${brief.brandName.toUpperCase()} (${audit.assetTitle})`,
    `Skor Saat Ini: Identitas Visual ${audit.visualConsistencyScore ?? audit.overallScore}/100 | VP & Silent Selling ${audit.silentSellingScore ?? audit.overallScore}/100`,
    '',
    `A. ELEMEN YANG SUDAH BAGUS (PERTAHANKAN):`,
    ...keepBullets.map(b => `- ${b}`),
    '',
    `B. DAFTAR PERBAIKAN WAJIB (SESUAI PIN REDLINE):`,
    ...editBullets.map((b, i) => `${i + 1}. ${b}`),
    '',
    `C. CATATAN KEPATUHAN:`,
    `- Jangan mengarang nomor BPOM/P-IRT/Halal atau angka harga yang bertanda [Wajib Verifikasi Klien].`,
    `- Hindari kata/klaim terlarang: ${avoidRule}.`,
  ].join('\n');

  return {
    primaryTitle: 'Brief Revisi Desainer (Siap Tempel ke WhatsApp / Figma / Canva)',
    primaryPrompt: designerBrief,
  };
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Exports a crisp annotated PNG image showing the original artwork with numbered
 * Redline bounding boxes (red/amber = Fix, emerald = Keep) plus a clean legend panel below.
 */
export async function exportRedlinePng(
  imageDataUrl: string,
  annotations: VisualAuditAnnotation[],
  assetTitle: string,
  brandName: string
): Promise<void> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Gagal memuat gambar aset untuk ekspor redline.'));
    el.src = imageDataUrl;
  });

  const targetImgW = Math.max(1080, Math.min(1800, img.naturalWidth || 1200));
  const scale = targetImgW / (img.naturalWidth || targetImgW);
  const targetImgH = Math.round((img.naturalHeight || 1080) * scale);

  const padding = 36;
  const headerH = 84;
  const canvasW = targetImgW + padding * 2;

  // Pre-measure legend lines using a temp canvas
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) throw new Error('Canvas 2D tidak tersedia.');

  mCtx.font = '500 20px system-ui, -apple-system, sans-serif';
  const legendTextMaxW = canvasW - padding * 2 - 72;
  const legendItems = annotations.map(ann => {
    const prefix = ann.kind === 'keep' ? 'PERTAHANKAN' : 'PERBAIKI';
    const title = `${prefix} · ${ann.areaLabel}`;
    const descLines = wrapCanvasText(mCtx, ann.instruction, legendTextMaxW);
    return { ann, title, descLines, itemH: 34 + descLines.length * 26 + 18 };
  });

  const legendHeaderH = annotations.length > 0 ? 52 : 0;
  const legendTotalH =
    legendHeaderH + legendItems.reduce((sum, it) => sum + it.itemH + 10, 0) + (annotations.length > 0 ? 24 : 0);

  const canvasH = headerH + targetImgH + padding + legendTotalH;
  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Gagal membuat konteks Canvas 2D.');

  // Background
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Top red accent bar
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, canvasW, 6);

  // Header text
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(`PETA REVISI VISUAL (REDLINE) — ${brandName}`, padding, 46);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `Aset: ${assetTitle}  |  Merah/Oranye = Perbaiki  ·  Hijau = Pertahankan`,
    padding,
    72
  );

  // Draw original artwork
  const imgX = padding;
  const imgY = headerH;
  ctx.drawImage(img, imgX, imgY, targetImgW, targetImgH);

  // Draw bounding boxes & pins
  for (const ann of annotations) {
    const [ymin, xmin, ymax, xmax] = ann.box;
    const bx = imgX + (xmin / 1000) * targetImgW;
    const by = imgY + (ymin / 1000) * targetImgH;
    const bw = Math.max(24, ((xmax - xmin) / 1000) * targetImgW);
    const bh = Math.max(24, ((ymax - ymin) / 1000) * targetImgH);

    const strokeColor =
      ann.kind === 'keep'
        ? '#10b981'
        : ann.priority === 'high'
          ? '#ef4444'
          : '#f59e0b';
    const fillColor =
      ann.kind === 'keep'
        ? 'rgba(16, 185, 129, 0.14)'
        : ann.priority === 'high'
          ? 'rgba(239, 68, 68, 0.16)'
          : 'rgba(245, 158, 11, 0.16)';

    // Translucent fill + crisp stroke
    ctx.fillStyle = fillColor;
    ctx.fillRect(bx, by, bw, bh);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3.5;
    if (ann.kind === 'keep') {
      ctx.setLineDash([10, 6]);
    } else {
      ctx.setLineDash([]);
    }
    ctx.strokeRect(bx, by, bw, bh);
    ctx.setLineDash([]);

    // Numbered circular pin at top-left corner of box
    const pinR = 20;
    const pinX = Math.max(imgX + pinR + 4, Math.min(imgX + targetImgW - pinR - 4, bx + 4));
    const pinY = Math.max(imgY + pinR + 4, Math.min(imgY + targetImgH - pinR - 4, by + 4));

    ctx.beginPath();
    ctx.arc(pinX, pinY, pinR + 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(pinX, pinY, pinR, 0, Math.PI * 2);
    ctx.fillStyle = strokeColor;
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(ann.pinNumber), pinX, pinY + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // Draw Legend Panel below image
  if (legendItems.length > 0) {
    let ly = imgY + targetImgH + 34;
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('CATATAN REVISI & AREA DIPERTAHANKAN', padding, ly);
    ly += 24;

    for (const item of legendItems) {
      const { ann, title, descLines, itemH } = item;
      const badgeColor =
        ann.kind === 'keep'
          ? '#10b981'
          : ann.priority === 'high'
            ? '#ef4444'
            : '#f59e0b';

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(padding, ly, canvasW - padding * 2, itemH);
      ctx.fillStyle = badgeColor;
      ctx.fillRect(padding, ly, 6, itemH);

      // Pin circle in legend
      const lPinX = padding + 32;
      const lPinY = ly + 28;
      ctx.beginPath();
      ctx.arc(lPinX, lPinY, 15, 0, Math.PI * 2);
      ctx.fillStyle = badgeColor;
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 16px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(ann.pinNumber), lPinX, lPinY + 1);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      // Title
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(title, padding + 60, ly + 32);

      // Description lines
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 19px system-ui, -apple-system, sans-serif';
      descLines.forEach((line, i) => {
        ctx.fillText(line, padding + 60, ly + 60 + i * 26);
      });

      ly += itemH + 10;
    }
  }

  const safeSlug = `${brandName}-${assetTitle}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `redline-revisi-${safeSlug}.png`;
  link.click();
}
