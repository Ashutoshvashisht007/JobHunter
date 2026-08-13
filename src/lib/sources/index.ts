import type { JobSource } from "./types";
import { remoteOkSource } from "./remoteok";
import { remotiveSource } from "./remotive";
import { hnSource } from "./hn";

export const SOURCES: JobSource[] = [remoteOkSource, remotiveSource, hnSource];

export function getSource(name: string): JobSource | undefined {
  return SOURCES.find((s) => s.name === name);
}
