import { z } from "zod";

const observation = z
  .object({
    date: z.iso.date(),
    service: z.string().trim().min(1),
    region: z.string().trim().min(1),
    requests: z.int().nonnegative(),
    errors: z.int().nonnegative(),
    p95_ms: z.number().positive().nullable(),
    cost_usd: z.number(),
  })
  .refine((row) => row.errors <= row.requests);

export type Usage = z.infer<typeof observation>;
export type UsageResponse = ReturnType<typeof prepare>;

export function shift(date: string, days: number) {
  const value = new Date(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function prepare(input: unknown) {
  const raw = z.array(z.unknown()).parse(input);
  const issues: string[] = [];
  const seen = new Set<string>();
  const groups = new Map<string, Usage[]>();
  for (const [index, item] of raw.entries()) {
    const result = observation.safeParse(item);
    if (!result.success) {
      issues.push("Excluded invalid row " + (index + 1));
      continue;
    }
    const row = result.data;
    const fingerprint = JSON.stringify(row);
    const label = row.date + " · " + row.service;
    if (seen.has(fingerprint)) {
      issues.push(label + " · removed exact duplicate");
      continue;
    }
    seen.add(fingerprint);
    // Each service reports once per day in this single-region-per-service feed.
    const key = label.toLowerCase();
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }

  const records: Usage[] = [];
  for (const group of groups.values()) {
    const canonical = group.filter(
      (r) => r.service === r.service.toLowerCase(),
    );
    const chosen =
      group.length === 1
        ? group[0]
        : canonical.length === 1
          ? canonical[0]
          : null;
    for (const row of group) {
      const label = row.date + " · " + row.service;
      if (row !== chosen) {
        issues.push(label + " · quarantined conflicting observation");
        continue;
      }
      if (row.p95_ms === null) issues.push(label + " · latency unavailable");
      if (row.cost_usd < 0)
        issues.push(label + " · negative cost, excluded from spend");
      records.push({ ...row, service: row.service.toLowerCase() });
    }
  }
  if (!records.length) throw new Error("No usable observations");
  records.sort((a, b) => a.date.localeCompare(b.date));
  const services = [...new Set(records.map((r) => r.service))].sort();
  const start = records[0].date;
  const end = records[records.length - 1].date;
  const dates: string[] = [];
  const observed = new Set(records.map((r) => r.date + " · " + r.service));
  for (let date = start; date <= end; date = shift(date, 1)) {
    dates.push(date);
    for (const service of services) {
      const label = date + " · " + service;
      if (!observed.has(label)) issues.push(label + " · missing report");
    }
  }
  return { records, services, dates, issues, rawCount: raw.length };
}
