import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { assertStaff } from "@/lib/profile";
import { REPORTS_BUCKET, type StoredReportVersion } from "@/lib/report/store";

/**
 * DELETE /api/reports/version/[id] — delete an older (non-current) report
 * version and its files. The current version can't be deleted (it's the live
 * report); generate a new one to replace it instead.
 */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await assertStaff();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

  const { id } = await params;
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin.from("report_versions").select("*").eq("id", id).maybeSingle();
  if (error) { console.error("[reports/version] load", error); return NextResponse.json({ error: "Couldn't load the version." }, { status: 500 }); }
  if (!data) return NextResponse.json({ error: "Version not found." }, { status: 404 });
  const version = data as StoredReportVersion;
  if (version.is_current) return NextResponse.json({ error: "Can't delete the current version. Generate a new one to replace it." }, { status: 409 });

  const paths = [version.source_path, ...Object.values(version.photo_paths ?? {})].filter((p): p is string => !!p);
  try {
    if (paths.length) await admin.storage.from(REPORTS_BUCKET).remove(paths);
    const { error: delErr } = await admin.from("report_versions").delete().eq("id", id);
    if (delErr) throw delErr;
  } catch (e) {
    console.error("[reports/version] delete", e);
    return NextResponse.json({ error: "Couldn't delete the version." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
