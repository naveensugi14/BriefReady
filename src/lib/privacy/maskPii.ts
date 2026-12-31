export interface MaskPiiResult {
  maskedText: string;
  redactions: {
    emails: number;
    phones: number;
  };
}

export interface MaskedSpan {
  maskedStart: number;
  maskedEnd: number;
  originalStart: number;
  originalEnd: number;
}

export interface MaskPiiWithMapResult extends MaskPiiResult {
  spans: MaskedSpan[];
}

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_PATTERN =
  /(?<!\w)(?:(?:\+\d{1,3}[\s.-]?)?\d{5}[\s.-]?\d{5}|(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])\d{3,4}[\s.-]?\d{3,4})(?!\w)/g;

export function maskPiiWithOffsets(input: string): MaskPiiWithMapResult {
  let emails = 0;
  let phones = 0;
  const replacements: { start: number; end: number; token: string }[] = [];

  for (const match of input.matchAll(EMAIL_PATTERN)) {
    const start = match.index ?? 0;
    replacements.push({ start, end: start + match[0].length, token: '[EMAIL_REDACTED]' });
    emails += 1;
  }

  for (const match of input.matchAll(PHONE_PATTERN)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const overlapsEmail = replacements.some((r) => start < r.end && end > r.start);
    if (overlapsEmail) continue;
    const digitsOnly = match[0].replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) continue;
    replacements.push({ start, end, token: '[PHONE_REDACTED]' });
    phones += 1;
  }

  replacements.sort((a, b) => a.start - b.start);

  let maskedText = '';
  let cursor = 0;
  const spans: MaskedSpan[] = [];

  for (const rep of replacements) {
    maskedText += input.slice(cursor, rep.start);
    const maskedStart = maskedText.length;
    maskedText += rep.token;
    spans.push({
      maskedStart,
      maskedEnd: maskedText.length,
      originalStart: rep.start,
      originalEnd: rep.end,
    });
    cursor = rep.end;
  }
  maskedText += input.slice(cursor);

  return {
    maskedText,
    redactions: { emails, phones },
    spans,
  };
}

export function mapMaskedOffsetToOriginal(
  offset: number,
  spans: MaskedSpan[],
  edge: 'start' | 'end'
): number {
  let delta = 0;
  for (const span of spans) {
    if (offset < span.maskedStart) {
      break;
    }
    if (offset <= span.maskedEnd) {
      return edge === 'start' ? span.originalStart : span.originalEnd;
    }
    delta += span.originalEnd - span.originalStart - (span.maskedEnd - span.maskedStart);
  }
  return offset + delta;
}

export function maskPii(input: string): MaskPiiResult {
  const { maskedText, redactions } = maskPiiWithOffsets(input);
  return { maskedText, redactions };
}
