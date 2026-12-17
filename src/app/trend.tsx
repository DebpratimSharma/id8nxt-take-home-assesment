import {
  Line,
  LineChart,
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
export type ChartMetric = "rate" | "requests" | "p95";
export default function Trend({
  rows,
  single,
  metric: key,
  onMetricChange,
}: {
  rows: Point[];
  single: boolean;
  metric: ChartMetric;
  onMetricChange: (metric: ChartMetric) => void;
}) {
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
        <label className="dropdown">
          <select
            aria-label="Chart metric"
            value={key}
            onChange={(e) => onMetricChange(e.target.value as ChartMetric)}
          >
            <option value="rate">Error rate</option>
            <option value="requests">Requests</option>
            {single && <option value="p95">Daily p95</option>}
          </select>
        </label>
      </div>
      <div className="h-52 text-xs">
        {points.every((point) => point[key] === null) ? (
          <p role="status" className="grid h-full place-items-center text-sm">
            No complete daily measurements for this metric.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ right: 22, top: 8, bottom: 4 }}>
              <CartesianGrid
                stroke="var(--border)"
                vertical={false}
                strokeDasharray="4 4"
              />
              <XAxis
                stroke="var(--muted)"
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                minTickGap={22}
              />
              <YAxis
                stroke="var(--muted)"
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) =>
                  Intl.NumberFormat("en-US", {
                    notation: "compact",
                    maximumFractionDigits: 2,
                  }).format(v) + unit
                }
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border)",
                  borderRadius: 8,
                }}
                itemStyle={{ color: "var(--accent)" }}
                cursor={{ stroke: "var(--muted)" }}
              />
              <Line
                dataKey={key}
                name={name}
                unit={unit}
                stroke="var(--accent)"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "var(--surface)" }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
