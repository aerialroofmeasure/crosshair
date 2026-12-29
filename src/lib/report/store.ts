import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { PhotoSlot, ReportData } from "./types";

/**
 * Server-side helpers for generated, versioned reports (see migration 0004).
 * Files live in the private `reports` bucket under
 *   orders/<orderId>/report/v<version>/<file>
 * and are indexed by the report_versions table. Only call this from server
 * components / route handlers — it uses the service-role client.
 */

export const REPORTS_BUCKET = "reports";
export const REPORT_RETENTION_DAYS = 30;

export interface StoredReportVersion {
  id: string;
  order_id: string;
  version: number;
  is_current: boolean;
  report_data: ReportData;
  source_path: string | null;
  source_name: string | null;
  photo_paths: Partial<Record<PhotoSlot, string>>;
  created_by: string | null;
  created_at: string;
}

export function versionFolder(orderId: string, version: number): string {
  return `orders/${orderId}/report/v${version}`;
}

export async function fetchReportVersions(orderId: string): Promise<StoredReportVersion[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("report_versions")
    .select("*")
    .eq("order_id", orderId)
    .order("version", { ascending: false });
  if (error) {
    console.error("[report/store] fetchReportVersions", error);
    return [];
  }
  return (data ?? []) as StoredReportVersion[];
}

export async function fetchCurrentReportVersion(orderId: string): Promise<StoredReportVersion | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("report_versions")
    .select("*")
    .eq("order_id", orderId)
    .eq("is_current", true)
    .maybeSingle();
  if (error) {
    console.error("[report/store] fetchCurrentReportVersion", error);
    return null;
  }
  return (data as StoredReportVersion) ?? null;
}

/** Resolve stored photo paths to short-lived signed URLs for rendering. */
export async function signReportPhotos(
  photoPaths: Partial<Record<PhotoSlot, string>>,
  expiresInSeconds = 60 * 30
): Promise<Partial<Record<PhotoSlot, string>>> {
  const admin = createSupabaseAdminClient();
  const out: Partial<Record<PhotoSlot, string>> = {};
  await Promise.all(
    Object.entries(photoPaths).map(async ([slot, path]) => {
      if (!path) return;
      const { data } = await admin.storage.from(REPORTS_BUCKET).createSignedUrl(path, expiresInSeconds);
      if (data?.signedUrl) out[slot as PhotoSlot] = data.signedUrl;
    })
  );
  return out;
}

/** True while a delivered order's report is still customer-visible. */
export function withinRetention(completedAt: string | null): boolean {
  if (!completedAt) return false;
  const ms = Date.now() - new Date(completedAt).getTime();
  return ms <= REPORT_RETENTION_DAYS * 24 * 60 * 60 * 1000;
}
