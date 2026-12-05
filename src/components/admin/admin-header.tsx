"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ProfileMenu } from "@/components/portal/profile-menu";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/employees", label: "Employees" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/profile", label: "Profile" },
  { href: "/portal/dashboard", label: "Portal", external: true },
];

export function AdminHeader({ email, name }: { email: string; name?: string }) {
  const pathname = usePathname() ?? "";
  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");

  return (
    <header className="sticky top-0 z-30 bg-[color:var(--color-navy-900)] text-white border-b border-white/[0.08] relative">
      <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[color:var(--color-adm-400)]/70 to-transparent" />
      <div aria-hidden className="absolute left-1/2 -translate-x-1/2 top-0 h-14 w-80 bg-[color:var(--color-adm-500)]/20 blur-3xl pointer-events-none" />

      <div className="container-page flex items-center justify-between gap-6 h-20 relative">
        <div className="flex items-center gap-4 min-w-0">
          {/* Boxed brand lockup — reticle + wordmark + tagline, framed so it
              reads clearly against the navy bar instead of blending in. */}
          <Link
            href="/admin"
            aria-label="Admin home"
            className="inline-flex items-center rounded-2xl border border-white/[0.12] bg-white/[0.05] px-3.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_28px_-16px_rgba(0,0,0,0.65)] transition-colors hover:bg-white/[0.08]"
          >
            <Logo tone="white" variant="lockup" className="h-9 w-auto" />
          </Link>

          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full chip-adm-dark px-2.5 py-1 text-[10px] font-semibold tracking-[0.18em] uppercase">
            <ShieldCheck className="h-3 w-3" />
            Admin
          </span>

          <nav className="hidden lg:flex items-center gap-1 ml-1">
            {NAV.map((item) => {
              const active = isActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative px-3.5 py-2 rounded-lg text-sm transition-colors",
                    active
                      ? "text-white font-medium bg-white/[0.06]"
                      : item.external
                        ? "text-white/45 hover:text-white/80"
                        : "text-white/65 hover:text-white hover:bg-white/[0.04]"
                  )}
                >
                  {active && (
                    <span aria-hidden className="absolute left-3.5 right-3.5 bottom-1 h-0.5 rounded-full rail-adm" />
                  )}
                  {item.label}
                  {item.external && " ↗"}
                </Link>
              );
            })}
          </nav>
        </div>

        <ProfileMenu
          email={email}
          name={name}
          role="admin"
          accent="copper"
          trigger="pill"
          openDir="down"
          profileHref="/admin/profile"
        />
      </div>
    </header>
  );
}
