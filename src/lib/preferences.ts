import { prisma } from "./db";

// All scoring/filtering knobs live here, not in business logic.
// Defaults below; overridable via the Setting table (key = "preferences").

export interface Preferences {
  myExperienceYears: number;
  maxExperiencePreferred: number;
  onsiteMinSalaryLpa: number;
  usdToInr: number;
  weights: {
    remoteEligible: number;
    remoteNeedsReview: number;
    hybrid: number;
    onsite: number;
    salaryHighLpa: number; // >= salaryHighThresholdLpa
    salaryOkLpa: number; // >= onsiteMinSalaryLpa
    salaryUnknown: number;
    expPerfect: number;
    expAcceptable: number;
    expSlightlyAbove: number;
    expFarAbove: number;
    titlePreferred: number;
    titleAcceptable: number;
    titleAvoid: number;
    perSkill: number;
    maxSkillPoints: number;
  };
  salaryHighThresholdLpa: number;
  preferredTitles: string[]; // matched case-insensitively as substrings
  acceptableTitles: string[];
  avoidTitles: string[];
  skills: string[];
}

export const DEFAULT_PREFERENCES: Preferences = {
  myExperienceYears: 2,
  maxExperiencePreferred: 4,
  onsiteMinSalaryLpa: 10,
  usdToInr: 88,
  weights: {
    remoteEligible: 30,
    remoteNeedsReview: 20,
    hybrid: 15,
    onsite: 10,
    salaryHighLpa: 25,
    salaryOkLpa: 20,
    salaryUnknown: 5,
    expPerfect: 20,
    expAcceptable: 12,
    expSlightlyAbove: 8,
    expFarAbove: -20,
    titlePreferred: 15,
    titleAcceptable: 10,
    titleAvoid: -25,
    perSkill: 5,
    maxSkillPoints: 25,
  },
  salaryHighThresholdLpa: 15,
  preferredTitles: [
    "backend engineer",
    "back end engineer",
    "back-end engineer",
    "software engineer",
    "full stack",
    "fullstack",
    "sde",
    "software development engineer",
    "product engineer",
    "ai engineer",
    "ai product engineer",
    "software developer",
    "node",
    "typescript engineer",
  ],
  acceptableTitles: [
    "frontend engineer",
    "front end engineer",
    "front-end engineer",
    "platform engineer",
    "integration engineer",
    "developer",
    "web engineer",
  ],
  avoidTitles: [
    "senior staff",
    "staff engineer",
    "principal",
    "engineering manager",
    "director",
    "vp ",
    "head of",
    "architect",
    "lead engineer",
    "tech lead",
    "10+ years",
    "copywriter",
    "content writer",
    "designer",
    "marketing",
    "sales",
    "recruiter",
    "customer support",
    "account executive",
    "accountant",
    "office assistant",
    "virtual assistant",
    "executive assistant",
    "project manager",
    "product manager",
  ],
  // Mirrors the actual resume: React/Next-centric full stack with
  // Node/Express + Prisma/Postgres/MongoDB. No Kafka/K8s-style infra.
  skills: [
    "react",
    "next.js",
    "nextjs",
    "typescript",
    "javascript",
    "node",
    "node.js",
    "express",
    "prisma",
    "postgres",
    "postgresql",
    "mongodb",
    "tailwind",
    "zustand",
    "shadcn",
    "llm",
    "ai",
    "openai",
  ],
};

export async function loadPreferences(): Promise<Preferences> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: "preferences" } });
    if (!row) return DEFAULT_PREFERENCES;
    const stored = row.value as Partial<Preferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...stored,
      weights: { ...DEFAULT_PREFERENCES.weights, ...(stored.weights ?? {}) },
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}
