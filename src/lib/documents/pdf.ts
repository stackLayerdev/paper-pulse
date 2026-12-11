import { jsPDF } from 'jspdf';
import type { ResearchReport } from '@/types/domain';

export function generateResearchReportPdf(report: ResearchReport): Blob {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  const ensureSpace = (needed = 24) => {
    if (y + needed > pageHeight - 52) {
      doc.addPage();
      y = 52;
    }
  };

  const addHeading = (text: string, size = 14) => {
    ensureSpace(32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(size);
    doc.setTextColor(30, 30, 40);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    doc.text(lines, margin, y);
    y += lines.length * (size * 1.3) + 6;
  };

  const addBody = (text: string, size = 10, color: [number, number, number] = [60, 60, 70]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(size * 1.45);
      doc.text(line, margin, y);
      y += size * 1.45;
    }
    y += 4;
  };

  // Header
  addHeading(report.title, 18);
  addBody(`Original Query: ${report.originalQuery}`, 9, [100, 100, 115]);
  addBody(
    `Generated: ${new Date(report.generatedAt).toLocaleString()} | Keywords: ${
      report.scopeAndKeywords.join(', ') || 'General'
    }`,
    9,
    [100, 100, 115]
  );
  y += 6;

  addHeading('Executive Summary', 13);
  addBody(report.executiveSummary);

  addHeading(`Selected Papers (${report.selectedPapers.length})`, 13);
  report.selectedPapers.forEach((p, idx) => {
    addHeading(`${idx + 1}. ${p.title}`, 11);
    addBody(
      `Authors: ${p.authors.join(', ') || 'Not listed'} | ${p.venue} (${p.year}) | Citations: ${p.citationCount}`,
      9,
      [90, 90, 105]
    );
    if (p.doi) addBody(`DOI: https://doi.org/${p.doi}`, 9, [79, 70, 229]);
    addBody(`Source URL: ${p.url}`, 9, [79, 70, 229]);
    if (p.keyFindings) addBody(`Findings: ${p.keyFindings}`);
    if (p.limitations) addBody(`Basis/Limitations: ${p.limitations}`, 9, [110, 110, 120]);
  });

  addHeading('Comparison & Synthesis', 13);
  addBody(report.comparisonSummary);

  addHeading('Research Gaps', 13);
  report.researchGaps.forEach((g) => addBody(`• ${g}`));

  addHeading('Key Conclusions', 13);
  report.conclusions.forEach((c) => addBody(`• ${c}`));

  addHeading('References', 13);
  report.references.forEach((ref) => {
    addBody(`[${ref.index}] ${ref.citation} (${ref.url})`, 9);
  });

  return doc.output('blob');
}

export function downloadResearchReportPdf(report: ResearchReport) {
  const blob = generateResearchReportPdf(report);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = report.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  a.href = url;
  a.download = `${safeName || 'research-report'}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
