import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Point = {
  date: string;
  rate: number | null;
  requests: number | null;
  p95: number | null;
};
export default function Trend({
  rows,
  single,
}: {
  rows: Point[];
  single: boolean;
}) {
  const [key, change] = useState("rate");
  const unit = key === "rate" ? "%" : key === "p95" ? " ms" : "";
  const name =
    key === "rate" ? "Error rate" : key === "p95" ? "Daily p95" : "Requests";
  const points = rows.map((r) => ({
    ...r,
    date: new Date(r.date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }),
    rate: r.rate === null ? null : Number(r.rate.toFixed(3)),
  }));
  return (
    <section>
      <div className="flex items-center justify-between gap-2 mb-5">
        <h2>Daily trend</h2>
        <label>
          <select
            aria-label="Chart metric"
            value={key}
            onChange={(e) => change(e.target.value)}
          >
            <option value="rate">Error rate</option>
            <option value="requests">Requests</option>
            {single && <option value="p95">Daily p95</option>}
          </select>
        </label>
      </div>
      <div className="h-52 text-xs">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ right: 22, top: 8, bottom: 4 }}>
            <defs>
              <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.17} />
                <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="#e6eaf2"
              vertical={false}
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              minTickGap={22}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) =>
                Intl.NumberFormat("en-US", {
                  notation: "compact",
                  maximumFractionDigits: 2,
                }).format(v) + unit
              }
            />
            <Tooltip />
            <Area
              dataKey={key}
              name={name}
              unit={unit}
              stroke="#4f46e5"
              strokeWidth={2.5}
              fill="url(#fade)"
              dot={{ r: 3, fill: "white" }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
