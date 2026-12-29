import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/portal/page-header";
import { OrderReportBuilder, type BuilderVersion } from "@/components/employee/order-report-builder";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatRef, STATUS_LABELS, type OrderStatus } from "@/lib/orders";
import { sampleReportData } from "@/lib/report/sample";
import { fetchCurrentReportVersion, fetchReportVersions, signReportPhotos } from "@/lib/report/store";
import { reportTypeLabel } from "@/lib/report/compute";
import type { ReportData } from "@/lib/report/types";

export const metadata = { title: "Generate report · Fulfillment" };
export const dynamic = "force-dynamic";

export default async function OrderReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = createSupabaseAdminClient();

  const { data: order } = await admin
    .from("orders")
    .select("id, order_number, status, customer_name, customer_company, location_mode, street, city, state, zip, service_name")
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();

  const ref = formatRef(order.order_number);
  const addr = [order.street, order.city, order.state, order.zip].filter(Boolean).join(", ");

  const current = await fetchCurrentReportVersion(id);
  const versionRows = await fetchReportVersions(id);
  const versions: BuilderVersion[] = versionRows.map((v) => ({ id: v.id, version: v.version, is_current: v.is_current, created_at: v.created_at }));

  let initialData: ReportData;
  if (current) {
    initialData = { ...current.report_data, photos: await signReportPhotos(current.photo_paths) };
  } else {
    const base = sampleReportData();
    initialData = {
      ...base,
      photos: {},
      meta: {
        ...base.meta,
        client: order.customer_name || "",
        company: order.customer_company || "",
        propertyAddress: addr || "",
        orderRef: ref,
        claimNo: "",
      },
    };
  }

  // The order is the source of truth for who/where. contactAddress, phone and
  // refId have no order column and no builder input, so the sample's placeholder
  // values must never reach a real customer's report — clear them outright. For
  // fields the operator can edit (client/company/property/claim), only replace a
  // value that still exactly equals the sample, so genuine edits are preserved
  // while sample leaks from older saved versions are scrubbed. orderRef always
  // tracks the order so the report header matches the order card.
  const sampleMeta = sampleReportData().meta;
  const scrub = (val: string | undefined, sampleVal: string | undefined, replacement: string) =>
    val === sampleVal ? replacement : val ?? "";
  initialData = {
    ...initialData,
    meta: {
      ...initialData.meta,
      client: scrub(initialData.meta.client, sampleMeta.client, order.customer_name || ""),
      company: scrub(initialData.meta.company, sampleMeta.company, order.customer_company || ""),
      propertyAddress: scrub(initialData.meta.propertyAddress, sampleMeta.propertyAddress, addr || ""),
      claimNo: scrub(initialData.meta.claimNo, sampleMeta.claimNo, ""),
      orderRef: ref,
      // Report type tracks the ordered service (the order is the source of truth),
      // so it stays correct even on older saved versions.
      reportType: reportTypeLabel(order.service_name),
      contactAddress: "",
      phone: "",
      refId: "",
    },
  };

  const canEdit = order.status === "in_progress";

  return (
    <div>
      <Link href="/employee/ongoing" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[color:var(--color-stone)] hover:text-[color:var(--color-navy-900)]">
        <ArrowLeft className="h-4 w-4" /> Back to ongoing
      </Link>
      <PageHeader
        eyebrow={`${ref} · ${STATUS_LABELS[order.status as OrderStatus] ?? order.status}`}
        title="Generate measurement report"
        description={`${order.customer_name}${addr ? " · " + addr : ""} — upload the AppliCad export and property photos, preview, then deliver.`}
      />
      <div className="mt-8">
        <OrderReportBuilder
          orderId={id}
          initialData={initialData}
          hasSourceOnFile={!!current?.source_path}
          versions={versions}
          canEdit={canEdit}
        />
      </div>
    </div>
  );
}
