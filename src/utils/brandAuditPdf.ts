import { jsPDF } from 'jspdf';
import { BrandAuditRecord, BrandBrainProfile, BriefProject } from '../types';
import { AUDIT_CHANNEL_MAP } from './brandBrainDefaults';

function verdictLabel(verdict: BrandAuditRecord['verdict']): string {
  if (verdict === 'on-brand') return 'SELARAS (ON-BRAND)';
  if (verdict === 'needs-adjustment') return 'PERLU PENYESUAIAN';
  return 'MENYIMPANG (OFF-BRAND)';
}

/**
 * Generates a clean, client-ready PDF report for a single audit or multi-channel scorecard.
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
  doc.setFontSize(14);
  doc.text('LAPORAN AUDIT KONSISTENSI BRAND', margin, 13);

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

  // Brand Brain Snapshot
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Acuan Brand Brain Aktif', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const brainLines = [
    `Tagline: ${brandBrain.tagline || '-'}`,
    `USP: ${brandBrain.usp || '-'}`,
    `Tone of Voice: ${brandBrain.toneOfVoice || '-'}`,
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

  // Cross-Channel Summary if multiple audits exist
  if (audits.length > 0) {
    const avg = Math.round(audits.reduce((sum, a) => sum + a.overallScore, 0) / audits.length);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`Ringkasan Lintas Kanal (${audits.length} Aset • Rata-rata ${avg}/100)`, margin, y);
    y += 6;

    doc.setFontSize(8.5);
    for (const item of audits) {
      ensureSpace(6);
      const chLabel = AUDIT_CHANNEL_MAP[item.channel]?.shortLabel || item.channel;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`[${chLabel}] ${item.assetTitle.slice(0, 58)}`, margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(`${item.overallScore}/100  —  ${verdictLabel(item.verdict)}`, pageWidth - margin, y, { align: 'right' });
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
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`${record.assetTitle} (${chName})`, margin, y);
    y += 5;

    doc.setFontSize(9.5);
    if (record.overallScore >= 80) doc.setTextColor(22, 163, 74);
    else if (record.overallScore >= 60) doc.setTextColor(217, 119, 6);
    else doc.setTextColor(220, 38, 38);
    doc.text(`Skor Kesesuaian: ${record.overallScore}/100  —  ${verdictLabel(record.verdict)}`, margin, y);
    y += 5.5;

    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const summaryWrapped = doc.splitTextToSize(record.executiveSummary, maxWidth);
    ensureSpace(summaryWrapped.length * 4.2 + 2);
    doc.text(summaryWrapped, margin, y);
    y += summaryWrapped.length * 4.2 + 3;

    // Dimensions
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Skor Per Dimensi:', margin, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    for (const dim of record.dimensions) {
      const dimLine = `${dim.label}: ${dim.score}/100 — ${dim.note}`;
      const wrapped = doc.splitTextToSize(dimLine, maxWidth - 2);
      ensureSpace(wrapped.length * 4 + 1.5);
      doc.setTextColor(51, 65, 85);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 4 + 1.5;
    }

    if (record.deviations.length > 0) {
      y += 2;
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(185, 28, 28);
      doc.text('Temuan Deviasi:', margin, y);
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      for (const dev of record.deviations) {
        const line = `• [${dev.severity.toUpperCase()}] ${dev.area}: ${dev.issue} (${dev.evidence})`;
        const wrapped = doc.splitTextToSize(line, maxWidth - 2);
        ensureSpace(wrapped.length * 4 + 1.5);
        doc.text(wrapped, margin + 2, y);
        y += wrapped.length * 4 + 1.5;
      }
    }

    if (record.actionItems.length > 0) {
      y += 2;
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('Rekomendasi Perbaikan:', margin, y);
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
  doc.save(`brand-audit-${safeSlug}.pdf`);
}
