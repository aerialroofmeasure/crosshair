"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, UserRound, ShieldCheck, Wrench, UserCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Accent = "copper" | "emp" | "adm";
type Role = "customer" | "employee" | "admin";

interface ProfileMenuProps {
  name?: string;
  email: string;
  role?: Role;
  /** Where "Profile settings" links to. */
  profileHref: string;
  /** Avatar + chip accent. */
  accent?: Accent;
  /** Trigger shape: a compact pill (top bars) or a full identity row (sidebars). */
  trigger?: "pill" | "row";
  /** Which way the panel opens relative to the trigger. */
  openDir?: "down" | "up";
  /**
   * Surface the trigger sits on. "dark" (default) suits a navy bar/sidebar;
   * "light" suits the warm-white floating header and shows name + role.
   */
  tone?: "light" | "dark";
}

const AVATAR_GRADIENT: Record<Accent, string> = {
  copper: "from-[color:var(--color-copper-400)] to-[color:var(--color-copper-700)]",
  emp: "from-[color:var(--color-emp-300)] to-[color:var(--color-emp-700)]",
  adm: "from-[color:var(--color-adm-400)] to-[color:var(--color-adm-600)]",
};

const ROLE_META: Record<Role, { label: string; Icon: typeof ShieldCheck }> = {
  admin: { label: "Admin", Icon: ShieldCheck },
  employee: { label: "Employee", Icon: Wrench },
  customer: { label: "Customer", Icon: UserRound },
};

const CHIP: Record<Accent, string> = {
  copper:
    "bg-[color:var(--color-copper-500)]/12 text-[color:var(--color-copper-700)] border-[color:var(--color-copper-500)]/25",
  emp: "bg-[color:var(--color-emp-500)]/12 text-[color:var(--color-emp-700)] border-[color:var(--color-emp-500)]/25",
  adm: "bg-[color:var(--color-adm-500)]/12 text-[color:var(--color-adm-700)] border-[color:var(--color-adm-500)]/25",
};

function initialsFrom(name: string | undefined, email: string): string {
  return (
    (name || email || "U")
      .split(/[\s@]/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}

export function ProfileMenu({
  name,
  email,
  role = "customer",
  profileHref,
  accent = "copper",
  trigger = "pill",
  openDir = "down",
  tone = "dark",
}: ProfileMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const initials = initialsFrom(name, email);
  const { label: roleLabel, Icon: RoleIcon } = ROLE_META[role];

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // ignore — fall through to navigate
    }
    router.push("/");
    router.refresh();
  }

  const avatar = (size: string) => (
    <span
      className={cn(
        "rounded-full bg-gradient-to-br flex items-center justify-center font-semibold text-white tracking-tight flex-shrink-0 shadow-[0_4px_12px_-4px_rgba(11,30,58,0.4)]",
        AVATAR_GRADIENT[accent],
        size
      )}
    >
      {initials}
    </span>
  );

  return (
    <div ref={wrapRef} className="relative">
      {trigger === "pill" && tone === "light" ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          className="flex items-center gap-2.5 rounded-full border border-[color:var(--color-border-soft)] bg-white/60 pl-1 pr-3 py-1 hover:bg-white hover:shadow-[0_4px_12px_-5px_rgba(11,30,58,0.25)] transition"
        >
          {avatar("h-9 w-9 text-[11px]")}
          <span className="hidden sm:block text-left leading-tight">
            <span className="block text-[13px] font-semibold text-[color:var(--color-navy-900)] truncate max-w-[9rem]">{name || "Account"}</span>
            <span className="block text-[11px] text-[color:var(--color-stone)]">{roleLabel}</span>
          </span>
          <ChevronDown className={cn("h-3.5 w-3.5 text-[color:var(--color-stone)] transition-transform", open && "rotate-180")} />
        </button>
      ) : trigger === "pill" ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          className="flex items-center gap-2 rounded-full bg-white/[0.06] border border-white/[0.12] pl-1 pr-2.5 py-1 hover:bg-white/[0.1] transition"
        >
          {avatar("h-8 w-8 text-[11px]")}
          <ChevronDown className={cn("h-3.5 w-3.5 text-white/55 transition-transform", open && "rotate-180")} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-white/[0.05] transition text-left"
        >
          {avatar("h-9 w-9 text-[12px]")}
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] text-white font-medium truncate">{name || "Account"}</span>
            <span className="block text-[11px] text-white/45 truncate">{email}</span>
          </span>
          <ChevronDown className={cn("h-4 w-4 text-white/45 transition-transform", open && "rotate-180")} />
        </button>
      )}

      {open && (
        <div
          role="menu"
          className={cn(
            "absolute right-0 z-50 w-72 rounded-2xl border border-[color:var(--color-border-soft)] bg-[color:var(--color-warm-white)] p-2 animate-fade-up",
            "shadow-[0_24px_55px_-18px_rgba(11,30,58,0.5),0_6px_16px_-8px_rgba(11,30,58,0.25)]",
            openDir === "down" ? "top-full mt-2" : "bottom-full mb-2"
          )}
        >
          <div className="flex items-center gap-3 px-2.5 py-2.5">
            {avatar("h-11 w-11 text-sm")}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[color:var(--color-navy-900)] truncate">{name || "Account"}</div>
              <div className="text-xs text-[color:var(--color-stone)] truncate">{email}</div>
            </div>
          </div>

          <div className="px-2.5 pb-2.5">
            <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-[0.1em] uppercase", CHIP[accent])}>
              <RoleIcon className="h-3 w-3" />
              {roleLabel}
            </span>
          </div>

          <div className="h-px bg-[color:var(--color-border-soft)] mx-1.5" />

          <Link
            href={profileHref}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="mt-1 flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-[color:var(--color-charcoal)] hover:bg-[color:var(--color-warm-cream)] transition"
          >
            <UserCircle className="h-4 w-4 text-[color:var(--color-stone)]" />
            Profile settings
          </Link>

          <div className="h-px bg-[color:var(--color-border-soft)] mx-1.5 my-1" />

          <button
            type="button"
            role="menuitem"
            onClick={signOut}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-[color:var(--color-adm-600)] hover:bg-[color:var(--color-adm-500)]/[0.09] transition"
          >
            <LogOut className="h-4 w-4 text-[color:var(--color-adm-500)]" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
