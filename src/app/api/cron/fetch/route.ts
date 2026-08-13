import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { SOURCES, getSource } from "@/lib/sources";
import { ingestRawJobs } from "@/lib/engine/ingest";
import { loadPreferences } from "@/lib/preferences";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Triggered daily by Vercel Cron (see vercel.json), or manually:
//   GET /api/cron/fetch?source=remoteok
// Protected by CRON_SECRET when set (Vercel sends it as a Bearer token).
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const only = req.nextUrl.searchParams.get("source");
  const sources = only ? [getSource(only)].filter(Boolean) : SOURCES;
  if (sources.length === 0) {
    return NextResponse.json({ error: `unknown source: ${only}` }, { status: 400 });
  }

  const prefs = await loadPreferences();
  const results: Record<string, unknown> = {};

  for (const source of sources) {
    if (!source) continue;
    const run = await prisma.fetchRun.create({ data: { source: source.name } });
    try {
      const rawJobs = await source.fetchJobs();
      const stats = await ingestRawJobs(rawJobs, prefs);
      await prisma.fetchRun.update({
        where: { id: run.id },
        data: { finishedAt: new Date(), ...stats },
      });
      results[source.name] = stats;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await prisma.fetchRun.update({
        where: { id: run.id },
        data: { finishedAt: new Date(), error: message },
      });
      results[source.name] = { error: message };
    }
  }

  return NextResponse.json({ ok: true, results });
}
