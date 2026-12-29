import { redirect, notFound } from "next/navigation";
import { getProfile, isStaffRole } from "@/lib/profile";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { fetchCurrentReportVersion, signReportPhotos, withinRetention } from "@/lib/report/store";
import { ReportDocument } from "@/components/report/report-document";
import { ReportPrintButton } from "@/components/report/report-print-button";
import { PRINT_PAGE_CSS } from "@/lib/report/report-styles";
import { formatRef } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const metadata = { title: "Measurement Report" };

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="font-serif text-2xl text-navy-900">{title}</h1>
      <p className="mt-2 text-sm text-stone">{body}</p>
    </div>
  );
}

export default async function ReportViewPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;

  const profile = await getProfile();
  if (!profile) redirect(`/login?next=/reports/${orderId}`);

  const admin = createSupabaseAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("id, user_id, status, completed_at, order_number")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) notFound();

  const staff = isStaffRole(profile.role);
  if (!staff) {
    if (order.user_id !== profile.id) return <Notice title="Not available" body="This report isn't on your account." />;
    if (!withinRetention(order.completed_at)) {
      return <Notice title="Report no longer available online" body="Online access ends 30 days after delivery. Contact support if you need another copy." />;
    }
  }

  const current = await fetchCurrentReportVersion(orderId);
  if (!current) return <Notice title="No report yet" body="This order's report hasn't been generated." />;

  const photos = await signReportPhotos(current.photo_paths);
  const data = { ...current.report_data, photos };

  return (
    <div className="min-h-screen bg-navy-50">
      <style dangerouslySetInnerHTML={{ __html: `${PRINT_PAGE_CSS}\n@media print{.rv-bar{display:none!important}body{background:#fff}}` }} />
      <div className="rv-bar sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-border-soft bg-white/95 px-5 py-3 backdrop-blur">
        <div className="min-w-0">
          <div className="font-serif text-navy-900">Measurement Report</div>
          <div className="truncate text-xs text-stone">{formatRef(order.order_number)} · {data.meta.propertyAddress}</div>
        </div>
        <ReportPrintButton />
      </div>
      <div className="mx-auto max-w-[8.5in] px-4 py-6">
        <ReportDocument data={data} />
      </div>
    </div>
  );
}
