import { prisma } from "@/lib/db";
import { JobStatus, WorkMode, Prisma } from "@prisma/client";
import { JobActions } from "./job-actions";
import Link from "next/link";

export const dynamic = "force-dynamic";

type Search = { status?: string; mode?: string; eligible?: string };

const MODE_BADGE: Record<string, string> = {
  REMOTE: "bg-emerald-500/15 text-emerald-600",
  HYBRID: "bg-amber-500/15 text-amber-600",
  ONSITE: "bg-blue-500/15 text-blue-600",
  UNKNOWN: "bg-zinc-500/15 text-zinc-500",
};

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const statusFilter = (params.status?.toUpperCase() as JobStatus) || "NEW";
  const modeFilter = params.mode?.toUpperCase() as WorkMode | undefined;

  const where: Prisma.JobWhereInput = {
    status: statusFilter,
    ...(modeFilter ? { workMode: modeFilter } : {}),
    ...(params.eligible === "1" ? { remoteEligibility: { in: ["ELIGIBLE", "NEEDS_REVIEW"] } } : {}),
  };

  const today = startOfToday();
  const [
    discoveredToday,
    totalNew,
    remoteEligible,
    onsiteGood,
    needsReview,
    saved,
    applied,
    jobs,
    lastRuns,
  ] = await Promise.all([
    prisma.job.count({ where: { firstSeenAt: { gte: today } } }),
    prisma.job.count({ where: { status: "NEW" } }),
    prisma.job.count({ where: { status: "NEW", workMode: "REMOTE", remoteEligibility: "ELIGIBLE" } }),
    prisma.job.count({
      where: { status: "NEW", workMode: { in: ["ONSITE", "HYBRID"] }, salaryMaxLpa: { gte: 10 } },
    }),
    prisma.job.count({ where: { status: "NEW", remoteEligibility: "NEEDS_REVIEW" } }),
    prisma.job.count({ where: { status: "SAVED" } }),
    prisma.application.count(),
    prisma.job.findMany({
      where,
      include: { company: true, postings: { select: { source: true } } },
      orderBy: [{ score: "desc" }, { firstSeenAt: "desc" }],
      take: 50,
    }),
    prisma.fetchRun.findMany({ orderBy: { startedAt: "desc" }, take: 3 }),
  ]);

  const stat = (label: string, value: number | string, href?: string) => {
    const inner = (
      <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="text-2xl font-semibold tabular-nums">{value}</div>
        <div className="mt-0.5 text-xs text-zinc-500">{label}</div>
      </div>
    );
    return href ? (
      <Link key={label} href={href} className="hover:opacity-80">
        {inner}
      </Link>
    ) : (
      <div key={label}>{inner}</div>
    );
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold">JobHunter</h1>
          <p className="text-sm text-zinc-500">
            {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
            {lastRuns[0] && (
              <>
                {" · last fetch: "}
                {lastRuns[0].source} {lastRuns[0].error ? "failed" : "ok"} at{" "}
                {lastRuns[0].startedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
              </>
            )}
          </p>
        </div>
      </header>

      <section className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {stat("Discovered today", discoveredToday)}
        {stat("Inbox (new)", totalNew, "/?status=new")}
        {stat("Remote · eligible", remoteEligible, "/?status=new&mode=remote&eligible=1")}
        {stat("Onsite ≥ ₹10 LPA", onsiteGood)}
        {stat("Needs review", needsReview)}
        {stat("Saved", saved, "/?status=saved")}
        {stat("Applied", applied, "/?status=applied")}
      </section>

      <nav className="mb-4 flex flex-wrap gap-2 text-sm">
        {(["NEW", "SAVED", "APPLIED", "SKIPPED"] as const).map((s) => (
          <Link
            key={s}
            href={`/?status=${s.toLowerCase()}`}
            className={`rounded-full px-3 py-1 ${
              statusFilter === s
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
            }`}
          >
            {s.charAt(0) + s.slice(1).toLowerCase()}
          </Link>
        ))}
        <span className="mx-1 text-zinc-300 dark:text-zinc-700">|</span>
        {(["REMOTE", "HYBRID", "ONSITE"] as const).map((m) => (
          <Link
            key={m}
            href={`/?status=${statusFilter.toLowerCase()}&mode=${modeFilter === m ? "" : m.toLowerCase()}`}
            className={`rounded-full px-3 py-1 ${
              modeFilter === m
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
            }`}
          >
            {m.charAt(0) + m.slice(1).toLowerCase()}
          </Link>
        ))}
      </nav>

      {jobs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 p-10 text-center text-sm text-zinc-500 dark:border-zinc-700">
          No jobs here yet. Trigger a fetch: <code className="rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">GET /api/cron/fetch</code>
        </div>
      ) : (
        <ul className="space-y-3">
          {jobs.map((job) => {
            const breakdown = (job.scoreBreakdown as { label: string; points: number }[] | null) ?? [];
            const sources = Array.from(new Set(job.postings.map((p) => p.source)));
            return (
              <li
                key={job.id}
                className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{job.title}</h2>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${MODE_BADGE[job.workMode]}`}>
                        {job.workMode}
                        {job.workMode === "REMOTE" && job.remoteEligibility === "NOT_ELIGIBLE" && " · not eligible"}
                        {job.workMode === "REMOTE" && job.remoteEligibility === "NEEDS_REVIEW" && " · review"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-zinc-500">
                      {job.company.name}
                      {job.location && <> · {job.location}</>}
                      {job.salaryMaxLpa != null && (
                        <>
                          {" · ₹"}
                          {job.salaryMinLpa != null && job.salaryMinLpa !== job.salaryMaxLpa
                            ? `${Math.round(job.salaryMinLpa)}–${Math.round(job.salaryMaxLpa)}`
                            : Math.round(job.salaryMaxLpa)}
                          {" LPA"}
                        </>
                      )}
                      {job.experienceMin != null && (
                        <> · {job.experienceMin}{job.experienceMax != null ? `–${job.experienceMax}` : "+"} yrs</>
                      )}
                      {" · "}
                      <span className="uppercase tracking-wide text-[11px]">{sources.join(", ")}</span>
                      {job.seenCount > 1 && <> · seen ×{job.seenCount}</>}
                    </p>
                    {breakdown.length > 0 && (
                      <details className="mt-1.5">
                        <summary className="cursor-pointer select-none text-xs text-zinc-400 hover:text-zinc-600">
                          score details
                        </summary>
                        <ul className="mt-1 space-y-0.5 text-xs text-zinc-500">
                          {breakdown.map((b, i) => (
                            <li key={i}>
                              <span className={b.points >= 0 ? "text-emerald-600" : "text-red-500"}>
                                {b.points >= 0 ? "+" : ""}
                                {b.points}
                              </span>{" "}
                              {b.label}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    <div className="mt-2.5">
                      <JobActions jobId={job.id} url={job.url} />
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xl font-bold tabular-nums">{job.score}</div>
                    <div className="text-[10px] uppercase tracking-wide text-zinc-400">score</div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
