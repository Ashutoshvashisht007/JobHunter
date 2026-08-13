import { prisma } from "../db";
import type { Prisma } from "@prisma/client";
import type { RawJob } from "../sources/types";
import { canonicalKey, normalizeCompany } from "./normalize";
import { parseSalary } from "./salary";
import { parseExperience } from "./experience";
import { classifyWorkMode } from "./workmode";
import { computeScore } from "./score";
import type { Preferences } from "../preferences";

export interface IngestStats {
  found: number;
  newJobs: number;
  updated: number; // seen again (same posting) or deduped onto an existing job
}

// Pipeline per raw job: normalize → dedupe → parse → score → store.
// Dedup levels:
//   1. same (source, sourceJobId)  → same posting seen again: bump seen counters
//   2. same canonicalKey (company+title tokens) → new posting of a known job
//   3. otherwise → brand-new canonical job
export async function ingestRawJobs(rawJobs: RawJob[], prefs: Preferences): Promise<IngestStats> {
  const stats: IngestStats = { found: rawJobs.length, newJobs: 0, updated: 0 };
  const now = new Date();

  for (const raw of rawJobs) {
    if (!raw.title || !raw.company || !raw.url) continue;

    const existingPosting = await prisma.jobPosting.findUnique({
      where: { source_sourceJobId: { source: raw.source, sourceJobId: raw.sourceJobId } },
    });

    if (existingPosting) {
      await prisma.jobPosting.update({
        where: { id: existingPosting.id },
        data: { lastSeenAt: now },
      });
      await prisma.job.update({
        where: { id: existingPosting.jobId },
        data: { lastSeenAt: now, seenCount: { increment: 1 } },
      });
      stats.updated++;
      continue;
    }

    const key = canonicalKey(raw.company, raw.title);
    const existingJob = await prisma.job.findUnique({ where: { canonicalKey: key } });

    if (existingJob) {
      await prisma.jobPosting.create({
        data: {
          jobId: existingJob.id,
          source: raw.source,
          sourceJobId: raw.sourceJobId,
          url: raw.url,
          salaryRaw: raw.salaryRaw,
          postedAt: raw.postedAt,
        },
      });
      await prisma.job.update({
        where: { id: existingJob.id },
        data: { lastSeenAt: now, seenCount: { increment: 1 } },
      });
      stats.updated++;
      continue;
    }

    // Brand-new job: parse and score.
    const text = `${raw.description ?? ""}\n${(raw.tags ?? []).join(" ")}`;
    const salary = parseSalary(raw.salaryRaw, prefs.usdToInr);
    const salaryMinLpa = raw.salaryMinLpaOverride ?? salary?.minLpa ?? null;
    const salaryMaxLpa = raw.salaryMaxLpaOverride ?? salary?.maxLpa ?? null;
    const experience = parseExperience(`${raw.title}\n${text}`);
    const { workMode, eligibility } = classifyWorkMode(raw.location, raw.description);
    const { score, breakdown } = computeScore(
      {
        title: raw.title,
        workMode,
        eligibility,
        salaryMinLpa,
        salaryMaxLpa,
        experience,
        text,
      },
      prefs
    );

    const companyNorm = normalizeCompany(raw.company) || raw.company.toLowerCase();
    const company = await prisma.company.upsert({
      where: { nameNormalized: companyNorm },
      update: {},
      create: { name: raw.company, nameNormalized: companyNorm },
    });

    await prisma.job.create({
      data: {
        canonicalKey: key,
        title: raw.title,
        companyId: company.id,
        location: raw.location,
        workMode,
        remoteEligibility: eligibility,
        salaryRaw: raw.salaryRaw,
        salaryMinLpa,
        salaryMaxLpa,
        experienceMin: experience?.min ?? null,
        experienceMax: experience?.max ?? null,
        description: raw.description?.slice(0, 8000),
        url: raw.url,
        tags: raw.tags ?? [],
        postedAt: raw.postedAt,
        score,
        scoreBreakdown: breakdown as unknown as Prisma.InputJsonValue,
        postings: {
          create: {
            source: raw.source,
            sourceJobId: raw.sourceJobId,
            url: raw.url,
            salaryRaw: raw.salaryRaw,
            postedAt: raw.postedAt,
          },
        },
      },
    });
    stats.newJobs++;
  }

  return stats;
}
