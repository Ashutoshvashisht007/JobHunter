import { NextRequest, NextResponse } from "next/server";

// The dashboard holds personal data and lives on the public internet:
// gate everything behind HTTP Basic auth when DASHBOARD_PASSWORD is set.
// /api/cron/* is excluded — it authenticates via CRON_SECRET instead.
export function proxy(req: NextRequest) {
  const password = process.env.DASHBOARD_PASSWORD;
  if (!password) return NextResponse.next(); // local dev without auth

  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const decoded = atob(header.slice(6));
    const pass = decoded.slice(decoded.indexOf(":") + 1);
    if (pass === password) return NextResponse.next();
  }

  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="JobHunter"' },
  });
}

export const config = {
  matcher: ["/((?!api/cron|_next/static|_next/image|favicon.ico).*)"],
};
