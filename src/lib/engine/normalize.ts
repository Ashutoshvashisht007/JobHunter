// Normalization used for deduplication across sources.

const COMPANY_SUFFIXES =
  /\b(inc|inc\.|llc|ltd|ltd\.|pvt|private|limited|technologies|technology|labs|corp|corporation|co|gmbh|software|solutions)\b/gi;

const TITLE_STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "of", "for", "at", "in", "to", "with",
  "i", "ii", "iii", "1", "2", "3", "-", "–", "/", "|",
]);

export function normalizeCompany(name: string): string {
  return name
    .toLowerCase()
    .replace(COMPANY_SUFFIXES, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

// "Software Engineer - Backend", "Backend Software Engineer" and
// "Software Engineer, Backend" all normalize to the same sorted token set.
export function normalizeTitle(title: string): string {
  const tokens = title
    .toLowerCase()
    .replace(/[^a-z0-9+.#]+/g, " ")
    .split(/\s+/)
    .filter((t) => t && !TITLE_STOPWORDS.has(t))
    .sort();
  return Array.from(new Set(tokens)).join(" ");
}

export function canonicalKey(company: string, title: string): string {
  return `${normalizeCompany(company)}::${normalizeTitle(title)}`;
}

export function stripHtml(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<\s*(br|p|div|li)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
