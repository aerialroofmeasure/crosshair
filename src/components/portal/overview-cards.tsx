import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type OverviewAccent = "navy" | "copper" | "emp" | "adm";

const NUMBER_COLOR: Record<OverviewAccent, string> = {
  navy: "text-[color:var(--color-navy-900)]",
  copper: "text-[color:var(--color-copper-700)]",
  emp: "text-[color:var(--color-emp-600)]",
  adm: "text-[color:var(--color-adm-700)]",
};

const ICON_COLOR: Record<OverviewAccent, string> = {
  navy: "text-[color:var(--color-navy-900)]",
  copper: "text-[color:var(--color-copper-700)]",
  emp: "text-[color:var(--color-emp-600)]",
  adm: "text-[color:var(--color-adm-700)]",
};

/**
 * Top-accent bar color, decoupled from `accent` so a tile can keep a navy
 * number while flagging its meaning in the bar (e.g. "Delivered" → success).
 */
export type BarColor = "copper" | "emp" | "adm" | "success" | "navy";

const BAR: Record<BarColor, string> = {
  copper: "bg-gradient-to-r from-[color:var(--color-copper-400)] to-[color:var(--color-copper-600)]",
  emp: "bg-gradient-to-r from-[color:var(--color-emp-400)] to-[color:var(--color-emp-600)]",
  adm: "bg-gradient-to-r from-[color:var(--color-adm-400)] to-[color:var(--color-adm-600)]",
  success: "bg-gradient-to-r from-[color:var(--color-success-400)] to-[color:var(--color-success-600)]",
  navy: "bg-gradient-to-r from-[color:var(--color-navy-400)] to-[color:var(--color-navy-700)]",
};

const BAR_ICON: Record<BarColor, string> = {
  copper: "text-[color:var(--color-copper-700)]",
  emp: "text-[color:var(--color-emp-600)]",
  adm: "text-[color:var(--color-adm-700)]",
  success: "text-[color:var(--color-success-700)]",
  navy: "text-[color:var(--color-navy-700)]",
};

/** Neumorphic KPI tile with the catchy stat font and an optional role accent. */
export function StatTile({
  label,
  value,
  hint,
  icon,
  accent = "navy",
  bar,
  avatars,
  href,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ReactNode;
  accent?: OverviewAccent;
  /** Top-bar + icon tint. Defaults to the accent (none for navy). */
  bar?: BarColor;
  /** Optional cluster (e.g. AvatarStack) pinned to the bottom-right. */
  avatars?: React.ReactNode;
  /** When set, the whole tile becomes a link to this destination. */
  href?: string;
}) {
  // An explicit `bar` wins; otherwise accented tiles still get their own bar.
  const barColor: BarColor | undefined = bar ?? (accent === "navy" ? undefined : accent);

  const inner = (
    <>
      {barColor && (
        <span aria-hidden className={cn("absolute top-0 left-6 right-6 h-0.5 rounded-b-sm opacity-85", BAR[barColor])} />
      )}
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-[0.14em] uppercase text-[color:var(--color-stone)]">{label}</span>
        <span className={cn("h-8 w-8 rounded-lg neu-inset flex items-center justify-center", barColor ? BAR_ICON[barColor] : ICON_COLOR[accent])}>{icon}</span>
      </div>
      <div className={cn("mt-4 font-stat font-bold text-4xl tracking-tight", NUMBER_COLOR[accent])}>{value}</div>
      {hint && <div className="mt-1 text-xs text-[color:var(--color-stone)]">{hint}</div>}
      {avatars && <div className="absolute bottom-5 right-5">{avatars}</div>}
      {href && !avatars && (
        <ArrowUpRight
          aria-hidden
          className={cn(
            "absolute bottom-5 right-5 h-4 w-4 opacity-0 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
            barColor ? BAR_ICON[barColor] : ICON_COLOR[accent]
          )}
        />
      )}
    </>
  );

  const base = "relative neu-card p-5 md:p-6 overflow-hidden transition-transform hover:-translate-y-0.5";

  if (href) {
    return (
      <Link
        href={href}
        className={cn(
          base,
          "group block focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-adm-500)]/40"
        )}
      >
        {inner}
      </Link>
    );
  }

  return <div className={base}>{inner}</div>;
}

/** Overlapping avatar circles for "team / customers" tiles, with a +N overflow bubble. */
export function AvatarStack({
  initials,
  total,
  tone = "navy",
}: {
  initials: string[];
  total: number;
  tone?: "adm" | "navy";
}) {
  const shown = initials.slice(0, 3);
  const extra = total - shown.length;
  const gradient =
    tone === "adm"
      ? "from-[color:var(--color-adm-400)] to-[color:var(--color-adm-600)]"
      : "from-[color:var(--color-navy-400)] to-[color:var(--color-navy-700)]";

  return (
    <div className="flex items-center">
      {shown.map((init, i) => (
        <span
          key={i}
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-full border-[2.5px] border-[color:var(--color-warm-white)] bg-gradient-to-br text-[10px] font-bold text-white shadow-[0_3px_8px_-2px_rgba(11,30,58,0.3)]",
            gradient,
            i > 0 && "-ml-2.5"
          )}
        >
          {init}
        </span>
      ))}
      {extra > 0 && (
        <span
          className={cn(
            "-ml-2.5 flex h-8 min-w-8 items-center justify-center rounded-full border-[2.5px] border-[color:var(--color-warm-white)] bg-[color:var(--color-warm-cream)] px-2 text-[10px] font-bold",
            tone === "adm" ? "text-[color:var(--color-adm-700)]" : "text-[color:var(--color-navy-700)]"
          )}
        >
          +{extra}
        </span>
      )}
    </div>
  );
}

/** Neumorphic quick-action card that links somewhere. */
export function ActionCard({
  href,
  icon,
  title,
  body,
  cta,
  accent = "copper",
  external = false,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  body: string;
  cta: string;
  accent?: OverviewAccent;
  external?: boolean;
}) {
  const Arrow = external ? ArrowUpRight : ArrowRight;
  const glow =
    accent === "adm"
      ? "bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-adm-400)_16%,transparent),transparent_70%)]"
      : accent === "emp"
        ? "bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-emp-400)_16%,transparent),transparent_70%)]"
        : "bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-copper-400)_16%,transparent),transparent_70%)]";
  return (
    <Link href={href} className="group relative neu-card p-6 overflow-hidden transition-transform hover:-translate-y-0.5">
      <span aria-hidden className={cn("absolute -right-8 -top-8 h-24 w-24 rounded-full pointer-events-none", glow)} />
      <span className={cn("relative inline-flex h-11 w-11 rounded-xl neu-inset items-center justify-center", ICON_COLOR[accent])}>{icon}</span>
      <h3 className="mt-4 font-display text-xl text-[color:var(--color-navy-900)]">{title}</h3>
      <p className="mt-1.5 text-[14px] text-[color:var(--color-stone)] leading-relaxed">{body}</p>
      <span className={cn("mt-5 inline-flex items-center gap-1.5 text-sm font-medium", NUMBER_COLOR[accent])}>
        {cta}
        <Arrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
