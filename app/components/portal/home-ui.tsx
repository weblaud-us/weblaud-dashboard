import type { ReactNode } from "react";
import { Link, useRevalidator } from "react-router";
import { ArrowRight, ChevronRight, RefreshCw, type LucideIcon } from "lucide-react";

export function HomeHeader({
  name,
  subtitle,
  children,
}: {
  name: string;
  subtitle: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold tracking-tight leading-tight">
          {name ? `Welcome back, ${name}` : "Welcome back"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {children}
    </header>
  );
}

export function SourceWarning({ missing }: { missing: string[] }) {
  const { state, revalidate } = useRevalidator();
  if (!missing.length) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-x-4 rounded-xl border border-warning-ink/30 bg-card px-4 py-2 text-sm text-warning-ink"
    >
      <p>Couldn’t load {missing.join(", ")}. Some details may be missing.</p>
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4"
        disabled={state !== "idle"}
        onClick={() => void revalidate()}
      >
        <RefreshCw size={15} aria-hidden />
        {state === "idle" ? "Retry" : "Refreshing…"}
      </button>
    </div>
  );
}

type SpotlightProps = {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  children?: ReactNode;
  to: string;
  action: string;
  onOpen?: () => void;
};
export function Spotlight({
  icon: Icon,
  eyebrow,
  title,
  children,
  to,
  action,
  onOpen,
}: SpotlightProps) {
  const content = (
    <>
      {action}
      <ArrowRight size={16} aria-hidden />
    </>
  );
  const style =
    "inline-flex min-h-11 max-w-full justify-center items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#123669] shadow-sm hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-linear-to-br from-[#122c53] via-[#153e77] to-[#1657ab] text-white shadow-surface">
      <svg
        className="pointer-events-none absolute -right-14 top-1/2 -z-10 h-[27rem] w-[27rem] -translate-y-1/2 opacity-35 @max-[540px]:opacity-15"
        viewBox="0 0 440 440"
        fill="none"
        aria-hidden
      >
        <g transform="rotate(-33 220 220)" stroke="#a4d3ff">
          {Array.from({ length: 13 }, (_, i) => (
            <rect
              key={i}
              x={110 + i * 7}
              y={20 + i * 7}
              width={340 - i * 14}
              height={400 - i * 14}
              rx={105 - i * 5}
              strokeOpacity={0.3 + i * 0.043}
            />
          ))}
        </g>
      </svg>
      <div className="flex flex-col items-start gap-5 p-5 @[600px]:flex-row @[600px]:items-center @[600px]:justify-between @[600px]:p-7">
        <div className="min-w-0 max-w-2xl">
          <p className="flex gap-2 items-center font-semibold text-[13px] text-[#c6e4ff]">
            <Icon size={17} aria-hidden />
            {eyebrow}
          </p>
          <h2 className="mt-3 text-[22px] font-semibold leading-tight tracking-tight @[600px]:text-2xl">
            {title}
          </h2>
          {children && (
            <div className="mt-2 text-sm leading-relaxed text-[#e4efff]">{children}</div>
          )}
        </div>
        <div className="shrink-0 max-w-full">
          {to.startsWith("mailto:") ? (
            <a href={to} className={style}>
              {content}
            </a>
          ) : (
            <Link to={to} onClick={onOpen} className={style}>
              {content}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

export function HomePanel({
  title,
  children,
  to,
  link,
  icon: Icon,
}: {
  title: string;
  children: ReactNode;
  to?: string;
  link?: string;
  icon: LucideIcon;
}) {
  return (
    <section className="min-w-0 rounded-2xl border bg-card shadow-surface">
      <header className="flex flex-wrap gap-x-3 items-center justify-between border-b px-4 py-2 @[540px]:px-5 min-h-[61px]">
        <h2 className="flex items-center gap-2 font-semibold text-base tracking-tight">
          <Icon size={18} className="text-primary" aria-hidden />
          {title}
        </h2>
        {to && (
          <Link
            to={to}
            className="inline-flex items-center gap-1 min-h-11 text-[13px] font-semibold text-primary hover:underline"
          >
            {link ?? "View all"}
            <ArrowRight size={14} aria-hidden />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

export function HomeRow({
  to,
  icon: Icon,
  title,
  detail,
  end,
}: {
  to: string;
  icon: LucideIcon;
  title: ReactNode;
  detail?: ReactNode;
  end?: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="flex min-h-14 items-center gap-3 px-4 py-3 @[540px]:px-5 hover:bg-accent last:rounded-b-2xl"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
        <Icon size={17} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        {detail && (
          <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{detail}</span>
        )}
      </span>
      {end}
      <ChevronRight size={15} aria-hidden className="shrink-0 text-muted-foreground" />
    </Link>
  );
}
