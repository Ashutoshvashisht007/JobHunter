// Extracts a required-experience range (in years) from job text.

export interface ParsedExperience {
  min: number;
  max: number | null; // null = open-ended ("6+ years")
}

export function parseExperience(text: string | null | undefined): ParsedExperience | null {
  if (!text) return null;

  // "1-3 years", "2 to 5 yrs", "1–4 years of experience"
  const range = text.match(/(\d+)\s*(?:[-–—]|to)\s*(\d+)\s*\+?\s*(?:years?|yrs?)\b/i);
  if (range) {
    const min = parseInt(range[1], 10);
    const max = parseInt(range[2], 10);
    if (min <= max && max <= 30) return { min, max };
  }

  // "3+ years", "minimum 4 years", "at least 2 years"
  const plus = text.match(/(?:minimum|min\.?|at least)?\s*(\d+)\s*\+\s*(?:years?|yrs?)\b/i);
  if (plus) {
    const min = parseInt(plus[1], 10);
    if (min <= 30) return { min, max: null };
  }
  const minOnly = text.match(/(?:minimum|min\.?|at least)\s+(\d+)\s*(?:years?|yrs?)\b/i);
  if (minOnly) {
    const min = parseInt(minOnly[1], 10);
    if (min <= 30) return { min, max: null };
  }

  // "5 years of experience"
  const bare = text.match(/(\d+)\s*(?:years?|yrs?)\s+(?:of\s+)?(?:relevant\s+)?experience/i);
  if (bare) {
    const min = parseInt(bare[1], 10);
    if (min <= 30) return { min, max: min + 2 };
  }

  if (/\b(fresher|entry[- ]level|new grad|graduate role)\b/i.test(text)) {
    return { min: 0, max: 1 };
  }

  return null;
}
