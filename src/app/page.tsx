"use client";

import { useEffect, useState } from "react";
import { ArrowRight, TriangleAlert, Info } from "lucide-react";
import DashboardFilters, { defaults, type Filters } from "./filters";
import { dashboard } from "../lib/metrics";
import type { UsageResponse } from "../lib/validation";
import Trend, { type ChartMetric } from "./trend";
import ThemeToggle from "./theme-toggle";

const number = (n: number) => n.toLocaleString("en-US");
const rate = (n: number | null) => (n === null ? "—" : n.toFixed(2) + "%");
const ms = (n: number | null) => (n === null ? "—" : number(n) + " ms");
const day = (d: string) =>
  new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

export default function Home() {
  const [data, setData] = useState<UsageResponse>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/usage", { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw Error();
        return res.json();
      })
      .then(setData)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);
  if (failed)
    return (
      <main role="alert">
        Couldn’t load usage data.{" "}
        <button onClick={() => location.reload()}>Retry</button>
      </main>
    );
  if (!data)
    return (
      <main role="status">
        Loading service overview…
        <div className="mt-6 h-44 rounded-xl bg-(--border) motion-safe:animate-pulse" />
      </main>
    );
  return <Overview data={data} />;
}

function Overview({ data }: { data: UsageResponse }) {
  const [filters, setFilters] = useState(defaults);
  const [metric, setMetric] = useState<ChartMetric>("rate");
  const { service, search, period } = filters;
  const {
    total,
    dates,
    expected,
    trend,
    breakdown,
    flagged,
    assessed,
    currentWeek,
    priorWeek,
    single,
  } = dashboard(data, service, period, search);
  const end = data.dates[data.dates.length - 1];
  const invalid =
    typeof period !== "number" &&
    (!period.from ||
      !period.to ||
      period.from < data.dates[0] ||
      period.to > end ||
      period.from > period.to);
  function update(next: Filters) {
    if (next.service !== service || next.search !== search) setMetric("rate");
    setFilters(next);
  }
  function select(name: string) {
    update({ ...filters, service: name, search: "" });
  }
  function reset() {
    setFilters(defaults);
    setMetric("rate");
  }
  const range = (list: string[]) =>
    list.length
      ? day(list[0]) + " – " + day(list[list.length - 1])
      : "unavailable";
  const top = [...breakdown].sort((a, b) => b.errors - a.errors)[0];
  const cards = [
    ["Error rate", rate(total.rate), number(total.requests) + " requests"],
    [
      "Total errors",
      number(total.errors),
      single || !total.errors
        ? range(dates)
        : ((100 * top.errors) / total.errors).toFixed(1) + "% from " + top.name,
    ],
    [
      "Requires attention",
      assessed ? String(flagged.length) : "—",
      assessed +
        " of " +
        breakdown.length +
        " assessed · " +
        range(currentWeek),
    ],
  ];
  return (
    <>
      <header>
        <div className="wrap flex items-center gap-3">
          <strong>Operations Dashboard</strong>
          <span className="report-date text-xs">
            Data through {day(end)}, {end.slice(0, 4)}
          </span>
          <ThemeToggle />
        </div>
      </header>
      <main>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1>Service overview</h1>
          <DashboardFilters
            filters={filters}
            services={data.services}
            dates={data.dates}
            onChange={update}
            onReset={reset}
          />
        </div>
        {!invalid && total.count > 0 && total.count < expected && (
          <p role="status">
            Partial coverage · {total.count} of {expected} reports. Totals
            include observed data only.
          </p>
        )}
        {invalid ? (
          <section role="alert">
            Choose a start and end date in order within {range(data.dates)}.
          </section>
        ) : !total.count ? (
          <section role="status">
            {breakdown.length
              ? "No reports for this selection."
              : "No matching services."}{" "}
            <button className="link" onClick={reset}>
              Reset filters
            </button>
          </section>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              {cards.map(([title, value, hint], i) => (
                <section key={title}>
                  <h3>{title}</h3>
                  <strong
                    className={
                      "metric " + (i === 2 && flagged.length ? "attention" : "")
                    }
                  >
                    {value}
                  </strong>
                  <small>{hint}</small>
                </section>
              ))}
            </div>
            {flagged.map((r) => (
              <aside key={r.name}>
                <TriangleAlert className="shrink-0" size={20} />
                <div className="flex-1">
                  <b>{r.name} performance is deteriorating</b>
                  <p>
                    {r.errorsUp && (
                      <>
                        Error rate rose from {rate(r.before.rate)} to{" "}
                        {rate(r.now.rate)}.{" "}
                      </>
                    )}
                    {r.slower && (
                      <>
                        Median daily p95 rose from {ms(r.before.p95)} to{" "}
                        {ms(r.now.p95)}.
                      </>
                    )}
                  </p>
                  <small>
                    {range(currentWeek)} compared with {range(priorWeek)}
                  </small>
                </div>
                {!single && (
                  <button onClick={() => select(r.name)}>
                    View {r.name} <ArrowRight size={15} />
                  </button>
                )}
              </aside>
            ))}
            {!flagged.length && (
              <p>
                {assessed
                  ? "No deterioration detected in assessed services."
                  : "Insufficient data for a seven-day comparison."}
              </p>
            )}
            <Trend
              rows={trend}
              single={single}
              metric={metric}
              onMetricChange={setMetric}
            />
            <section className="!p-0 overflow-hidden">
              <h2 className="px-5 py-4">Service breakdown</h2>
              <div className="overflow-x-auto">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Service",
                        "Requests",
                        "Errors",
                        "Error rate",
                        "Median daily p95",
                        "7-day review",
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {breakdown.map((r) => (
                      <tr key={r.name}>
                        <td>
                          <button
                            className="link"
                            onClick={() => select(r.name)}
                          >
                            {r.name}
                          </button>
                        </td>
                        <td>{r.count ? number(r.requests) : "—"}</td>
                        <td>{r.count ? number(r.errors) : "—"}</td>
                        <td>{rate(r.rate)}</td>
                        <td>
                          {ms(r.p95)}
                          {r.samples < dates.length && (
                            <small>
                              {" "}
                              ({r.samples}/{dates.length})
                            </small>
                          )}
                        </td>
                        <td>
                          <span
                            className={r.status === "Review" ? "badge" : ""}
                          >
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
        <details>
          <summary>How to read the metrics</summary>
          <p>
            Error rate is total errors divided by total requests, shown as a
            percentage. Totals include only reported days. The chart leaves gaps
            for incomplete days.
          </p>
          <p>
            Daily p95 is the latency in milliseconds at or below which 95% of
            requests completed. The table shows the median of those daily values
            for each service.
          </p>
          <p>
            Requires attention counts services with a 50% or greater increase in
            error rate or median daily p95. The rise must also reach 0.5
            percentage points or 100 ms respectively.
          </p>
          <p>
            The review compares seven days ending on the selected end date with
            the preceding week, even for a shorter display range. Missing daily
            reports limit comparisons. These rules flag changes for
            investigation, not outages.
          </p>
        </details>
        <details>
          <summary>
            <Info size={16} className="inline mr-2" />
            Data quality · {data.issues.length} findings across all dates
          </summary>
          <p>
            {data.records.length} usable reports from {data.rawCount} rows.
            Missing observations are never filled with zeros.
          </p>
          {data.issues.map((issue, i) => (
            <p key={i}>{issue}</p>
          ))}
        </details>
      </main>
    </>
  );
}
