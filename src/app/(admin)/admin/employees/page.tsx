import { EmployeeManager, type EmployeeRow } from "@/components/admin/employee-manager";
import { fetchProfilesByRole, fetchStaffOrders, displayName } from "@/lib/staff";

export const metadata = { title: "Admin · Employees" };
export const dynamic = "force-dynamic";

export default async function AdminEmployeesPage() {
  const [employees, ongoing, delivered] = await Promise.all([
    fetchProfilesByRole("employee"),
    fetchStaffOrders({ status: "in_progress", limit: 500 }),
    fetchStaffOrders({ status: "delivered", limit: 1000 }),
  ]);

  const ongoingBy = new Map<string, number>();
  for (const o of ongoing) if (o.assigned_to) ongoingBy.set(o.assigned_to, (ongoingBy.get(o.assigned_to) ?? 0) + 1);
  const completedBy = new Map<string, number>();
  for (const o of delivered) if (o.completed_by) completedBy.set(o.completed_by, (completedBy.get(o.completed_by) ?? 0) + 1);

  const rows: EmployeeRow[] = employees.map((e) => ({
    id: e.id,
    name: displayName(e, ""),
    email: e.email,
    is_active: e.is_active,
    created_at: e.created_at,
    ongoing: ongoingBy.get(e.id) ?? 0,
    completed: completedBy.get(e.id) ?? 0,
  }));

  return (
    <div>
      <EmployeeManager employees={rows} />
    </div>
  );
}
