export interface RawJob {
  source: string;
  sourceJobId: string;
  title: string;
  company: string;
  location?: string;
  salaryRaw?: string;
  salaryMinLpaOverride?: number; // when the API gives structured numbers
  salaryMaxLpaOverride?: number;
  description?: string;
  url: string;
  tags?: string[];
  postedAt?: Date;
}

export interface JobSource {
  name: string;
  fetchJobs(): Promise<RawJob[]>;
}
