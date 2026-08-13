import type { WorkMode, RemoteEligibility } from "@prisma/client";

// Classifies work mode and, for remote jobs, whether they are plausibly
// open to someone based in India. Keyword-based and imperfect by design:
// ambiguous restrictions land in NEEDS_REVIEW instead of a silent wrong call.

const REMOTE_HINTS = /\b(remote|work from home|wfh|distributed|anywhere)\b/i;
const HYBRID_HINTS = /\bhybrid\b/i;

const OPEN_TO_INDIA =
  /\b(india|apac|asia|worldwide|anywhere|global|international|ist\b|any\s*where|all locations)\b/i;

const REGION_RESTRICTED =
  /\b(us[- ]?only|usa only|u\.s\. only|united states only|us residents|north america(?: only)?|americas(?: only)?|latam(?: only)?|europe(?: only)?|eu only|emea(?: only)?|uk only|united kingdom only|canada(?: only)?|australia(?: only)?|must be (?:located|based) in|authorized to work in the (?:us|u\.s\.|uk)|(?:est|pst|cst|cet|pt|et)\s*(?:time\s*zones?|hours)(?:\s*(?:required|only|overlap))?|timezone[s]?:?\s*(?:us|est|pst|cet))\b/i;

const COUNTRY_ONLY = /\b(?:usa?|u\.s\.a?\.?|united states|uk|united kingdom|canada|germany|france|netherlands|australia|singapore|poland|spain|portugal|brazil|mexico|argentina)\b/i;

export interface WorkModeResult {
  workMode: WorkMode;
  eligibility: RemoteEligibility;
}

export function classifyWorkMode(
  location: string | null | undefined,
  description: string | null | undefined
): WorkModeResult {
  const loc = (location ?? "").trim();
  const combined = `${loc} ${description ?? ""}`.slice(0, 4000);

  let workMode: WorkMode = "UNKNOWN";
  if (HYBRID_HINTS.test(loc) || (!loc && HYBRID_HINTS.test(combined))) workMode = "HYBRID";
  else if (REMOTE_HINTS.test(loc)) workMode = "REMOTE";
  else if (loc) workMode = "ONSITE";
  else if (REMOTE_HINTS.test(combined)) workMode = "REMOTE";

  if (workMode !== "REMOTE") {
    return { workMode, eligibility: "UNKNOWN" };
  }

  // Remote: figure out geographic eligibility from India.
  if (REGION_RESTRICTED.test(loc)) return { workMode, eligibility: "NOT_ELIGIBLE" };
  if (OPEN_TO_INDIA.test(loc)) return { workMode, eligibility: "ELIGIBLE" };

  // Location like "Remote - USA" without an explicit "only"
  const withoutRemote = loc.replace(REMOTE_HINTS, "").trim();
  if (withoutRemote && COUNTRY_ONLY.test(withoutRemote)) {
    return { workMode, eligibility: "NOT_ELIGIBLE" };
  }
  if (withoutRemote.length > 2) {
    // Names some other place we did not recognize — a human should glance at it.
    return { workMode, eligibility: "NEEDS_REVIEW" };
  }

  if (REGION_RESTRICTED.test(combined)) return { workMode, eligibility: "NEEDS_REVIEW" };
  return { workMode, eligibility: "ELIGIBLE" };
}
