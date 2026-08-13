// Parses free-text salary strings into INR lakhs-per-annum (LPA).
// Returns null when nothing parseable is found — UNKNOWN, never a rejection.

export interface ParsedSalary {
  minLpa: number | null;
  maxLpa: number | null;
}

const MONTHLY_HINT = /(per\s*month|\/\s*mo(nth)?|monthly|\bpm\b)/i;
const HOURLY_HINT = /(per\s*hour|\/\s*hr|hourly)/i;

function toLpa(amount: number, currency: "INR" | "USD", usdToInr: number, monthly: boolean): number {
  let inr = currency === "USD" ? amount * usdToInr : amount;
  if (monthly) inr *= 12;
  return inr / 100_000;
}

export function parseSalary(raw: string | null | undefined, usdToInr: number): ParsedSalary | null {
  if (!raw) return null;
  const text = raw.replace(/,/g, "").trim();
  if (!text || /competitive|not disclosed|undisclosed|negotiable/i.test(text)) return null;

  const monthly = MONTHLY_HINT.test(text);
  if (HOURLY_HINT.test(text)) return null; // hourly contracts: treat as unknown

  // "12-18 LPA", "₹12–18 LPA", "12 LPA", "12L", "12 lakhs"
  const lpaMatch = text.match(
    /(?:₹|rs\.?\s*|inr\s*)?(\d+(?:\.\d+)?)\s*(?:[-–—to]+\s*(?:₹|rs\.?\s*|inr\s*)?(\d+(?:\.\d+)?))?\s*(?:lpa|lakhs?|lacs?|l\b)/i
  );
  if (lpaMatch) {
    const min = parseFloat(lpaMatch[1]);
    const max = lpaMatch[2] ? parseFloat(lpaMatch[2]) : min;
    return { minLpa: min, maxLpa: max };
  }

  // "$60k - $80k", "$120,000", "USD 60K", "60000 USD"
  const usdMatch = text.match(
    /(?:\$|usd\s*)(\d+(?:\.\d+)?)\s*(k)?\s*(?:[-–—to]+\s*(?:\$|usd\s*)?(\d+(?:\.\d+)?)\s*(k)?)?/i
  );
  if (usdMatch) {
    const min = parseFloat(usdMatch[1]) * (usdMatch[2] ? 1000 : 1);
    const max = usdMatch[3] ? parseFloat(usdMatch[3]) * (usdMatch[4] ? 1000 : 1) : min;
    // Bare "$60" style noise: ignore implausibly small annual figures
    if (max < 1000) return null;
    return {
      minLpa: toLpa(min, "USD", usdToInr, monthly),
      maxLpa: toLpa(max, "USD", usdToInr, monthly),
    };
  }

  // "₹1200000", "Rs 10,00,000", "INR 1500000 - 2500000"
  const inrMatch = text.match(
    /(?:₹|rs\.?\s*|inr\s*)(\d{5,9})(?:\s*[-–—to]+\s*(?:₹|rs\.?\s*|inr\s*)?(\d{5,9}))?/i
  );
  if (inrMatch) {
    const min = parseFloat(inrMatch[1]);
    const max = inrMatch[2] ? parseFloat(inrMatch[2]) : min;
    return {
      minLpa: toLpa(min, "INR", usdToInr, monthly),
      maxLpa: toLpa(max, "INR", usdToInr, monthly),
    };
  }

  return null;
}

// Numeric salary fields some APIs provide (Remote OK gives USD/year numbers).
export function usdAnnualToLpa(amount: number | null | undefined, usdToInr: number): number | null {
  if (!amount || amount <= 0) return null;
  return (amount * usdToInr) / 100_000;
}
