"use client";

import { usePathname } from "next/navigation";
import { PortalHeader } from "@/components/portal/portal-header";
import type { PortalRole } from "@/lib/portal-nav";

interface PortalChromeProps {
  role: PortalRole;
  email: string;
  name?: string;
  /** Show the cross-portal "Admin" shortcut (admin-role users in a staff/customer portal). */
  adminShortcut?: boolean;
  children: React.ReactNode;
}

/**
 * Shared chrome for all three portals: the light floating header plus a
 * centered content column that re-plays the fade-up on each route change.
 * Server layouts own auth; this owns presentation, so the two concerns stay
 * cleanly separated.
 */
export function PortalChrome({ role, email, name, adminShortcut, children }: PortalChromeProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[color:var(--color-warm-white)]">
      <PortalHeader role={role} email={email} name={name} adminShortcut={adminShortcut} />
      <main className="mx-auto w-full max-w-[80rem] px-5 py-8 sm:px-6 md:py-12">
        <div key={pathname} className="animate-fade-up">
          {children}
        </div>
      </main>
    </div>
  );
}
