import { jsPDF } from 'jspdf';
import { BrandAuditRecord, BrandBrainProfile, BriefProject } from '../types';
import { AUDIT_CHANNEL_MAP } from './brandBrainDefaults';

function verdictLabel(verdict: BrandAuditRecord['verdict']): string {
  if (verdict === 'on-brand') return 'SELARAS (ON-BRAND)';
  if (verdict === 'needs-adjustment') return 'PERLU PENYESUAIAN';
  return 'MENYIMPANG (OFF-BRAND)';
}

/**
 * Generates a client-ready PDF report featuring Dual Scoring (Visual Identity + Silent Selling),
 * 3 VP Tests verdict, Before->After Copy Revision Kit, and multi-channel summary.
 */
export function exportBrandAuditPdf(
  brief: BriefProject,
  brandBrain: BrandBrainProfile,
  audits: BrandAuditRecord[],
  selectedAudit?: BrandAuditRecord | null
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const maxWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  // Header bar
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setFillColor(220, 38, 38);
  doc.rect(0, 0, pageWidth, 2.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text('LAPORAN DUAL AUDIT: IDENTITAS VISUAL & SILENT SELLING', margin, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${brief.brandName}  |  ${brief.clientName}  |  ${brief.briefNumber}`,
    margin,
    20
  );
  doc.text(
    `Tanggal cetak: ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}`,
    margin,
    25.5
  );

  y = 38;
  doc.setTextColor(15, 23, 42);

  // Brand Brain & Packaging VP Snapshot
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Acuan Brand Brain & Packaging Value Proposition', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const brainLines = [
    `Hook Panel Depan: ${brandBrain.packagingVP?.frontOfPack?.primaryHook || brandBrain.tagline || '-'}`,
    `Bukti Teknis: ${brandBrain.packagingVP?.frontOfPack?.technicalProof || brandBrain.usp || '-'}`,
    `Palet Warna: ${brandBrain.primaryColors.join(' · ') || '-'}`,
    `Tipografi: ${brandBrain.typographyDisplay} / ${brandBrain.typographyBody}`,
  ];
  for (const line of brainLines) {
    const wrapped = doc.splitTextToSize(line, maxWidth);
    ensureSpace(wrapped.length * 4.2 + 1);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 4.2 + 1;
  }

  y += 3;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // Cross-Channel Summary
  if (audits.length > 0) {
    const avg = Math.round(audits.reduce((sum, a) => sum + a.overallScore, 0) / audits.length);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`Ringkasan Lintas Kanal (${audits.length} Aset • Gabungan ${avg}/100)`, margin, y);
    y += 5.5;

    doc.setFontSize(8.5);
    for (const item of audits) {
      ensureSpace(6);
      const chLabel = AUDIT_CHANNEL_MAP[item.channel]?.shortLabel || item.channel;
      const vis = item.visualConsistencyScore ?? item.overallScore;
      const ss = item.silentSellingScore ?? item.overallScore;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`[${chLabel}] ${item.assetTitle.slice(0, 48)}`, margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(`Visual ${vis} | VP ${ss} — ${verdictLabel(item.verdict)}`, pageWidth - margin, y, { align: 'right' });
      y += 5;
    }
    y += 4;
  }

  // Detailed sections
  const targets = selectedAudit ? [selectedAudit] : audits;
  for (const record of targets) {
    ensureSpace(35);
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 7;

    const chName = AUDIT_CHANNEL_MAP[record.channel]?.label || record.channel;
    const vis = record.visualConsistencyScore ?? record.overallScore;
    const ss = record.silentSellingScore ?? record.overallScore;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`${record.assetTitle} (${chName})`, margin, y);
    y += 5.5;

    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Skor 1 (Identitas Visual): ${vis}/100    |    Skor 2 (VP & Silent Selling): ${ss}/100`,
      margin,
      y
    );
    y += 5.5;

    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const summaryWrapped = doc.splitTextToSize(record.executiveSummary, maxWidth);
    ensureSpace(summaryWrapped.length * 4.2 + 2);
    doc.text(summaryWrapped, margin, y);
    y += summaryWrapped.length * 4.2 + 3;

    if (record.segmentClashDetected && record.segmentClashRecommendation) {
      const clashLine = `PERINGATAN TABRAKAN SEGMEN SKU: ${record.segmentClashRecommendation}`;
      const wrapped = doc.splitTextToSize(clashLine, maxWidth);
      ensureSpace(wrapped.length * 4.2 + 2);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(180, 83, 9);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 4.2 + 2.5;
    }

    // Silent Selling 5 params
    if (record.silentSellingDimensions && record.silentSellingDimensions.length > 0) {
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('Skor 2 — Audit 5 Parameter Silent Selling:', margin, y);
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      for (const dim of record.silentSellingDimensions) {
        const dimLine = `• ${dim.label}: ${dim.score}/100 — ${dim.note}`;
        const wrapped = doc.splitTextToSize(dimLine, maxWidth - 2);
        ensureSpace(wrapped.length * 4 + 1.5);
        doc.setTextColor(51, 65, 85);
        doc.text(wrapped, margin + 2, y);
        y += wrapped.length * 4 + 1.5;
      }
      y += 2;
    }

    // Visual 6 dimensions
    ensureSpace(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Skor 1 — Audit 6 Dimensi Identitas Visual:', margin, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    for (const dim of record.dimensions) {
      const dimLine = `• ${dim.label}: ${dim.score}/100 — ${dim.note}`;
      const wrapped = doc.splitTextToSize(dimLine, maxWidth - 2);
      ensureSpace(wrapped.length * 4 + 1.5);
      doc.setTextColor(51, 65, 85);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 4 + 1.5;
    }

    // 3 VP Tests Verdict
    if (record.vpTests) {
      y += 2;
      ensureSpace(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('Vonis 3 Alat Uji Value Proposition:', margin, y);
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      const tests = [
        `1. Uji "Lalu Kenapa?": [${record.vpTests.soWhat.verdict}] ${record.vpTests.soWhat.reason}`,
        `2. Uji "Bisa Dibantah?": [${record.vpTests.provable.verdict}] ${record.vpTests.provable.reason}`,
        `3. Uji "Bisa Ditiru Pesaing?": [${record.vpTests.competitorCopyable.verdict}] ${record.vpTests.competitorCopyable.reason}`,
      ];
      for (const t of tests) {
        const wrapped = doc.splitTextToSize(t, maxWidth - 2);
        ensureSpace(wrapped.length * 4 + 1.5);
        doc.setTextColor(51, 65, 85);
        doc.text(wrapped, margin + 2, y);
        y += wrapped.length * 4 + 1.5;
      }
    }

    // Before -> After Copy Revision Kit
    if (record.copyRevisionKit) {
      y += 2;
      ensureSpace(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('Paket Revisi Teks Desain (Before -> After Tanpa Foto Ulang):', margin, y);
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      const kit = record.copyRevisionKit;
      const entries = [
        { label: 'Headline Depan', pair: kit.frontHeadline },
        { label: 'Sub-headline Bukti', pair: kit.proofSubheadline },
        { label: 'Label Harga/Varian', pair: kit.priceVariantLabel },
        { label: 'Trust Signals', pair: kit.trustSignals },
        { label: 'Footer CTA', pair: kit.footerCta },
      ];
      for (const e of entries) {
        const line = `• ${e.label} | Before: ${e.pair.before}  ==>  After: ${e.pair.after}`;
        const wrapped = doc.splitTextToSize(line, maxWidth - 2);
        ensureSpace(wrapped.length * 4 + 1.5);
        doc.setTextColor(51, 65, 85);
        doc.text(wrapped, margin + 2, y);
        y += wrapped.length * 4 + 1.5;
      }
    }

    if (record.actionItems.length > 0) {
      y += 2;
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('Checklist Perbaikan Desainer:', margin, y);
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      for (const act of record.actionItems) {
        const prefix = act.done ? '[SELESAI]' : `[${act.priority.toUpperCase()}]`;
        const line = `${prefix} ${act.title} — ${act.detail}`;
        const wrapped = doc.splitTextToSize(line, maxWidth - 2);
        ensureSpace(wrapped.length * 4 + 1.5);
        doc.text(wrapped, margin + 2, y);
        y += wrapped.length * 4 + 1.5;
      }
    }

    y += 4;
  }

  const safeSlug = brief.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`dual-brand-audit-${safeSlug}.pdf`);
}
