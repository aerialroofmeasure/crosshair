"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ProfileMenu } from "@/components/portal/profile-menu";
import {
  PORTAL_CONFIG,
  ADMIN_SHORTCUT,
  activeHref,
  type PortalAccent,
  type PortalNavItem,
  type PortalRole,
} from "@/lib/portal-nav";
import { cn } from "@/lib/utils";

/** Per-portal accent underline — mirrors the marketing header's copper underline. */
const UNDERLINE: Record<PortalAccent, string> = {
  adm: "bg-[color:var(--color-adm-500)]",
  emp: "bg-[color:var(--color-emp-500)]",
  copper: "bg-[color:var(--color-copper-500)]",
};

const CHIP: Record<PortalAccent, string> = {
  adm: "chip-adm-soft",
  emp: "chip-emp-soft",
  copper: "chip-copper-soft",
};

interface PortalHeaderProps {
  role: PortalRole;
  email: string;
  name?: string;
  /** Show the cross-portal "Admin" shortcut (admin-role users in a staff/customer portal). */
  adminShortcut?: boolean;
}

export function PortalHeader({ role, email, name, adminShortcut }: PortalHeaderProps) {
  const config = PORTAL_CONFIG[role];
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);

  const nav: PortalNavItem[] =
    adminShortcut && role !== "admin" ? [...config.nav, ADMIN_SHORTCUT] : config.nav;
  const active = activeHref(nav, pathname);

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5">
      <div className="relative mx-auto flex h-[76px] max-w-[80rem] items-center justify-between gap-5 rounded-2xl border border-white/60 bg-[color:var(--color-warm-white)]/72 px-4 shadow-[0_16px_44px_-16px_rgba(11,30,58,0.26)] backdrop-blur-xl md:h-20 md:px-5">
        {/* Copper sheen along the top edge */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-7 top-0 h-px bg-gradient-to-r from-transparent via-[color:var(--color-copper-400)]/55 to-transparent"
        />

        {/* Brand + role chip */}
        <div className="flex min-w-0 items-center gap-3.5">
          <Link
            href={config.home}
            aria-label="Portal home"
            className="flex flex-shrink-0 items-center gap-3.5 transition-opacity hover:opacity-90"
          >
            <Logo tone="navy" variant="mark" className="h-10 w-10 flex-shrink-0" />
            <span className="hidden min-w-0 flex-col leading-none sm:flex">
              <span className="font-display text-[1.18rem] font-semibold leading-none text-[color:var(--color-navy-900)]">
                Aerial Roof Measure
              </span>
              <span className="mt-[3px] text-[0.54rem] font-semibold uppercase leading-none tracking-[0.2em] text-[color:var(--color-copper-600)]">
                Professional · Precise · On Time
              </span>
            </span>
          </Link>
          <span
            className={cn(
              "hidden items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] sm:inline-flex",
              CHIP[config.accent]
            )}
          >
            {config.chipLabel}
          </span>
        </div>

        {/* Primary nav — accent underline, active + hover */}
        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
          {nav.map((item) => {
            const isActive = !item.external && item.href === active;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group relative rounded-lg px-3.5 py-2 text-[14.5px] transition-colors",
                  item.external
                    ? "text-[color:var(--color-charcoal)]/55 hover:text-[color:var(--color-navy-900)]"
                    : isActive
                      ? "font-semibold text-[color:var(--color-navy-900)]"
                      : "font-medium text-[color:var(--color-charcoal)]/85 hover:text-[color:var(--color-navy-900)]"
                )}
              >
                {item.label}
                {item.external && " ↗"}
                {!item.external && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-x-3.5 bottom-1 h-[2px] rounded-full origin-left transition-transform duration-300 ease-out",
                      UNDERLINE[config.accent],
                      isActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                    )}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right cluster */}
        <div className="flex items-center gap-3">
          <span aria-hidden className="hidden h-7 w-px bg-[color:var(--color-border-soft)] lg:block" />
          <ProfileMenu
            email={email}
            name={name}
            role={config.role}
            accent={config.accent}
            trigger="pill"
            tone="light"
            openDir="down"
            profileHref={config.profileHref}
          />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="-mr-1 rounded-lg p-2 text-[color:var(--color-navy-900)] transition hover:bg-black/5 lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="mx-auto mt-2 max-w-[80rem] animate-fade-in rounded-2xl border border-white/60 bg-[color:var(--color-warm-white)]/95 p-2 shadow-[0_18px_44px_-16px_rgba(11,30,58,0.3)] backdrop-blur-xl lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {nav.map((item) => {
              const isActive = !item.external && item.href === active;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center justify-between rounded-xl px-3.5 py-3 text-[15px] transition-colors",
                    isActive
                      ? "font-semibold text-[color:var(--color-navy-900)]"
                      : item.external
                        ? "text-[color:var(--color-charcoal)]/60 hover:bg-[color:var(--color-warm-cream)]"
                        : "font-medium text-[color:var(--color-charcoal)] hover:bg-[color:var(--color-warm-cream)]"
                  )}
                >
                  <span>
                    {item.label}
                    {item.external && " ↗"}
                  </span>
                  {isActive && <span className={cn("h-1.5 w-1.5 rounded-full", UNDERLINE[config.accent])} />}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
