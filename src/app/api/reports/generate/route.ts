import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { assertStaff } from "@/lib/profile";
import { PHOTO_SLOTS, type PhotoSlot, type ReportData } from "@/lib/report/types";
import { REPORTS_BUCKET, fetchReportVersions, versionFolder } from "@/lib/report/store";

const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

const extOf = (name: string, fallback = "jpg") => {
  const m = name.match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toLowerCase() : fallback;
};
const safe = (s: string) => s.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-100) || "file";

/**
 * POST /api/reports/generate — save a new version of an order's generated report.
 *
 * Multipart form:
 *   orderId, reportData (JSON), source (file, optional), keepSource ("1"),
 *   photo_<slot> (file, optional) and keepPhoto_<slot> ("1") per slot.
 *
 * Inputs not re-uploaded are carried forward (copied) from the current version,
 * so each version folder is self-contained and old versions can be deleted
 * safely. Only allowed while the order is in progress.
 */
export async function POST(req: Request) {
  const guard = await assertStaff();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
  const isAdmin = guard.profile!.role === "admin";

  let form: FormData;
  try { form = await req.formData(); } catch { return NextResponse.json({ error: "Invalid form data" }, { status: 400 }); }

  const orderId = String(form.get("orderId") || "");
  if (!orderId) return NextResponse.json({ error: "orderId required" }, { status: 400 });

  let reportData: ReportData;
  try {
    reportData = JSON.parse(String(form.get("reportData") || ""));
    if (!reportData || !Array.isArray(reportData.structures)) throw new Error("bad shape");
    reportData = { ...reportData, photos: {} }; // paths stored separately
  } catch {
    return NextResponse.json({ error: "reportData missing or invalid." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();

  // Authorize the order.
  const { data: order, error: orderErr } = await admin
    .from("orders")
    .select("id, status, assigned_to")
    .eq("id", orderId)
    .maybeSingle();
  if (orderErr) { console.error("[reports/generate] load order", orderErr); return NextResponse.json({ error: "Couldn't load the order." }, { status: 500 }); }
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (order.status !== "in_progress") return NextResponse.json({ error: "Reports can only be generated while the order is in progress." }, { status: 409 });
  if (!isAdmin && order.assigned_to !== guard.user!.id) return NextResponse.json({ error: "This order is assigned to someone else." }, { status: 403 });

  const versions = await fetchReportVersions(orderId);
  const current = versions.find((v) => v.is_current) ?? null;
  const nextVersion = (versions[0]?.version ?? 0) + 1;
  const folder = versionFolder(orderId, nextVersion);

  async function uploadFile(file: File, dest: string) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const { error } = await admin.storage.from(REPORTS_BUCKET).upload(dest, buffer, {
      contentType: file.type || "application/octet-stream", upsert: true,
    });
    if (error) throw error;
  }

  const photoPaths: Partial<Record<PhotoSlot, string>> = {};
  let sourcePath: string | null = null;
  let sourceName: string | null = null;

  try {
    // Photos
    for (const { slot } of PHOTO_SLOTS) {
      const file = form.get(`photo_${slot}`);
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_PHOTO_BYTES) return NextResponse.json({ error: `${slot} photo is too large (max 15 MB).` }, { status: 400 });
        const dest = `${folder}/${slot}.${extOf(file.name)}`;
        await uploadFile(file, dest);
        photoPaths[slot] = dest;
      } else if (form.get(`keepPhoto_${slot}`) === "1" && current?.photo_paths?.[slot]) {
        const from = current.photo_paths[slot]!;
        const dest = `${folder}/${slot}.${extOf(from)}`;
        const { error } = await admin.storage.from(REPORTS_BUCKET).copy(from, dest);
        if (error) throw error;
        photoPaths[slot] = dest;
      }
    }

    // Source dab/xml (archival)
    const source = form.get("source");
    if (source instanceof File && source.size > 0) {
      if (source.size > MAX_SOURCE_BYTES) return NextResponse.json({ error: "Source file is too large (max 10 MB)." }, { status: 400 });
      sourceName = safe(source.name);
      sourcePath = `${folder}/source-${sourceName}`;
      await uploadFile(source, sourcePath);
    } else if (form.get("keepSource") === "1" && current?.source_path) {
      sourceName = current.source_name;
      sourcePath = `${folder}/source-${safe(sourceName || "export.xml")}`;
      const { error } = await admin.storage.from(REPORTS_BUCKET).copy(current.source_path, sourcePath);
      if (error) throw error;
    }
  } catch (e) {
    console.error("[reports/generate] file upload", e);
    return NextResponse.json({ error: "Couldn't store the report files." }, { status: 500 });
  }

  // Flip the previous current version off, then insert the new current one.
  try {
    await admin.from("report_versions").update({ is_current: false }).eq("order_id", orderId).eq("is_current", true);
    const { data, error } = await admin
      .from("report_versions")
      .insert({
        order_id: orderId,
        version: nextVersion,
        is_current: true,
        report_data: reportData,
        source_path: sourcePath,
        source_name: sourceName,
        photo_paths: photoPaths,
        created_by: guard.user!.id,
      })
      .select("id, version")
      .single();
    if (error) throw error;
    return NextResponse.json({ ok: true, id: data.id, version: data.version });
  } catch (e) {
    console.error("[reports/generate] insert version", e);
    return NextResponse.json({ error: "Files saved but couldn't record the version. Try again." }, { status: 500 });
  }
}
