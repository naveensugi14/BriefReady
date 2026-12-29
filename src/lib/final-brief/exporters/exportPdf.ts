import { jsPDF } from 'jspdf';
import {
  REQUIREMENT_CATEGORY_LABELS,
  type FinalBriefDocument,
} from '../../../types/brief.js';
import { buildSafeFilename, triggerBlobDownload, type DownloadResult } from './download.js';

const PAGE_W = 210; // A4 mm
const PAGE_H = 297;
const MARGIN_X = 18;
const MARGIN_TOP = 24;
const MARGIN_BOTTOM = 20;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const COLOR_DARK = [15, 23, 42] as const; // slate-900
const COLOR_TEXT = [51, 65, 85] as const; // slate-700
const COLOR_MUTED = [100, 116, 139] as const; // slate-500
const COLOR_BORDER = [226, 232, 240] as const; // slate-200
const COLOR_LIGHT_BG = [248, 250, 252] as const; // slate-50
const COLOR_ACCENT = [2, 132, 199] as const; // sky-600
const COLOR_DRAFT_BG = [254, 243, 199] as const; // amber-100
const COLOR_DRAFT_TEXT = [146, 64, 14] as const; // amber-800
const COLOR_FINAL_BG = [209, 250, 229] as const; // emerald-100
const COLOR_FINAL_TEXT = [6, 95, 70] as const; // emerald-800

function formatReadableDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Normalizes common Unicode punctuation and symbols so jsPDF's built-in
 * Helvetica font renders cleanly without garbled glyphs.
 */
export function sanitizePdfText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2192/g, '->')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/\u2022/g, '-')
    .replace(/\u00B7/g, '|')
    .replace(/\u00A0/g, ' ')
    .replace(/\u20B9/g, 'INR ')
    .replace(/\u20AC/g, 'EUR ')
    .replace(/\u00A3/g, 'GBP ');
}

function addTextWrapped(
  pdf: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  ensureSpace: (needed: number) => number
): number {
  const lines = pdf.splitTextToSize(sanitizePdfText(text), maxWidth) as string[];
  let cursorY = y;
  for (const line of lines) {
    cursorY = ensureSpace(lineHeight);
    pdf.text(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

export function buildFinalBriefPdf(doc: FinalBriefDocument): jsPDF {
  if (!doc || !Array.isArray(doc.sections)) {
    throw new Error('Invalid final brief document payload for PDF export.');
  }

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const tocEntries: { label: string; page: number }[] = [];

  // ---------------------------------------------------------------------------
  // PAGE 1: COVER PAGE
  // ---------------------------------------------------------------------------
  pdf.setFillColor(...COLOR_DARK);
  pdf.rect(0, 0, PAGE_W, 92, 'F');
  pdf.setFillColor(...COLOR_ACCENT);
  pdf.rect(0, 92, PAGE_W, 2.5, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(125, 211, 252);
  pdf.text('BRIEFREADY  ·  PROJECT SPECIFICATION', MARGIN_X, 26);

  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(26);
  const titleLines = pdf.splitTextToSize(sanitizePdfText(doc.title), CONTENT_W) as string[];
  let coverY = 46;
  for (const line of titleLines.slice(0, 3)) {
    pdf.text(line, MARGIN_X, coverY);
    coverY += 10.5;
  }

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(12);
  pdf.setTextColor(203, 213, 225);
  pdf.text(sanitizePdfText(doc.subtitle), MARGIN_X, Math.min(82, coverY + 4));

  // Status badge on cover
  const isDraft = doc.status === 'draft';
  if (isDraft) {
    pdf.setFillColor(COLOR_DRAFT_BG[0], COLOR_DRAFT_BG[1], COLOR_DRAFT_BG[2]);
  } else {
    pdf.setFillColor(COLOR_FINAL_BG[0], COLOR_FINAL_BG[1], COLOR_FINAL_BG[2]);
  }
  pdf.roundedRect(MARGIN_X, 114, isDraft ? 54 : 38, 9, 2, 2, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  if (isDraft) {
    pdf.setTextColor(COLOR_DRAFT_TEXT[0], COLOR_DRAFT_TEXT[1], COLOR_DRAFT_TEXT[2]);
  } else {
    pdf.setTextColor(COLOR_FINAL_TEXT[0], COLOR_FINAL_TEXT[1], COLOR_FINAL_TEXT[2]);
  }
  pdf.text(
    isDraft ? 'DRAFT  ·  INCOMPLETE' : 'FINAL BRIEF',
    MARGIN_X + 4,
    120
  );

  // Metadata table on cover
  const metaRows: [string, string][] = [
    ['Document Version', `v${doc.version}`],
    ['Generated Date', formatReadableDate(doc.generatedAt)],
    ['Client / Label', doc.clientLabel],
    ['Sources Included', doc.sourceSummary],
    ['Open Questions', String(doc.completionReport.unansweredCriticalCount) + ' critical open'],
    ['Contradictions', String(doc.unresolvedContradictions.length)],
  ];

  let metaY = 136;
  pdf.setDrawColor(...COLOR_BORDER);
  pdf.setLineWidth(0.3);
  for (const [label, value] of metaRows) {
    pdf.setFillColor(...COLOR_LIGHT_BG);
    pdf.rect(MARGIN_X, metaY, 52, 10, 'FD');
    pdf.setFillColor(255, 255, 255);
    pdf.rect(MARGIN_X + 52, metaY, CONTENT_W - 52, 10, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(...COLOR_MUTED);
    pdf.text(label, MARGIN_X + 3, metaY + 6.5);

    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...COLOR_DARK);
    const valText =
      (pdf.splitTextToSize(sanitizePdfText(value), CONTENT_W - 58) as string[])[0] ??
      sanitizePdfText(value);
    pdf.text(valText, MARGIN_X + 55, metaY + 6.5);
    metaY += 10;
  }

  // Disclaimer note at bottom of cover page
  pdf.setDrawColor(...COLOR_BORDER);
  pdf.line(MARGIN_X, PAGE_H - 34, PAGE_W - MARGIN_X, PAGE_H - 34);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(...COLOR_MUTED);
  pdf.text(
    'Missing requirements are explicitly marked "Not specified" and never fabricated. Unresolved contradictions remain isolated for review.',
    MARGIN_X,
    PAGE_H - 27,
    { maxWidth: CONTENT_W }
  );

  // ---------------------------------------------------------------------------
  // PAGE 2: TABLE OF CONTENTS PLACEHOLDER (filled with real page numbers below!)
  // ---------------------------------------------------------------------------
  pdf.addPage();
  const tocPageNumber = pdf.getNumberOfPages();

  // ---------------------------------------------------------------------------
  // CONTENT PAGES (Page 3+)
  // ---------------------------------------------------------------------------
  pdf.addPage();
  let y = MARGIN_TOP;

  const ensureSpace = (neededMm: number): number => {
    if (y + neededMm > PAGE_H - MARGIN_BOTTOM) {
      pdf.addPage();
      y = MARGIN_TOP;
    }
    return y;
  };

  for (const section of doc.sections) {
    ensureSpace(22);
    const currentPage = pdf.getNumberOfPages();
    tocEntries.push({ label: `${section.number}. ${section.title}`, page: currentPage });

    // Section heading with accent bar
    pdf.setFillColor(...COLOR_ACCENT);
    pdf.rect(MARGIN_X, y - 3.5, 2.2, 6, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12.5);
    pdf.setTextColor(...COLOR_DARK);
    pdf.text(`${section.number}. ${section.title}`, MARGIN_X + 5, y + 1);
    y += 5;

    pdf.setDrawColor(...COLOR_BORDER);
    pdf.setLineWidth(0.25);
    pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
    y += 5;

    if (section.note) {
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(8.5);
      pdf.setTextColor(...COLOR_MUTED);
      y = addTextWrapped(pdf, `Note: ${section.note}`, MARGIN_X, y, CONTENT_W, 4.2, ensureSpace);
      y += 2;
    }

    if (section.tableRows && section.tableRows.length > 0) {
      const colWidths = [36, 78, 34, 26]; // sum = 174mm (CONTENT_W)
      const headers = ['Category', 'Details', 'Source', 'Status'];

      const drawHeader = () => {
        ensureSpace(9);
        pdf.setFillColor(...COLOR_DARK);
        pdf.rect(MARGIN_X, y - 3.5, CONTENT_W, 7, 'F');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8);
        pdf.setTextColor(255, 255, 255);
        let cx = MARGIN_X + 2;
        headers.forEach((h, i) => {
          pdf.text(h, cx, y + 1);
          cx += colWidths[i];
        });
        y += 4.5;
      };

      drawHeader();

      for (const row of section.tableRows) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        const cells = [row.label, row.value, row.source ?? '-', row.status ?? '-'].map(
          sanitizePdfText
        );
        const wrappedCells = cells.map(
          (val, idx) => pdf.splitTextToSize(val, colWidths[idx] - 4) as string[]
        );
        const maxLines = Math.max(...wrappedCells.map((c) => c.length));
        const rowH = Math.max(7, maxLines * 3.8 + 3);

        if (y + rowH > PAGE_H - MARGIN_BOTTOM) {
          pdf.addPage();
          y = MARGIN_TOP;
          drawHeader();
        }

        pdf.setDrawColor(...COLOR_BORDER);
        pdf.setFillColor(255, 255, 255);
        pdf.rect(MARGIN_X, y - 1, CONTENT_W, rowH, 'FD');

        pdf.setTextColor(...COLOR_TEXT);
        let cx = MARGIN_X + 2;
        wrappedCells.forEach((lines, idx) => {
          let ly = y + 3;
          for (const line of lines) {
            pdf.text(line, cx, ly);
            ly += 3.8;
          }
          cx += colWidths[idx];
        });

        y += rowH - 0.5;
      }
      y += 5;
    }

    if (section.bullets && section.bullets.length > 0) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(...COLOR_TEXT);
      for (const bullet of section.bullets) {
        y = ensureSpace(5);
        pdf.text('-', MARGIN_X + 1.5, y);
        y = addTextWrapped(pdf, bullet, MARGIN_X + 5.5, y, CONTENT_W - 5.5, 4.6, ensureSpace);
        y += 1.2;
      }
      y += 3;
    }

    if (section.content) {
      pdf.setFont('helvetica', section.content === 'Not specified' ? 'italic' : 'normal');
      pdf.setFontSize(9.5);
      if (section.content === 'Not specified') {
        pdf.setTextColor(COLOR_MUTED[0], COLOR_MUTED[1], COLOR_MUTED[2]);
      } else {
        pdf.setTextColor(COLOR_TEXT[0], COLOR_TEXT[1], COLOR_TEXT[2]);
      }
      y = addTextWrapped(pdf, section.content, MARGIN_X, y, CONTENT_W, 4.8, ensureSpace);
      y += 5;
    }

    y += 2.5;
  }

  // Dedicated Unresolved Contradictions Review section
  if (doc.unresolvedContradictions.length > 0) {
    ensureSpace(24);
    tocEntries.push({
      label: 'Unresolved Contradictions Review',
      page: pdf.getNumberOfPages(),
    });

    pdf.setFillColor(190, 18, 60);
    pdf.rect(MARGIN_X, y - 3.5, 2.2, 6, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12.5);
    pdf.setTextColor(136, 19, 55);
    pdf.text('Unresolved Contradictions Review', MARGIN_X + 5, y + 1);
    y += 7;

    for (const c of doc.unresolvedContradictions) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      const summary = `${REQUIREMENT_CATEGORY_LABELS[c.category]} — ${c.sourceLabel}`;
      const details = sanitizePdfText(
        [
          c.previousValue ? `Previous: ${c.previousValue}` : null,
          `Conflicting / New: ${c.newValue}`,
          c.sourceQuote ? `Quote: "${c.sourceQuote}"` : null,
        ]
          .filter(Boolean)
          .join('\n')
      );
      const detailLines = pdf.splitTextToSize(details, CONTENT_W - 8) as string[];
      const boxH = 8 + detailLines.length * 4;
      ensureSpace(boxH + 4);

      pdf.setFillColor(255, 241, 242);
      pdf.setDrawColor(254, 205, 211);
      pdf.roundedRect(MARGIN_X, y - 2, CONTENT_W, boxH, 1.5, 1.5, 'FD');
      pdf.setTextColor(136, 19, 55);
      pdf.text(summary, MARGIN_X + 3, y + 2.5);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(...COLOR_TEXT);
      let ly = y + 7;
      for (const line of detailLines) {
        pdf.text(line, MARGIN_X + 3, ly);
        ly += 4;
      }
      y += boxH + 4;
    }
  }

  // ---------------------------------------------------------------------------
  // Populate Table of Contents page with REAL computed page numbers
  // ---------------------------------------------------------------------------
  pdf.setPage(tocPageNumber);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(...COLOR_DARK);
  pdf.text('Table of Contents', MARGIN_X, 30);
  pdf.setDrawColor(...COLOR_ACCENT);
  pdf.setLineWidth(0.6);
  pdf.line(MARGIN_X, 33, MARGIN_X + 36, 33);

  let tocY = 46;
  pdf.setFontSize(10);
  for (const entry of tocEntries) {
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...COLOR_TEXT);
    pdf.text(entry.label, MARGIN_X, tocY);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...COLOR_MUTED);
    pdf.text(String(entry.page), PAGE_W - MARGIN_X, tocY, { align: 'right' });

    pdf.setDrawColor(...COLOR_BORDER);
    pdf.setLineWidth(0.15);
    pdf.line(MARGIN_X, tocY + 2, PAGE_W - MARGIN_X, tocY + 2);
    tocY += 9.5;
  }

  // ---------------------------------------------------------------------------
  // Running headers & footers with Page X of Y (skip cover page)
  // ---------------------------------------------------------------------------
  const totalPages = pdf.getNumberOfPages();
  for (let pageIdx = 2; pageIdx <= totalPages; pageIdx += 1) {
    pdf.setPage(pageIdx);

    // Header
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...COLOR_MUTED);
    const safeTitle = sanitizePdfText(doc.title);
    const headerTitle =
      safeTitle.length > 65 ? `${safeTitle.slice(0, 62)}...` : safeTitle;
    pdf.text(headerTitle, MARGIN_X, 12);
    pdf.text(
      `${doc.status.toUpperCase()}  |  v${doc.version}`,
      PAGE_W - MARGIN_X,
      12,
      { align: 'right' }
    );
    pdf.setDrawColor(...COLOR_BORDER);
    pdf.setLineWidth(0.2);
    pdf.line(MARGIN_X, 14.5, PAGE_W - MARGIN_X, 14.5);

    // Footer
    pdf.line(MARGIN_X, PAGE_H - 14, PAGE_W - MARGIN_X, PAGE_H - 14);
    pdf.text('BriefReady Project Specification', MARGIN_X, PAGE_H - 9);
    pdf.text(`Page ${pageIdx} of ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 9, {
      align: 'right',
    });
  }

  return pdf;
}

export function downloadFinalBriefPdf(doc: FinalBriefDocument): DownloadResult {
  const filename = buildSafeFilename(doc?.title ?? 'brief', doc?.version ?? '1.0', 'pdf');
  try {
    const pdf = buildFinalBriefPdf(doc);
    const blob = pdf.output('blob');
    return triggerBlobDownload(blob, filename);
  } catch (err) {
    return {
      ok: false,
      filename,
      error: err instanceof Error ? err.message : 'Failed to generate PDF export.',
    };
  }
}
