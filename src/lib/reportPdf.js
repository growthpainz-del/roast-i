import { jsPDF } from 'jspdf';

const pdfSafe = (s) => String(s)
  .replace(/→/g, '->').replace(/Δ/g, 'Delta')
  .replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/≠/g, '!=')
  .replace(/[^\x00-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, '?');

/**
 * Shared PDF exporter for report-style documents (title, subtitle, sections of
 * { title, body: [{ h, p }] }). Used by the Status Report page; the Technical
 * Manual keeps its own exporter so its layout is never disturbed by report needs.
 */
export function exportReportPDF({ title, subtitle, filename, footerLabel, sections }) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxW = pageW - margin * 2;
  let y = margin;

  const ensureSpace = (h) => {
    if (y + h > pageH - margin) { doc.addPage(); y = margin; }
  };

  // Title block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(0, 0, 0);
  const titleLines = doc.splitTextToSize(pdfSafe(title), maxW);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 24;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.text(pdfSafe(subtitle), margin, y);
  y += 16;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, y, margin + maxW, y);
  y += 18;

  sections.forEach((s) => {
    // Section title
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(20, 20, 20);
    const sectionTitleLines = doc.splitTextToSize(pdfSafe(s.title), maxW);
    doc.text(sectionTitleLines, margin, y);
    y += sectionTitleLines.length * 16 + 4;

    (s.body || []).forEach((item) => {
      // Sub-heading
      ensureSpace(20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(40, 40, 40);
      const headLines = doc.splitTextToSize(pdfSafe(`> ${item.h}`), maxW);
      ensureSpace(headLines.length * 12 + 8);
      doc.text(headLines, margin, y);
      y += headLines.length * 12 + 2;
      // Body
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(70, 70, 70);
      const bodyLines = doc.splitTextToSize(pdfSafe(item.p), maxW);
      bodyLines.forEach((line) => {
        ensureSpace(12);
        doc.text(line, margin, y);
        y += 12;
      });
      y += 6;
    });
    y += 8;
  });

  // Footer on every page
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text(`${footerLabel}  ·  Page ${i} of ${pageCount}`, margin, pageH - 20);
  }

  doc.save(filename);
}