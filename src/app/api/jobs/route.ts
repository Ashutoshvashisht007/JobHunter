import { NextRequest, NextResponse } from "next/server";
import { ingestRawJobs } from "@/lib/engine/ingest";
import { loadPreferences } from "@/lib/preferences";

export const dynamic = "force-dynamic";

// Manual import: paste any job (LinkedIn/Naukri/career page URL etc.).
// POST { title, company, url, location?, salaryRaw?, description? }
export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    title?: string;
    company?: string;
    url?: string;
    location?: string;
    salaryRaw?: string;
    description?: string;
  };

  if (!body.title || !body.company || !body.url) {
    return NextResponse.json({ error: "title, company and url are required" }, { status: 400 });
  }

  const prefs = await loadPreferences();
  const stats = await ingestRawJobs(
    [
      {
        source: "manual",
        sourceJobId: body.url,
        title: body.title,
        company: body.company,
        url: body.url,
        location: body.location,
        salaryRaw: body.salaryRaw,
        description: body.description,
      },
    ],
    prefs
  );

  return NextResponse.json({ ok: true, ...stats });
}
