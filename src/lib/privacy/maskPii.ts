export interface MaskPiiResult {
  maskedText: string;
  redactions: {
    emails: number;
    phones: number;
  };
}

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_PATTERN =
  /(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])\d{3,4}[\s.-]?\d{3,4}(?!\w)/g;

export function maskPii(input: string): MaskPiiResult {
  let emails = 0;
  let phones = 0;

  const afterEmails = input.replace(EMAIL_PATTERN, () => {
    emails += 1;
    return '[EMAIL_REDACTED]';
  });

  const maskedText = afterEmails.replace(PHONE_PATTERN, (match) => {
    const digitsOnly = match.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      return match;
    }
    phones += 1;
    return '[PHONE_REDACTED]';
  });

  return {
    maskedText,
    redactions: { emails, phones },
  };
}
