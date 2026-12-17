import { expect, test } from "vitest";
import source from "../service-usage.json";
import { prepare } from "../src/lib/validation";
import { dashboard, summarize, assess } from "../src/lib/metrics";
import { GET } from "../src/app/api/usage/route";

const data = prepare(source);
const week = dashboard(data, "", 7);

test("serves the audited observations as JSON without changing the source", async () => {
  const response = GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/json");
  const body = await response.json();
  // The Oct 25 ledger report follows several Oct 26 reports in the file.
  const expected = [
    ...new Map(source.map((row) => [JSON.stringify(row), row])).values(),
  ]
    .filter((row) => row.service !== "Payments-API")
    .sort((a, b) => a.date.localeCompare(b.date));
  expect(body.records).toEqual(expected);
  expect(body.rawCount).toBe(241);
  expect(body.services).toEqual(
    [...new Set(expected.map((r) => r.service))].sort(),
  );
});

test("deduplicates exact matches and isolates ambiguous identity", () => {
  expect(data.rawCount).toBe(241);
  expect(data.records).toHaveLength(239);
  expect(data.services).toHaveLength(8);
  expect(data.dates).toHaveLength(30);
  expect(data.issues).toHaveLength(6);
  expect(data.issues).toContain("2026-10-19 · web-gateway · missing report");
  expect(
    data.records
      .filter((r) => r.date === "2026-10-19" && r.service === "payments-api")
      .map((r) => r.requests),
  ).toEqual([95398]);
});

test("preserves field-level anomalies without losing requests", () => {
  expect(data.records.filter((r) => r.cost_usd < 0)).toHaveLength(1);
  expect(summarize(data.records)).toMatchObject({
    samples: 237,
    requests: 44229319,
    errors: 167518,
  });
  expect(data.issues).toEqual(
    expect.arrayContaining([
      "2026-10-05 · media-resize · latency unavailable",
      "2026-10-15 · auth-api · latency unavailable",
      "2026-10-09 · search · negative cost, excluded from spend",
      "2026-10-12 · payments-api · removed exact duplicate",
      "2026-10-19 · Payments-API · quarantined conflicting observation",
    ]),
  );
});

test("rejects invalid dates, negative requests and impossible error counts", () => {
  expect(() => prepare([])).toThrow("No usable observations");
  const row = source[0];
  expect(
    prepare([
      row,
      { ...row, date: "2026-02-29" },
      { ...row, requests: -1 },
      { ...row, errors: row.requests + 1 },
    ]).records,
  ).toEqual([row]);
});

test("weights daily rates by traffic and handles zero traffic", () => {
  const row = source[0];
  expect(
    summarize(
      [100, 10000].map((requests) => ({ ...row, requests, errors: 10 })),
    ).rate,
  ).toBeCloseTo(0.198, 3);
  expect(summarize([{ ...row, requests: 0, errors: 0 }]).rate).toBeNull();
  expect(summarize([]).p95).toBeNull();
});

test("uses inclusive seven-day boundaries", () => {
  expect(week.dates[0]).toBe("2026-10-24");
  expect(week.total).toMatchObject({ requests: 10454127, errors: 62655 });
  expect(week.total.rate).toBeCloseTo(0.5993, 4);
});

test("flags search once for two triggers and withholds incomplete comparisons", () => {
  expect(week.assessed).toBe(7);
  expect(week.flagged).toHaveLength(1);
  expect(week.flagged[0]).toMatchObject({
    name: "search",
    errorsUp: true,
    slower: true,
    errors: 42156,
    p95: 1102,
    before: { p95: 264 },
  });
  expect(week.breakdown.find((r) => r.name === "web-gateway")?.status).toBe(
    "Limited data",
  );
});

test("filters service history and shows gaps", () => {
  const result = dashboard(data, "media-resize", 30);
  expect(result.total.samples).toBe(29);
  expect(result.trend[4].p95).toBeNull();
  expect(result.breakdown).toHaveLength(1);
  expect(dashboard(data, "", 14).trend[2].rate).toBeNull();
});

test("ignores small absolute changes and handles missing history", () => {
  const baseline = { ...week.total, count: 7, rate: 0.01, p95: 40 };
  expect(assess({ ...baseline, rate: 0.02, p95: 80 }, baseline).status).toBe(
    "No trigger",
  );
  expect(assess(baseline, summarize([])).status).toBe("Limited data");
});

test("matches service substrings case-insensitively and handles no matches", () => {
  const result = dashboard(data, "", 7, " Api ");
  expect(result.breakdown.map((r) => r.name).sort()).toEqual([
    "auth-api",
    "payments-api",
  ]);
  expect(result.total).toMatchObject({ requests: 1708589, errors: 4818 });
  expect(result.trend[6].requests).toBe(265709);
  expect(result.trend[6].p95).toBeNull();
  expect(dashboard(data, "", 7, "ear").trend[6].p95).toBe(1389);
  const empty = dashboard(data, "", 7, "absent");
  expect(empty.total.count).toBe(0);
  expect(empty.trend.every((r) => r.requests === null)).toBe(true);
  expect(empty.flagged).toHaveLength(0);
});

test("anchors the weekly review to the inclusive custom end date", () => {
  const result = dashboard(data, "search", {
    from: "2026-10-17",
    to: "2026-10-23",
  });
  expect(result.total).toMatchObject({
    requests: 1605568,
    errors: 13495,
    p95: 264,
  });
  expect(result.currentWeek).toEqual(result.dates);
  expect(result.priorWeek.at(-1)).toBe("2026-10-16");
  expect(result.assessed).toBe(1);
  expect(result.flagged).toHaveLength(0);
  const early = dashboard(data, "search", {
    from: "2026-10-01",
    to: "2026-10-05",
  });
  expect(early.assessed).toBe(0);
  expect(early.flagged).toHaveLength(0);
});

test("distinguishes a missing service-day from a day with zero traffic", () => {
  const day = { from: "2026-10-19", to: "2026-10-19" };
  const result = dashboard(data, "web-gateway", day);
  expect(result.expected).toBe(1);
  expect(result.total.count).toBe(0);
  expect(result.trend).toEqual([
    { date: day.from, requests: null, rate: null, p95: null },
  ]);
  const all = dashboard(data, "", day);
  expect(all.total.count).toBe(7);
  expect(all.trend[0].rate).toBeNull();
});

test("checks all services and date presets against raw observed counts", () => {
  for (const service of ["", ...data.services]) {
    for (const days of [7, 14, 30]) {
      const result = dashboard(data, service, days);
      const rows = source.filter(
        (r, index) =>
          r.service !== "Payments-API" &&
          (!service || r.service === service) &&
          Number(r.date.slice(-2)) > 30 - days &&
          source.findIndex(
            (other) => other.date === r.date && other.service === r.service,
          ) === index,
      );
      const requests = rows.reduce((acc, r) => acc + r.requests, 0);
      const errors = rows.reduce((acc, r) => acc + r.errors, 0);
      expect(result.total).toMatchObject({ requests, errors });
      expect(result.total.rate).toBeCloseTo((errors / requests) * 100, 8);
      expect(result.trend).toHaveLength(days);
      expect(result.breakdown.reduce((sum, r) => sum + r.errors, 0)).toBe(
        errors,
      );
    }
  }
});

test("requires both thresholds and sufficient valid latency samples", () => {
  const base = { ...week.total, count: 7, samples: 7, rate: 1, p95: 200 };
  expect(assess({ ...base, rate: 1.5, p95: 300 }, base)).toMatchObject({
    errorsUp: true,
    slower: true,
  });
  expect(assess({ ...base, rate: 1.49, p95: 299 }, base).status).toBe(
    "No trigger",
  );
  expect(assess({ ...base, samples: 5, p95: 600 }, base).status).toBe(
    "Limited data",
  );
  expect(assess({ ...base, samples: 6, p95: 600 }, base).status).toBe("Review");
  expect(assess({ ...base, samples: 5, rate: 2 }, base).status).toBe("Review");
});
