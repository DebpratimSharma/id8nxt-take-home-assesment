import { expect, test } from "vitest";
import source from "../service-usage.json";
import { prepare } from "../src/lib/validation";
import { dashboard, summarize, assess } from "../src/lib/metrics";

const data = prepare(source);
const week = dashboard(data, "", 7);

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
});

test("rejects invalid dates, negative requests and impossible error counts", () => {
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
