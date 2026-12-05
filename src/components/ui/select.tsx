"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

type Variant = "adm" | "neu" | "field" | "pill";
type Accent = "adm" | "copper" | "navy";

const TRIGGER: Record<Variant, string> = {
  adm: "btn-adm hover:btn-adm-hover h-10 min-w-[168px] pl-4 pr-3 font-semibold text-white focus-visible:ring-[color:var(--color-adm-500)]/40",
  neu: "neu-btn hover:neu-btn-hover active:neu-btn-active h-10 min-w-[168px] pl-4 pr-3 text-[color:var(--color-navy-900)] focus-visible:ring-[color:var(--color-copper-500)]/30",
  field:
    "h-12 w-full border border-[color:var(--color-border-soft)] bg-white px-4 text-[color:var(--color-navy-900)] hover:border-[color:var(--color-copper-400)] focus-visible:border-[color:var(--color-copper-500)] focus-visible:ring-[color:var(--color-copper-500)]/20",
  // Status-colored pill that doubles as the dropdown trigger. Colors (bg/text/
  // border) are supplied by the caller via `className`; this just sets shape.
  pill: "rounded-full border pl-3 pr-2.5 py-1 text-xs font-semibold gap-1.5 whitespace-nowrap transition-shadow hover:shadow-[0_2px_8px_-2px_rgba(11,30,58,0.25)] focus-visible:ring-[color:var(--color-copper-500)]/30",
};

const CHEVRON: Record<Variant, string> = {
  adm: "text-white/80",
  neu: "text-[color:var(--color-stone)]",
  field: "text-[color:var(--color-stone)]",
  pill: "text-current opacity-60",
};

const ACTIVE: Record<Accent, string> = {
  adm: "bg-[color:var(--color-adm-500)]/10 text-[color:var(--color-adm-700)]",
  copper: "bg-[color:var(--color-copper-500)]/12 text-[color:var(--color-copper-700)]",
  navy: "bg-[color:var(--color-navy-900)]/[0.06] text-[color:var(--color-navy-900)]",
};

const CHECK: Record<Accent, string> = {
  adm: "text-[color:var(--color-adm-600)]",
  copper: "text-[color:var(--color-copper-600)]",
  navy: "text-[color:var(--color-navy-700)]",
};

/** Next non-disabled index from `from`, stepping by `dir`, clamped (no wrap). */
function step(options: SelectOption[], from: number, dir: 1 | -1): number {
  let i = from + dir;
  while (i >= 0 && i < options.length) {
    if (!options[i].disabled) return i;
    i += dir;
  }
  return from >= 0 && from < options.length && !options[from]?.disabled ? from : clampEnabled(options, dir);
}

function clampEnabled(options: SelectOption[], dir: 1 | -1): number {
  const order = dir === 1 ? options.map((_, i) => i) : options.map((_, i) => options.length - 1 - i);
  for (const i of order) if (!options[i].disabled) return i;
  return 0;
}

/**
 * Custom select / dropdown matching the neumorphic UI. Renders its menu in a
 * portal so it is never clipped by an ancestor's `overflow-hidden` (e.g. the
 * order cards). Full keyboard support + typeahead.
 */
export function Select({
  value,
  onChange,
  options,
  placeholder = "Select…",
  ariaLabel,
  disabled,
  variant = "neu",
  accent,
  className,
  invalid,
  leadingDot,
  triggerLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  variant?: Variant;
  accent?: Accent;
  className?: string;
  invalid?: boolean;
  /** Show a small status dot (uses `currentColor`) before the label. */
  leadingDot?: boolean;
  /** Override the trigger's displayed text (menu still uses option labels). */
  triggerLabel?: React.ReactNode;
}) {
  const acc: Accent = accent ?? (variant === "adm" ? "adm" : "copper");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxH: number; up: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const typed = useRef<{ buf: string; t: ReturnType<typeof setTimeout> | null }>({ buf: "", t: null });
  const listId = useId();

  const selected = options.find((o) => o.value === value) ?? null;
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 6;
    const below = window.innerHeight - r.bottom - gap - 8;
    const above = r.top - gap - 8;
    const up = below < 200 && above > below;
    setPos({
      left: r.left,
      top: up ? r.top - gap : r.bottom + gap,
      width: r.width,
      maxH: Math.max(160, Math.min(288, up ? above : below)),
      up,
    });
  }, []);

  function openMenu() {
    if (disabled) return;
    place();
    setActive(selectedIndex);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }
  function choose(i: number) {
    const o = options[i];
    if (!o || o.disabled) return;
    onChange(o.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  // Keep the active option scrolled into view.
  useEffect(() => {
    if (!open) return;
    const node = menuRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  // Dismiss on outside click, scroll, or resize.
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current?.contains(e.target as Node) || triggerRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const dismiss = () => setOpen(false);
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);

  function typeahead(ch: string) {
    const t = typed.current;
    if (t.t) clearTimeout(t.t);
    t.buf += ch.toLowerCase();
    t.t = setTimeout(() => (t.buf = ""), 600);
    const hit = options.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(t.buf));
    if (hit >= 0) {
      if (open) setActive(hit);
      else onChange(options[hit].value);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (disabled) return;
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu();
      } else if (e.key.length === 1) {
        typeahead(e.key);
      }
      return;
    }
    switch (e.key) {
      case "Escape":
        e.preventDefault();
        close();
        break;
      case "ArrowDown":
        e.preventDefault();
        setActive((a) => step(options, a, 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((a) => step(options, a, -1));
        break;
      case "Home":
        e.preventDefault();
        setActive(clampEnabled(options, 1));
        break;
      case "End":
        e.preventDefault();
        setActive(clampEnabled(options, -1));
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        choose(active);
        break;
      case "Tab":
        setOpen(false);
        break;
      default:
        if (e.key.length === 1) typeahead(e.key);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
        className={cn(
          "inline-flex items-center justify-between gap-2 rounded-xl text-sm transition focus:outline-none focus-visible:ring-2",
          TRIGGER[variant],
          invalid && "ring-2 ring-red-300",
          disabled && "cursor-not-allowed opacity-60",
          className
        )}
      >
        <span
          className={cn(
            "inline-flex min-w-0 items-center gap-1.5 truncate",
            !selected && !triggerLabel && "text-[color:var(--color-stone)]"
          )}
        >
          {leadingDot && (
            <span aria-hidden className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-current opacity-80" />
          )}
          <span className="truncate">{triggerLabel ?? (selected ? selected.label : placeholder)}</span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "flex-shrink-0 transition-transform",
            variant === "pill" ? "h-3.5 w-3.5" : "h-4 w-4",
            CHEVRON[variant],
            open && "rotate-180"
          )}
        />
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            id={listId}
            tabIndex={-1}
            style={{
              position: "fixed",
              left: pos.left,
              top: pos.top,
              width: pos.width,
              // A compact pill trigger would clip the option labels; give the
              // menu room to show them in full.
              minWidth: variant === "pill" ? 184 : undefined,
              maxHeight: pos.maxH,
            }}
            className={cn(
              "z-[60] overflow-auto rounded-xl bg-[color:var(--color-warm-white)] p-1.5 shadow-[0_20px_44px_-16px_rgba(11,30,58,0.32)] ring-1 ring-[color:var(--color-navy-900)]/8 animate-fade-in",
              pos.up && "-translate-y-full"
            )}
          >
            {options.map((o, i) => {
              const isSel = o.value === value;
              const isActive = i === active;
              return (
                <button
                  key={o.value || `opt-${i}`}
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  data-idx={i}
                  disabled={o.disabled}
                  onMouseEnter={() => !o.disabled && setActive(i)}
                  onClick={() => choose(i)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                    isActive ? ACTIVE[acc] : "text-[color:var(--color-navy-900)]",
                    o.disabled && "cursor-not-allowed opacity-40",
                    !isActive && !o.disabled && "hover:bg-[color:var(--color-warm-cream)]"
                  )}
                >
                  <span className="truncate">{o.label}</span>
                  {isSel && <Check className={cn("h-4 w-4 flex-shrink-0", CHECK[acc])} />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
