import type { Preferences } from "../preferences";
import type { WorkMode, RemoteEligibility } from "@prisma/client";
import type { ParsedExperience } from "./experience";

export interface ScoreInput {
  title: string;
  workMode: WorkMode;
  eligibility: RemoteEligibility;
  salaryMinLpa: number | null;
  salaryMaxLpa: number | null;
  experience: ParsedExperience | null;
  text: string; // description + tags, for skill matching
}

export interface ScoreBreakdownEntry {
  label: string;
  points: number;
}

export interface ScoreResult {
  score: number;
  breakdown: ScoreBreakdownEntry[];
}

export function computeScore(input: ScoreInput, prefs: Preferences): ScoreResult {
  const w = prefs.weights;
  const breakdown: ScoreBreakdownEntry[] = [];
  const add = (label: string, points: number) => {
    if (points !== 0) breakdown.push({ label, points });
  };

  // Location
  if (input.workMode === "REMOTE") {
    if (input.eligibility === "NOT_ELIGIBLE") add("Remote but not eligible from India", -40);
    else if (input.eligibility === "NEEDS_REVIEW") add("Remote (eligibility needs review)", w.remoteNeedsReview);
    else add("Remote, eligible from India", w.remoteEligible);
  } else if (input.workMode === "HYBRID") {
    add("Hybrid", w.hybrid);
  } else if (input.workMode === "ONSITE") {
    add("Onsite", w.onsite);
  }

  // Salary (normalized to INR LPA)
  const salMax = input.salaryMaxLpa ?? input.salaryMinLpa;
  if (salMax == null) {
    add("Salary unknown", w.salaryUnknown);
  } else if (salMax >= prefs.salaryHighThresholdLpa) {
    add(`Salary ≥ ₹${prefs.salaryHighThresholdLpa} LPA`, w.salaryHighLpa);
  } else if (salMax >= prefs.onsiteMinSalaryLpa) {
    add(`Salary ≥ ₹${prefs.onsiteMinSalaryLpa} LPA`, w.salaryOkLpa);
  } else if (input.workMode === "ONSITE" || input.workMode === "HYBRID") {
    add(`Onsite/hybrid below ₹${prefs.onsiteMinSalaryLpa} LPA`, -30);
  }

  // Experience fit. Sweet spot: the range starts at/below my level AND
  // stays within maxExperiencePreferred (e.g. 1–2, 0–2, 1–3 for a 2 YOE
  // profile). Ranges that start low but stretch high (2–6) score less;
  // starting 1 yr above me is a stretch; 2+ yrs above is too senior.
  if (input.experience) {
    const { min, max } = input.experience;
    const mine = prefs.myExperienceYears;
    const cap = prefs.maxExperiencePreferred;
    if (min <= mine && max !== null && max <= cap) {
      add(`Experience sweet spot (${min}–${max} yrs)`, w.expPerfect);
    } else if (min <= mine) {
      add(`Experience fits (${min}–${max ?? "+"} yrs, stretches past ${cap})`, w.expAcceptable);
    } else if (min - mine === 1) {
      add(`Experience slightly above (${min}${max ? `–${max}` : "+"} yrs)`, w.expSlightlyAbove);
    } else {
      add(`Requires ${min}${max ? `–${max}` : "+"} yrs — too senior`, w.expFarAbove);
    }
  }

  // Title
  const title = input.title.toLowerCase();
  if (prefs.avoidTitles.some((t) => title.includes(t))) {
    add("Title in avoid list", w.titleAvoid);
  } else if (prefs.preferredTitles.some((t) => title.includes(t))) {
    add("Preferred title", w.titlePreferred);
  } else if (prefs.acceptableTitles.some((t) => title.includes(t))) {
    add("Acceptable title", w.titleAcceptable);
  }

  // Skills
  const text = input.text.toLowerCase();
  const matched = prefs.skills.filter((s) =>
    new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text)
  );
  if (matched.length > 0) {
    const points = Math.min(matched.length * w.perSkill, w.maxSkillPoints);
    add(`Skills: ${matched.slice(0, 6).join(", ")}`, points);
  }

  const score = Math.max(0, Math.min(100, breakdown.reduce((s, b) => s + b.points, 0)));
  return { score, breakdown };
}
