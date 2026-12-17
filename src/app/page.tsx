"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  TriangleAlert,
  CalendarDays,
  Layers3,
  Info,
  RotateCcw,
} from "lucide-react";
import { dashboard } from "../lib/metrics";
import type { UsageResponse } from "../lib/validation";
import Trend from "./trend";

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
        <div className="mt-6 h-44 rounded-xl bg-slate-200 motion-safe:animate-pulse" />
      </main>
    );
  return <Overview data={data} />;
}

function Overview({ data }: { data: UsageResponse }) {
  const [service, select] = useState("");
  const [days, setDays] = useState(7);
  const { total, dates, expected, trend, breakdown, flagged, assessed } =
    dashboard(data, service, days);
  const end = dates[dates.length - 1];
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
      service || !total.errors
        ? range(dates)
        : ((100 * top.errors) / total.errors).toFixed(1) + "% from " + top.name,
    ],
    [
      "Requires attention",
      assessed ? String(flagged.length) : "—",
      assessed + " of " + breakdown.length + " assessed · last 7 days",
    ],
  ];
  return (
    <>
      <header>
        <div className="wrap flex items-center gap-3">
          <span className="logo">
            <Activity size={21} />
          </span>
          <strong>Operations</strong>
          <span className="ml-auto text-xs text-slate-600">
            Data through {day(end)}, {end.slice(0, 4)}
          </span>
        </div>
      </header>
      <main>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1>Service overview</h1>
          <div className="flex flex-wrap gap-2">
            <label>
              <Layers3 size={16} />
              <select
                aria-label="Service"
                value={service}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">All services</option>
                {data.services.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              <CalendarDays size={16} />
              <select
                aria-label="Date range"
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              >
                <option value={7}>Last 7 days</option>
                <option value={14}>Last 14 days</option>
                <option value={30}>All 30 days</option>
              </select>
            </label>
            <button
              title="Reset filters"
              aria-label="Reset filters"
              onClick={() => {
                select("");
                setDays(7);
              }}
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </div>
        {total.count < expected && (
          <p role="status">
            Partial coverage · {total.count} of {expected} reports. Totals
            include observed data only.
          </p>
        )}
        {!total.count ? (
          <section>
            No matching reports. Reset filters to see all services.
          </section>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              {cards.map(([title, value, hint], i) => (
                <section key={title}>
                  <h3>{title}</h3>
                  <strong
                    className={
                      "metric " +
                      (i === 2 && flagged.length ? "text-amber-800" : "")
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
                    {range(data.dates.slice(-7))} compared with{" "}
                    {range(data.dates.slice(-14, -7))}
                  </small>
                </div>
                {!service && (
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
                  : "Insufficient history for comparison."}
              </p>
            )}
            <Trend key={service} rows={trend} single={!!service} />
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
                        <td>{number(r.requests)}</td>
                        <td>{number(r.errors)}</td>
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
