import type { JobSource, RawJob } from "./types";
import { stripHtml } from "../engine/normalize";

// Remotive public API: https://remotive.com/api/remote-jobs?category=software-dev

interface RemotiveJob {
  id: number;
  title: string;
  company_name: string;
  candidate_required_location?: string;
  salary?: string;
  description?: string;
  url: string;
  publication_date?: string;
  tags?: string[];
}

export const remotiveSource: JobSource = {
  name: "remotive",
  async fetchJobs(): Promise<RawJob[]> {
    const res = await fetch("https://remotive.com/api/remote-jobs?category=software-dev", {
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Remotive API ${res.status}`);
    const data = (await res.json()) as { jobs?: RemotiveJob[] };

    return (data.jobs ?? []).map((j) => ({
      source: "remotive",
      sourceJobId: String(j.id),
      title: j.title,
      company: j.company_name,
      location: `Remote${j.candidate_required_location ? ` - ${j.candidate_required_location}` : ""}`,
      salaryRaw: j.salary || undefined,
      description: stripHtml(j.description).slice(0, 8000),
      url: j.url,
      tags: j.tags ?? [],
      postedAt: j.publication_date ? new Date(j.publication_date) : undefined,
    }));
  },
};
