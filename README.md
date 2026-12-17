# Service overview

A morning review for eight services, using the October 1–30, 2026 snapshot in [service-usage.json](service-usage.json).

## Run locally

Use Node.js 24 and npm. Install dependencies with `npm ci`, then run `npm run dev`. Open [localhost:3000](http://localhost:3000). No environment variables or external services are required.

Run `npm test` for Vitest, `npm run lint` for ESLint, and `npx tsc --noEmit` for a standalone type check. Run `npm run build` followed by `npm start` for production.

The dashboard follows your device theme by default. Select the sun or moon in the header to save a light or dark override in this browser's local storage. Select the monitor to clear the override and follow the device again.

## Dashboard preview

| October 24–30 | Observed value |
| --- | --- |
| Error rate | 0.60% across 10,454,127 requests |
| Total errors | 62,655, including 42,156 from search |
| Requires attention | 1 of 7 assessed services, with 1 incomplete comparison |

Select **View search** to investigate the largest contributor. Its error rate rose from 0.84% to 2.70% and median daily p95 rose from 264 ms to 1,102 ms compared with October 17–23. The chart switches between daily error rate, request volume and, for a single service, daily p95.

Type part of a service name to filter the whole dashboard. For example, `api` matches both auth-api and payments-api. Matching ignores case. Choosing an exact service clears the search. Select a preset or **Custom** for inclusive dates within the snapshot. Reset restores all services, the last seven days and the error-rate chart.

## How it works

The Next.js App Router serves the page and [GET /api/usage](http://localhost:3000/api/usage). The route imports the snapshot at build time, validates it with Zod and returns records, services, dates, rawCount and issues. Rebuild production after replacing the file. Invalid JSON fails compilation. If validation leaves no usable data the route returns HTTP 500.

The TypeScript React client fetches the snapshot on mount. With only 239 usable records, local filtering avoids more network requests. [Validation](src/lib/validation.ts) and [metrics](src/lib/metrics.ts) are independent of Tailwind CSS and Recharts rendering. The [tests](tests/usage.test.ts) cover the API response, all service and preset combinations, historical comparisons, gaps, and synthetic edge cases.

## Reading the numbers

- **Error rate** is 100 × total reported errors / total requests. This assumes comparable request and error counts. A zero denominator gives an unavailable rate.
- **Total errors** sums observed errors for the selected services and dates. Presets end on the last date in the dataset. Incomplete totals carry a coverage warning and incomplete days leave gaps in the trend.
- **Requires attention** counts each matching service once if either rule below fires. The review compares the seven days ending on the selected end date with the preceding seven. This can use history before the displayed start date. Equal weeks reduce weekend effects.

A service triggers review if its error rate rises by at least 0.5 percentage points and reaches at least 1.5 times its baseline, or if its median daily p95 increases by at least 100 ms and reaches at least 1.5 times its baseline. The absolute floors limit noise on small baselines. Each week needs seven reports, positive aggregate requests for rates and at least six valid daily p95 readings for latency. A valid trigger remains visible even if the other measure is unavailable. Otherwise incomplete comparisons show limited data.

These heuristics identify changes for investigation. They cannot establish outages, root causes or compliance with an SLA. The median describes a typical day's p95 for one service. A combined request-level percentile would require latency distributions.

## Source quality

The original file is unchanged. Of 241 rows, 239 are usable across 240 expected service-days. The feed assumes one region and one observation per service per day.

- October 12 had an identical payments-api duplicate. Count it once.
- October 19 had conflicting payments-api and Payments-API values. Keep the single canonical lowercase observation and quarantine the conflicting one. Its traffic resembles the missing web-gateway report, but its identity is unconfirmed. Leave the gap and withhold the gateway comparison.
- Missing p95 for media-resize on October 5 and auth-api on October 15 affects latency only.
- The October 9 search cost of −$130.28 could be a credit or an error. Preserve and flag it. The dashboard does not calculate spend.
- The October 25 ledger observation occurs after some October 26 rows. Sort observations by date before building the timeline.
- Keep the sustained search slowdown. It is a plausible operational signal.

Across all dates the retained records contain 44,229,319 requests and 167,518 errors. The expandable quality section lists findings across the entire snapshot.

## Next improvement

Calibrate thresholds with service owners using their objectives and longer histories. A consistently slow service can escape a change-based rule, while a planned workload change can trigger one.
