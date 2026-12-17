import type { Usage, UsageResponse } from "./validation";

function median(values: number[]) {
  if (!values.length) return null;
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  return (values[mid] + values[Math.floor((values.length - 1) / 2)]) / 2;
}

export function summarize(rows: Usage[]) {
  const requests = rows.reduce((sum, r) => sum + r.requests, 0);
  const errors = rows.reduce((sum, r) => sum + r.errors, 0);
  const latency = rows.map((r) => r.p95_ms).filter((v) => v !== null);
  return {
    requests,
    errors,
    rate: requests ? (100 * errors) / requests : null,
    p95: median(latency),
    samples: latency.length,
    count: rows.length,
  };
}

type Summary = ReturnType<typeof summarize>;
const thresholds = {
  points: 0.5,
  rateRatio: 1.5,
  milliseconds: 100,
  latencyRatio: 1.5,
};

export function assess(now: Summary, before: Summary) {
  const complete = now.count === 7 && before.count === 7;
  const errorsUp =
    complete && now.rate !== null && before.rate !== null
      ? now.rate - before.rate >= thresholds.points &&
        now.rate >= before.rate * thresholds.rateRatio
      : null;
  const slower =
    complete &&
    now.samples >= 6 &&
    before.samples >= 6 &&
    now.p95 !== null &&
    before.p95 !== null
      ? now.p95 - before.p95 >= thresholds.milliseconds &&
        now.p95 >= before.p95 * thresholds.latencyRatio
      : null;
  const status =
    errorsUp || slower
      ? "Review"
      : errorsUp === null || slower === null
        ? "Limited data"
        : "No trigger";
  return { errorsUp, slower, status };
}

export type Period = number | { from: string; to: string };

export function dashboard(
  data: UsageResponse,
  service: string,
  period: Period,
  search = "",
) {
  const dates =
    typeof period === "number"
      ? data.dates.slice(-period)
      : data.dates.filter((date) => date >= period.from && date <= period.to);
  const query = search.trim().toLowerCase();
  const services = data.services.filter((s) =>
    service ? s === service : s.includes(query),
  );
  const single = services.length === 1;
  // Anchor comparisons to the selected end date, never to future reports.
  const historyDates = data.dates.filter(
    (date) => date <= dates[dates.length - 1],
  );
  const currentWeek = historyDates.slice(-7);
  const priorWeek = historyDates.slice(-14, -7);
  const rows = data.records.filter(
    (r) => services.includes(r.service) && dates.includes(r.date),
  );
  const trend = dates.map((date) => {
    const daily = summarize(rows.filter((r) => r.date === date));
    const complete = services.length > 0 && daily.count === services.length;
    return {
      date,
      rate: complete ? daily.rate : null,
      requests: complete ? daily.requests : null,
      p95: single ? daily.p95 : null,
    };
  });
  const breakdown = services
    .map((name) => {
      const history = data.records.filter((r) => r.service === name);
      const forDates = (dates: string[]) =>
        summarize(history.filter((r) => dates.includes(r.date)));
      const now = forDates(currentWeek);
      const before = forDates(priorWeek);
      return { name, ...forDates(dates), now, before, ...assess(now, before) };
    })
    .sort(
      (a, b) =>
        Number(b.status === "Review") - Number(a.status === "Review") ||
        b.errors - a.errors,
    );
  const flagged = breakdown.filter((r) => r.status === "Review");
  const assessed = breakdown.filter((r) => r.status !== "Limited data").length;
  return {
    dates,
    currentWeek,
    priorWeek,
    single,
    trend,
    breakdown,
    flagged,
    assessed,
    total: summarize(rows),
    expected: dates.length * services.length,
  };
}
