import { redirect } from "next/navigation";
import { PortalChrome } from "@/components/portal/portal-chrome";
import { getProfile, isStaffRole } from "@/lib/profile";

export const metadata = { title: "Fulfillment" };

export default async function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();

  // No Supabase configured → let dev through with a placeholder identity.
  if (!profile) {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL) redirect("/login?next=/employee");
    return (
      <PortalChrome role="employee" email="employee@aerialroofmeasure.com" name="Employee">
        {children}
      </PortalChrome>
    );
  }

  // Disabled accounts are bounced even if they still hold a session.
  if (!profile.is_active) redirect("/login?next=/employee");

  // Customers don't belong here.
  if (!isStaffRole(profile.role)) redirect("/portal/dashboard");

  return (
    <PortalChrome
      role="employee"
      email={profile.email}
      name={profile.full_name}
      adminShortcut={profile.role === "admin"}
    >
      {children}
    </PortalChrome>
  );
}
