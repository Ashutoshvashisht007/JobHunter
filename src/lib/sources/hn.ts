import type { JobSource, RawJob } from "./types";
import { stripHtml } from "../engine/normalize";

// Hacker News "Ask HN: Who is hiring?" via the public Algolia API.
// Free-text comments — parsing is best-effort; the classifier marks
// anything ambiguous NEEDS_REVIEW rather than pretending certainty.

interface AlgoliaHit {
  objectID: string;
  story_id?: number;
  parent_id?: number;
  author?: string;
  comment_text?: string;
  created_at?: string;
}

async function latestHiringThreadId(): Promise<number | null> {
  const res = await fetch(
    "https://hn.algolia.com/api/v1/search_by_date?query=%22who%20is%20hiring%22&tags=story,author_whoishiring&hitsPerPage=5",
    { cache: "no-store" }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { hits?: { objectID: string; title?: string }[] };
  const hit = (data.hits ?? []).find((h) => /who is hiring/i.test(h.title ?? ""));
  return hit ? parseInt(hit.objectID, 10) : null;
}

export const hnSource: JobSource = {
  name: "hn",
  async fetchJobs(): Promise<RawJob[]> {
    const storyId = await latestHiringThreadId();
    if (!storyId) throw new Error("Could not locate latest HN Who is hiring thread");

    const jobs: RawJob[] = [];
    for (let page = 0; page < 3; page++) {
      const res = await fetch(
        `https://hn.algolia.com/api/v1/search_by_date?tags=comment,story_${storyId}&hitsPerPage=500&page=${page}`,
        { cache: "no-store" }
      );
      if (!res.ok) break;
      const data = (await res.json()) as { hits?: AlgoliaHit[]; nbPages?: number };
      const hits = data.hits ?? [];

      for (const hit of hits) {
        if (hit.parent_id !== storyId || !hit.comment_text) continue; // top-level only
        const text = stripHtml(hit.comment_text);
        const firstLine = text.split("\n")[0]?.trim() ?? "";
        if (firstLine.length < 4) continue;

        // Convention: "Company | Role | Location | Salary | ..."
        const parts = firstLine.split("|").map((p) => p.trim()).filter(Boolean);
        let company = parts[0]?.slice(0, 80) || hit.author || "Unknown";
        // Some posts lead with "Location: X" or "Remote" instead of the company
        if (/^(location|remote|onsite|on-site|hybrid)\b/i.test(company)) {
          company = hit.author || "Unknown";
        }
        const title =
          parts.find((p, i) => i > 0 && /engineer|developer|swe|full[- ]?stack|backend|frontend/i.test(p)) ??
          parts[1] ??
          "Software Engineer (see post)";
        const location =
          parts.find((p) => /remote|onsite|on-site|hybrid|india|bangalore|bengaluru|usa|europe/i.test(p)) ??
          (/\bremote\b/i.test(text.slice(0, 400)) ? "Remote" : undefined);

        jobs.push({
          source: "hn",
          sourceJobId: hit.objectID,
          title: title.slice(0, 120),
          company,
          location,
          description: text.slice(0, 8000),
          url: `https://news.ycombinator.com/item?id=${hit.objectID}`,
          postedAt: hit.created_at ? new Date(hit.created_at) : undefined,
        });
      }
      if (data.nbPages !== undefined && page >= data.nbPages - 1) break;
    }
    return jobs;
  },
};
