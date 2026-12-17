import { Link, useLocation } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { grid, hours, monthName, type Calendar, type ReviewDay, type DayView } from "~/lib/work";
export type Answer = { ok: boolean; error?: string; saved?: unknown };
export function Feedback({ answer, pending }: { answer?: Answer; pending: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (answer && !answer.ok && !pending) ref.current?.focus();
  }, [answer, pending]);
  return pending ? (
    <p role="status">Saving…</p>
  ) : answer ? (
    <div
      tabIndex={-1}
      ref={ref}
      role={answer.ok ? "status" : "alert"}
      className={"message " + (answer.ok ? "success" : "error")}
    >
      {answer.ok ? "Saved" : answer.error}
    </div>
  ) : null;
}
export function Heading({
  title,
  calendar,
  children,
}: {
  title: string;
  calendar?: Calendar;
  children?: ReactNode;
}) {
  const location = useLocation();
  function next(n: number) {
    const d = new Date(calendar!.month + "-01T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + n);
    return location.pathname + "?month=" + d.toISOString().slice(0, 7);
  }
  return (
    <div className="bar">
      <h1>{title}</h1>
      <div className="row no-print">
        {children}
        {calendar && (
          <>
            <Link className="btn" aria-label="Previous month" to={next(-1)}>
              <ChevronLeft size={16} />
            </Link>
            <b>{monthName(calendar.month)}</b>
            {calendar.month < calendar.today.slice(0, 7) ? (
              <Link className="btn" aria-label="Next month" to={next(1)}>
                <ChevronRight size={16} />
              </Link>
            ) : (
              <button className="btn" aria-label="Next month" disabled>
                <ChevronRight size={16} />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
export function Stats({ items }: { items: [string, ReactNode, ReactNode?][] }) {
  return (
    <div className="stats">
      {items.map(([label, value, hint]) => (
        <div className="stat" key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
          {hint && <small>{hint}</small>}
        </div>
      ))}
    </div>
  );
}
export function Chip({ value }: { value: string }) {
  return <span className={"chip " + value}>{value.replaceAll("-", " ")}</span>;
}
export function MonthGrid({
  cal,
  days,
  selected,
  onPick,
  from,
  through,
}: {
  cal: Calendar;
  days: (DayView | ReviewDay)[];
  selected: string;
  onPick: (date: string) => void;
  from: string;
  through: string;
}) {
  return (
    <div className="panel stack">
      <h2>{monthName(cal.month)}</h2>
      <div className="calendar">
        {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"].map((v, i) => (
          <small key={v} className={cal.offDays.includes((i + 6) % 7) ? "off" : ""}>
            {v}
          </small>
        ))}
        {grid(cal.month).map((date, i) => {
          if (!date) return <span key={i} />;
          const d = days.find((v) => v.date === date),
            holiday = cal.holidays.find((h) => h.date === date),
            off = !!holiday || cal.offDays.includes(new Date(date).getUTCDay()),
            n = d && "minutes" in d ? d.minutes : null;
          const ratio = (n ?? 0) / cal.dailyMinutes;
          const detail =
            d?.status === "draft"
              ? "Draft"
              : d?.status === "returned"
                ? "Fix"
                : n !== null
                  ? hours(n)
                  : holiday
                    ? "Off"
                    : off
                      ? "Off"
                      : "";
          return (
            <button
              key={date}
              type="button"
              className={(d?.status ?? "") + (off ? " off" : "")}
              disabled={date > cal.today || date < from || date > through}
              aria-pressed={date === selected}
              aria-current={date === cal.today ? "date" : undefined}
              title={holiday?.name}
              aria-label={[
                date,
                d?.status ?? "empty",
                n !== null ? hours(n) : "",
                holiday?.name,
              ].join(" ")}
              style={
                d?.status === "submitted"
                  ? {
                      background: `color-mix(in srgb, var(--color-chart-revenue) ${ratio > 1.25 ? 35 : ratio >= 1 ? 29 : ratio >= 0.5 ? 21 : 14}%, var(--card))`,
                      color: "var(--foreground)",
                    }
                  : undefined
              }
              onClick={() => onPick(date)}
            >
              {+date.slice(-2)}
              <small>{detail || "·"}</small>
            </button>
          );
        })}
      </div>
      <small>Blue · submitted &nbsp; Dashed · draft &nbsp; Fix · returned</small>
      {cal.holidays.map((h) => (
        <small key={h.date}>
          {h.date} · {h.name}
        </small>
      ))}
    </div>
  );
}
