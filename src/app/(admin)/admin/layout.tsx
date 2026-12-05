import { redirect } from "next/navigation";
import { PortalChrome } from "@/components/portal/portal-chrome";
import { getProfile } from "@/lib/profile";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();

  if (!profile) {
    // No session. In a configured environment, send them to login; otherwise
    // (no Supabase env in local dev) let them through to preview the UI.
    if (process.env.NEXT_PUBLIC_SUPABASE_URL) redirect("/login?next=/admin/orders");
  } else if (profile.role !== "admin") {
    // Logged in but not an admin → bounce to the right home.
    redirect(profile.role === "employee" ? "/employee" : "/portal/dashboard");
  }

  return (
    <PortalChrome role="admin" email={profile?.email ?? ""} name={profile?.full_name}>
      {children}
    </PortalChrome>
  );
}
