import { ClipboardList, Loader, CheckCircle2, Users, UserCog, Inbox } from "lucide-react";
import { PageHeader } from "@/components/portal/page-header";
import { StatTile, ActionCard, AvatarStack } from "@/components/portal/overview-cards";
import { getProfile } from "@/lib/profile";
import { fetchStaffOrders, fetchProfilesByRole } from "@/lib/staff";

/** Two-letter initials from a name, falling back to the email local-part. */
function initialsOf(p: { full_name?: string | null; email?: string | null }): string {
  return (
    (p.full_name || p.email || "")
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "·"
  );
}

export const metadata = { title: "Admin · Overview" };
export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [profile, orders, employees, customers] = await Promise.all([
    getProfile(),
    fetchStaffOrders({ limit: 1000 }),
    fetchProfilesByRole("employee"),
    fetchProfilesByRole("customer"),
  ]);

  const first = (profile?.full_name ?? "").split(/\s+/)[0] || "";
  const stats = orders.reduce(
    (acc, o) => {
      acc.total++;
      if (o.status === "paid" && !o.assigned_to) acc.toAssign++;
      if (o.status === "in_progress") acc.ongoing++;
      if (o.status === "delivered") acc.delivered++;
      return acc;
    },
    { total: 0, toAssign: 0, ongoing: 0, delivered: 0 }
  );
  const activeEmployees = employees.filter((e) => e.is_active).length;
  const disabledEmployees = employees.length - activeEmployees;
  const teamInitials = employees.filter((e) => e.is_active).map(initialsOf);
  const customerInitials = customers.map(initialsOf);

  return (
    <div>
      <PageHeader
        eyebrow="Admin · Overview"
        title={first ? `Welcome back, ${first}.` : "Operations overview"}
        description="Assign work, manage your team, and keep an eye on the whole order pipeline."
        action={
          <div className="neu-inset rounded-2xl px-4 py-2.5 flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-gradient-to-br from-[color:var(--color-adm-400)] to-[color:var(--color-adm-600)] shadow-[0_0_10px_-1px_var(--color-adm-400)]" />
            <div>
              <div className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[color:var(--color-stone)]">Today</div>
              <div className="font-numeric text-sm font-semibold text-[color:var(--color-navy-900)]">
                {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </div>
            </div>
          </div>
        }
      />

      {/* KPIs */}
      <div className="mt-10 grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatTile label="To assign" value={String(stats.toAssign)} hint="Paid · unclaimed" icon={<Inbox className="h-4 w-4" />} accent="adm" href="/admin/orders?filter=to_assign" />
        <StatTile label="Ongoing" value={String(stats.ongoing)} hint="Being worked now" icon={<Loader className="h-4 w-4" />} accent="adm" href="/admin/orders?filter=ongoing" />
        <StatTile label="Delivered" value={String(stats.delivered)} hint="Lifetime reports" icon={<CheckCircle2 className="h-4 w-4" />} bar="success" href="/admin/orders?filter=completed" />
        <StatTile label="Total orders" value={String(stats.total)} hint="All time" icon={<ClipboardList className="h-4 w-4" />} bar="navy" href="/admin/orders" />
      </div>

      <div className="mt-4 grid gap-4 grid-cols-1 sm:grid-cols-2">
        <StatTile
          label="Active team"
          value={String(activeEmployees)}
          hint={`${employees.length} total${disabledEmployees > 0 ? ` · ${disabledEmployees} disabled` : ""}`}
          icon={<UserCog className="h-4 w-4" />}
          accent="adm"
          href="/admin/employees"
          avatars={teamInitials.length > 0 ? <AvatarStack initials={teamInitials} total={activeEmployees} tone="adm" /> : undefined}
        />
        <StatTile
          label="Customers"
          value={String(customers.length)}
          hint="Registered"
          icon={<Users className="h-4 w-4" />}
          bar="copper"
          href="/admin/customers"
          avatars={customerInitials.length > 0 ? <AvatarStack initials={customerInitials} total={customers.length} tone="navy" /> : undefined}
        />
      </div>

      {/* Quick actions */}
      <div className="mt-12">
        <h2 className="text-xs font-semibold tracking-[0.18em] uppercase text-[color:var(--color-adm-700)]">Manage</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <ActionCard
            href="/admin/orders"
            icon={<ClipboardList className="h-5 w-5" />}
            title="Orders"
            body="Mark orders paid, assign them to employees, and track delivery."
            cta="Open orders"
            accent="adm"
          />
          <ActionCard
            href="/admin/employees"
            icon={<UserCog className="h-5 w-5" />}
            title="Employees"
            body="Create accounts, reset passwords, enable or disable your team."
            cta="Manage team"
            accent="adm"
          />
          <ActionCard
            href="/admin/customers"
            icon={<Users className="h-5 w-5" />}
            title="Customers"
            body="See everyone who's signed up and their order activity."
            cta="View customers"
            accent="adm"
          />
        </div>
      </div>
    </div>
  );
}
