import type { JobSource, RawJob } from "./types";
import { stripHtml } from "../engine/normalize";
import { usdAnnualToLpa } from "../engine/salary";
import { DEFAULT_PREFERENCES } from "../preferences";

// Remote OK public API: https://remoteok.com/api
// First array element is a legal notice, not a job.

interface RemoteOkItem {
  id?: string | number;
  position?: string;
  company?: string;
  location?: string;
  salary_min?: number;
  salary_max?: number;
  description?: string;
  url?: string;
  tags?: string[];
  date?: string;
}

const DEV_TAGS = /\b(dev|engineer|backend|back end|front end|frontend|full stack|fullstack|software|node|typescript|javascript|react|python|golang|java\b)/i;

export const remoteOkSource: JobSource = {
  name: "remoteok",
  async fetchJobs(): Promise<RawJob[]> {
    const res = await fetch("https://remoteok.com/api", {
      headers: { "User-Agent": "JobHunter personal job tracker (contact: dashboard owner)" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Remote OK API ${res.status}`);
    const data = (await res.json()) as RemoteOkItem[];

    return data
      .filter((it) => it && it.id && it.position && it.company)
      .filter(
        (it) =>
          DEV_TAGS.test(it.position ?? "") ||
          (it.tags ?? []).some((t) => DEV_TAGS.test(t))
      )
      .map((it) => ({
        source: "remoteok",
        sourceJobId: String(it.id),
        title: it.position!,
        company: it.company!,
        location: it.location || "Remote",
        salaryMinLpaOverride:
          usdAnnualToLpa(it.salary_min, DEFAULT_PREFERENCES.usdToInr) ?? undefined,
        salaryMaxLpaOverride:
          usdAnnualToLpa(it.salary_max, DEFAULT_PREFERENCES.usdToInr) ?? undefined,
        salaryRaw:
          it.salary_min || it.salary_max
            ? `$${it.salary_min ?? "?"} - $${it.salary_max ?? "?"} /year`
            : undefined,
        description: stripHtml(it.description).slice(0, 8000),
        url: it.url ?? `https://remoteok.com/remote-jobs/${it.id}`,
        tags: it.tags ?? [],
        postedAt: it.date ? new Date(it.date) : undefined,
      }));
  },
};
