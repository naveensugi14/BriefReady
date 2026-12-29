import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  REQUIREMENT_CATEGORY_LABELS,
  type FinalBriefDocument,
} from '../../../types/brief.js';
import { buildSafeFilename, triggerBlobDownload, type DownloadResult } from './download.js';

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

function styledCell(text: string, opts: { header?: boolean; widthPct?: number } = {}): TableCell {
  const { header = false, widthPct } = opts;
  return new TableCell({
    width: widthPct ? { size: widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: header
      ? { type: ShadingType.SOLID, fill: '0F172A', color: '0F172A' }
      : undefined,
    margins: { top: 80, bottom: 80, left: 110, right: 110 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
      left: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
      right: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
    },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: header,
            size: header ? 18 : 18,
            color: header ? 'FFFFFF' : '334155',
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

export function buildFinalBriefDocx(doc: FinalBriefDocument): Document {
  if (!doc || !Array.isArray(doc.sections)) {
    throw new Error('Invalid final brief document payload for DOCX export.');
  }

  const statusText = doc.status === 'draft' ? 'DRAFT — Incomplete' : 'FINAL BRIEF';

  // Cover page elements
  const coverChildren: (Paragraph | Table)[] = [
    new Paragraph({
      spacing: { before: 1200, after: 160 },
      children: [
        new TextRun({
          text: 'BRIEFREADY  ·  PROJECT SPECIFICATION',
          bold: true,
          size: 20,
          color: '0284C7',
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: doc.title,
          bold: true,
          size: 48,
          color: '0F172A',
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 480 },
      children: [
        new TextRun({
          text: doc.subtitle,
          size: 26,
          color: '475569',
          font: 'Calibri',
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [styledCell('Document Status', { header: true, widthPct: 34 }), styledCell(statusText, { widthPct: 66 })],
        }),
        new TableRow({
          children: [styledCell('Version', { header: true, widthPct: 34 }), styledCell(`v${doc.version}`, { widthPct: 66 })],
        }),
        new TableRow({
          children: [styledCell('Generated Date', { header: true, widthPct: 34 }), styledCell(formatReadableDate(doc.generatedAt), { widthPct: 66 })],
        }),
        new TableRow({
          children: [styledCell('Client / Label', { header: true, widthPct: 34 }), styledCell(doc.clientLabel, { widthPct: 66 })],
        }),
        new TableRow({
          children: [styledCell('Sources Included', { header: true, widthPct: 34 }), styledCell(doc.sourceSummary, { widthPct: 66 })],
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 720 },
      children: [
        new TextRun({
          text: 'Unavailable details are marked "Not specified" and never fabricated. Unresolved contradictions remain separated for client confirmation.',
          italics: true,
          size: 18,
          color: '64748B',
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({ children: [new PageBreak()] }),
  ];

  // Table of Contents page
  const tocChildren: (Paragraph | Table)[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 240 },
      children: [
        new TextRun({ text: 'Table of Contents', bold: true, color: '0F172A', size: 32, font: 'Calibri' }),
      ],
    }),
    ...doc.sections.map(
      (section) =>
        new Paragraph({
          spacing: { after: 100 },
          children: [
            new TextRun({
              text: `${section.number}. ${section.title}`,
              size: 21,
              color: '334155',
              font: 'Calibri',
            }),
          ],
        })
    ),
    ...(doc.unresolvedContradictions.length > 0
      ? [
          new Paragraph({
            spacing: { before: 80, after: 100 },
            children: [
              new TextRun({
                text: 'Unresolved Contradictions Review',
                bold: true,
                size: 21,
                color: '9F1239',
                font: 'Calibri',
              }),
            ],
          }),
        ]
      : []),
    new Paragraph({ children: [new PageBreak()] }),
  ];

  // Body sections
  const bodyChildren: (Paragraph | Table)[] = [];

  for (const section of doc.sections) {
    bodyChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 280, after: 120 },
        children: [
          new TextRun({
            text: `${section.number}. ${section.title}`,
            bold: true,
            size: 26,
            color: '0F172A',
            font: 'Calibri',
          }),
        ],
      })
    );

    if (section.note) {
      bodyChildren.push(
        new Paragraph({
          spacing: { after: 100 },
          children: [
            new TextRun({
              text: `Note: ${section.note}`,
              italics: true,
              size: 18,
              color: '64748B',
              font: 'Calibri',
            }),
          ],
        })
      );
    }

    if (section.tableRows && section.tableRows.length > 0) {
      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                styledCell('Category / ID', { header: true, widthPct: 22 }),
                styledCell('Requirement / Details', { header: true, widthPct: 44 }),
                styledCell('Source', { header: true, widthPct: 18 }),
                styledCell('Status', { header: true, widthPct: 16 }),
              ],
            }),
            ...section.tableRows.map(
              (row) =>
                new TableRow({
                  children: [
                    styledCell(row.label, { widthPct: 22 }),
                    styledCell(row.value, { widthPct: 44 }),
                    styledCell(row.source ?? '—', { widthPct: 18 }),
                    styledCell(row.status ?? '—', { widthPct: 16 }),
                  ],
                })
            ),
          ],
        })
      );
      bodyChildren.push(new Paragraph({ spacing: { after: 100 }, children: [] }));
    }

    if (section.bullets && section.bullets.length > 0) {
      for (const bullet of section.bullets) {
        bodyChildren.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 70 },
            children: [
              new TextRun({
                text: bullet,
                size: 20,
                color: '334155',
                font: 'Calibri',
              }),
            ],
          })
        );
      }
    }

    if (section.content) {
      bodyChildren.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: section.content,
              italics: section.content === 'Not specified',
              size: 20,
              color: section.content === 'Not specified' ? '64748B' : '334155',
              font: 'Calibri',
            }),
          ],
        })
      );
    }
  }

  // Dedicated Unresolved Contradictions Review table
  if (doc.unresolvedContradictions.length > 0) {
    bodyChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 320, after: 120 },
        children: [
          new TextRun({
            text: 'Unresolved Contradictions Review',
            bold: true,
            size: 26,
            color: '9F1239',
            font: 'Calibri',
          }),
        ],
      })
    );
    bodyChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              styledCell('Category', { header: true, widthPct: 18 }),
              styledCell('Previous Value', { header: true, widthPct: 24 }),
              styledCell('New / Conflicting', { header: true, widthPct: 26 }),
              styledCell('Source Quote', { header: true, widthPct: 32 }),
            ],
          }),
          ...doc.unresolvedContradictions.map(
            (c) =>
              new TableRow({
                children: [
                  styledCell(REQUIREMENT_CATEGORY_LABELS[c.category], { widthPct: 18 }),
                  styledCell(c.previousValue ?? 'N/A', { widthPct: 24 }),
                  styledCell(c.newValue, { widthPct: 26 }),
                  styledCell(c.sourceQuote ? `"${c.sourceQuote}" (${c.sourceLabel})` : c.sourceLabel, {
                    widthPct: 32,
                  }),
                ],
              })
          ),
        ],
      })
    );
  }

  return new Document({
    creator: 'BriefReady',
    title: doc.title,
    description: doc.subtitle,
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${doc.title}  ·  v${doc.version} (${doc.status.toUpperCase()})`,
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'BriefReady Project Specification  ·  Page ',
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    text: ' of ',
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        children: [...coverChildren, ...tocChildren, ...bodyChildren],
      },
    ],
  });
}

export async function downloadFinalBriefDocx(doc: FinalBriefDocument): Promise<DownloadResult> {
  const filename = buildSafeFilename(doc?.title ?? 'brief', doc?.version ?? '1.0', 'docx');
  try {
    const wordDoc = buildFinalBriefDocx(doc);
    const blob = await Packer.toBlob(wordDoc);
    return triggerBlobDownload(blob, filename);
  } catch (err) {
    return {
      ok: false,
      filename,
      error: err instanceof Error ? err.message : 'Failed to generate DOCX export.',
    };
  }
}
