import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { JobStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = (await req.json()) as { status?: string; notes?: string };

  const status = body.status as JobStatus | undefined;
  if (status && !Object.values(JobStatus).includes(status)) {
    return NextResponse.json({ error: "invalid status" }, { status: 400 });
  }

  const job = await prisma.job.update({
    where: { id },
    data: { ...(status ? { status } : {}) },
  });

  if (status === "APPLIED") {
    await prisma.application.upsert({
      where: { jobId: id },
      update: { status: "APPLIED" },
      create: { jobId: id, status: "APPLIED", notes: body.notes },
    });
  }

  return NextResponse.json({ ok: true, job: { id: job.id, status: job.status } });
}
