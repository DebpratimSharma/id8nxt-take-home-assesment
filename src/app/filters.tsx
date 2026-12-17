import { CalendarDays, Layers3, RotateCcw, Search } from "lucide-react";
import type { Period } from "../lib/metrics";

export type Filters = { service: string; search: string; period: Period };

export const defaults: Filters = { service: "", search: "", period: 7 };

export default function DashboardFilters({
  filters,
  services,
  dates,
  onChange,
  onReset,
}: {
  filters: Filters;
  services: string[];
  dates: string[];
  onChange: (next: Filters) => void;
  onReset: () => void;
}) {
  const { service, search, period } = filters;
  const start = dates[0];
  const end = dates[dates.length - 1];
  return (
    <>
      <div className="filters">
        <label className="service-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search services"
            placeholder="Search services"
            value={search}
            onChange={(e) =>
              onChange({ ...filters, search: e.target.value, service: "" })
            }
          />
        </label>
        <label className="dropdown">
          <Layers3 size={16} />
          <select
            aria-label="Service"
            value={search.trim() ? "__matches" : service}
            onChange={(e) =>
              onChange({ ...filters, service: e.target.value, search: "" })
            }
          >
            {search.trim() && (
              <option value="__matches" disabled>
                Matches
              </option>
            )}
            <option value="">All services</option>
            {services.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="dropdown">
          <CalendarDays size={16} />
          <select
            aria-label="Date range"
            value={typeof period === "number" ? period : "custom"}
            onChange={(e) =>
              onChange({
                ...filters,
                period:
                  e.target.value === "custom"
                    ? { from: start, to: end }
                    : Number(e.target.value),
              })
            }
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={dates.length}>All {dates.length} days</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <button
          title="Reset filters"
          aria-label="Reset filters"
          onClick={onReset}
        >
          <RotateCcw size={16} />
        </button>
      </div>
      {typeof period !== "number" && (
        <div className="date-fields">
          {(["from", "to"] as const).map((boundary) => (
            <label key={boundary}>
              {boundary === "from" ? "From" : "To"}
              <input
                type="date"
                required
                min={start}
                max={end}
                value={period[boundary]}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    period: { ...period, [boundary]: e.target.value },
                  })
                }
              />
            </label>
          ))}
        </div>
      )}
    </>
  );
}
