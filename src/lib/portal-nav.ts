/**
 * Single source of truth for each portal's chrome: role accent, header chip,
 * where "home"/"profile" point, and the primary nav. The shared PortalHeader
 * reads this so the three portals stay structurally identical and only differ
 * by data — add a nav item here, not in three separate shells.
 */

export type PortalRole = "admin" | "employee" | "customer";

/** Role accent — maps to the `*-adm` / `*-emp` / copper design-system tokens. */
export type PortalAccent = "adm" | "emp" | "copper";

export interface PortalNavItem {
  href: string;
  label: string;
  /** Match only an exact pathname (e.g. "/admin" shouldn't match "/admin/orders"). */
  exact?: boolean;
  /** A cross-portal jump (styled subtly, never shown as "active"). */
  external?: boolean;
}

export interface PortalConfig {
  role: PortalRole;
  accent: PortalAccent;
  /** Short uppercase label shown in the header chip. */
  chipLabel: string;
  /** Logo / brand link target. */
  home: string;
  /** Where the profile-menu "Profile settings" item links. */
  profileHref: string;
  nav: PortalNavItem[];
}

export const PORTAL_CONFIG: Record<PortalRole, PortalConfig> = {
  admin: {
    role: "admin",
    accent: "adm",
    chipLabel: "Admin",
    home: "/admin",
    profileHref: "/admin/profile",
    nav: [
      { href: "/admin", label: "Overview", exact: true },
      { href: "/admin/orders", label: "Orders" },
      { href: "/admin/employees", label: "Employees" },
      { href: "/admin/customers", label: "Customers" },
      { href: "/admin/report-tester", label: "Report tester" },
      { href: "/portal/dashboard", label: "Portal", external: true },
    ],
  },
  employee: {
    role: "employee",
    accent: "emp",
    chipLabel: "Fulfillment",
    home: "/employee",
    profileHref: "/employee/profile",
    nav: [
      { href: "/employee", label: "Home", exact: true },
      { href: "/employee/queue", label: "Queue" },
      { href: "/employee/ongoing", label: "Ongoing" },
      { href: "/employee/completed", label: "Completed" },
    ],
  },
  customer: {
    role: "customer",
    accent: "copper",
    chipLabel: "Customer",
    home: "/portal/dashboard",
    profileHref: "/portal/settings",
    nav: [
      { href: "/portal/dashboard", label: "Dashboard" },
      { href: "/portal/orders/new", label: "New order" },
      { href: "/portal/orders", label: "Orders" },
      { href: "/portal/billing", label: "Billing" },
      { href: "/portal/support", label: "Support" },
    ],
  },
};

/** Cross-portal shortcut appended for admin-role users viewing a staff/customer portal. */
export const ADMIN_SHORTCUT: PortalNavItem = {
  href: "/admin/orders",
  label: "Admin",
  external: true,
};

/**
 * Longest-prefix active match. Guards against "/portal/orders" lighting up on
 * "/portal/orders/new": the more specific href wins, and `exact` items only
 * match their literal pathname. External items never count as active.
 */
export function activeHref(nav: PortalNavItem[], pathname: string): string | undefined {
  return nav
    .filter((item) => !item.external)
    .filter((item) =>
      item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/")
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
