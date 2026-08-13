import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { loadPreferences } from "@/lib/preferences";
import { computeScore } from "@/lib/engine/score";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Recomputes score + breakdown for every stored job using the current
// preferences. Call after tuning weights/skills — no re-fetch needed.
export async function POST() {
  const prefs = await loadPreferences();
  const jobs = await prisma.job.findMany();
  let changed = 0;

  for (const job of jobs) {
    const { score, breakdown } = computeScore(
      {
        title: job.title,
        workMode: job.workMode,
        eligibility: job.remoteEligibility,
        salaryMinLpa: job.salaryMinLpa,
        salaryMaxLpa: job.salaryMaxLpa,
        experience:
          job.experienceMin != null
            ? { min: job.experienceMin, max: job.experienceMax }
            : null,
        text: `${job.description ?? ""}\n${job.tags.join(" ")}`,
      },
      prefs
    );
    if (score !== job.score) changed++;
    await prisma.job.update({
      where: { id: job.id },
      data: { score, scoreBreakdown: breakdown as unknown as Prisma.InputJsonValue },
    });
  }

  return NextResponse.json({ ok: true, jobs: jobs.length, changed });
}

export const GET = POST; // convenient to trigger from the browser
