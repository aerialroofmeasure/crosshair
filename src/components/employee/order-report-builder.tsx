"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ReportDocument } from "@/components/report/report-document";
import { parseDab } from "@/lib/report/parse-dab";
import { PHOTO_SLOTS, type ParseResult, type PhotoSlot, type ReportData, type Structure } from "@/lib/report/types";

export interface BuilderVersion { id: string; version: number; is_current: boolean; created_at: string }

function readText(f: File): Promise<string> { return new Promise((r) => { const x = new FileReader(); x.onload = () => r(String(x.result || "")); x.onerror = () => r(""); x.readAsText(f); }); }
function readDataUrl(f: File): Promise<string> { return new Promise((r) => { const x = new FileReader(); x.onload = () => r(String(x.result || "")); x.onerror = () => r(""); x.readAsDataURL(f); }); }

// Photos come straight off a phone/drone and can be 3–8 MB each. Six of them blow
// past the serverless request-body limit, so the upload fails at the network layer
// ("Failed to fetch") before any JSON error can come back. Downscale + re-encode in
// the browser so every photo lands well under ~600 KB — plenty for a print report —
// which keeps the whole save payload comfortably under the limit.
const PHOTO_MAX_EDGE = 2200;
const PHOTO_TARGET_BYTES = 600 * 1024;
function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", quality));
}
async function compressImage(file: File): Promise<File> {
  if (typeof document === "undefined" || typeof createImageBitmap === "undefined") return file;
  if (!file.type.startsWith("image/")) return file;
  try {
    let bitmap: ImageBitmap;
    try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch { bitmap = await createImageBitmap(file); }
    const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) { bitmap.close?.(); return file; }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    let out: Blob | null = null;
    for (const q of [0.85, 0.78, 0.7, 0.62, 0.55]) {
      out = await canvasToJpeg(canvas, q);
      if (out && out.size <= PHOTO_TARGET_BYTES) break;
    }
    if (!out || out.size >= file.size) return file; // never upsize
    return new File([out], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

const SOURCE_TONE: Record<ParseResult["source"], string> = { parsed: "bg-success-500", partial: "bg-copper-500", sample: "bg-stone" };
const SOURCE_LABEL: Record<ParseResult["source"], string> = { parsed: "Parsed from file", partial: "Partially parsed", sample: "No file yet" };

export function OrderReportBuilder({
  orderId, initialData, hasSourceOnFile, versions, canEdit,
}: {
  orderId: string;
  initialData: ReportData;
  hasSourceOnFile: boolean;
  versions: BuilderVersion[];
  canEdit: boolean; // order is in_progress
}) {
  const router = useRouter();
  const [data, setData] = useState<ReportData>(initialData);
  const [newPhotos, setNewPhotos] = useState<Partial<Record<PhotoSlot, File>>>({});
  const [newPhotoPreview, setNewPhotoPreview] = useState<Partial<Record<PhotoSlot, string>>>({});
  const [newSource, setNewSource] = useState<File | null>(null);
  const [source, setSource] = useState<ParseResult["source"]>(hasSourceOnFile ? "parsed" : "sample");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const hasVersion = versions.length > 0;

  const previewData = useMemo(() => {
    const photos: Partial<Record<PhotoSlot, string>> = {};
    for (const { slot } of PHOTO_SLOTS) photos[slot] = newPhotoPreview[slot] ?? data.photos[slot];
    return { ...data, photos };
  }, [data, newPhotoPreview]);

  function patchMeta(key: keyof ReportData["meta"], value: string) { setData((d) => ({ ...d, meta: { ...d.meta, [key]: value } })); }
  function patchStructureName(i: number, name: string) { setData((d) => ({ ...d, structures: d.structures.map((s, j) => (j === i ? { ...s, name } : s)) })); }

  // Fold an extra detected structure (index i >= 1) into Main (index 0): every
  // measurement adds into Main's totals, the column is dropped, and the geometry's
  // structureIndex is remapped so the plan stays consistent.
  function mergeIntoMain(i: number) {
    setData((d) => {
      if (i <= 0 || i >= d.structures.length) return d;
      const victim = d.structures[i];
      const main = { ...d.structures[0] } as Structure;
      const mainRec = main as unknown as Record<string, number | string>;
      const victimRec = victim as unknown as Record<string, number | string>;
      for (const k of Object.keys(victim)) {
        if (k === "name") continue;
        mainRec[k] = (mainRec[k] as number) + (victimRec[k] as number);
      }
      const structures = d.structures.map((s, j) => (j === 0 ? main : s)).filter((_, j) => j !== i);
      let geometry = d.geometry;
      if (geometry) {
        const remap = (idx: number) => (idx === i ? 0 : idx > i ? idx - 1 : idx);
        geometry = {
          ...geometry,
          lines: geometry.lines.map((l) => ({ ...l, structureIndex: remap(l.structureIndex) })),
          faces: geometry.faces.map((f) => ({ ...f, structureIndex: remap(f.structureIndex) })),
        };
      }
      return { ...d, structures, geometry };
    });
  }

  // Exclude an extra detected structure (index i >= 1) entirely: its numbers
  // leave the totals AND its faces/lines are dropped from the plan geometry.
  // Use this for phantom/artifact clusters (e.g. a floating spine the export
  // mis-modelled) that shouldn't count toward the roof at all. Remaining
  // structureIndex values are shifted down to stay in step with the array.
  function excludeStructure(i: number) {
    setData((d) => {
      if (i <= 0 || i >= d.structures.length) return d;
      const structures = d.structures.filter((_, j) => j !== i);
      let geometry = d.geometry;
      let meta = d.meta;
      let pitches = d.pitches;
      if (geometry) {
        const shift = (idx: number) => (idx > i ? idx - 1 : idx);
        const faces = geometry.faces.filter((f) => f.structureIndex !== i).map((f) => ({ ...f, structureIndex: shift(f.structureIndex) }));
        const lines = geometry.lines.filter((l) => l.structureIndex !== i).map((l) => ({ ...l, structureIndex: shift(l.structureIndex) }));
        geometry = { ...geometry, faces, lines };
        // The removed faces no longer count: recompute facet count + pitch-by-area.
        const pm = new Map<string, number>();
        for (const f of faces) pm.set(f.pitch, (pm.get(f.pitch) ?? 0) + f.area);
        pitches = [...pm.entries()].map(([pitch, areaSqFt]) => ({ pitch, areaSqFt })).sort((a, b) => b.areaSqFt - a.areaSqFt);
        meta = { ...d.meta, facets: faces.length, predominantPitch: pitches[0]?.pitch ?? d.meta.predominantPitch };
      }
      return { ...d, structures, geometry, meta, pitches };
    });
  }

  async function onDab(file: File | undefined) {
    if (!file) return;
    setNewSource(file);
    const result = parseDab(await readText(file));
    setSource(result.source);
    setWarnings(result.warnings);
    setData((prev) => ({
      ...result.data,
      photos: prev.photos, // keep on-file photos
      meta: {
        ...result.data.meta,
        client: prev.meta.client || result.data.meta.client,
        company: prev.meta.company || result.data.meta.company,
        phone: prev.meta.phone || result.data.meta.phone,
        contactAddress: prev.meta.contactAddress || result.data.meta.contactAddress,
        orderRef: prev.meta.orderRef,
        claimNo: prev.meta.claimNo || result.data.meta.claimNo,
        propertyAddress: prev.meta.propertyAddress || result.data.meta.propertyAddress,
      },
    }));
  }

  async function onPhoto(slot: PhotoSlot, file: File | undefined) {
    if (!file) return;
    const compressed = await compressImage(file);
    const url = await readDataUrl(compressed);
    setNewPhotos((p) => ({ ...p, [slot]: compressed }));
    setNewPhotoPreview((p) => ({ ...p, [slot]: url }));
  }

  function save() {
    setMsg(null);
    startTransition(async () => {
      try {
        const fd = new FormData();
        fd.append("orderId", orderId);
        fd.append("reportData", JSON.stringify({ ...data, photos: {} }));
        if (newSource) fd.append("source", newSource);
        else if (hasSourceOnFile) fd.append("keepSource", "1");
        let uploadBytes = newSource?.size ?? 0;
        for (const { slot } of PHOTO_SLOTS) {
          if (newPhotos[slot]) { fd.append(`photo_${slot}`, newPhotos[slot]!); uploadBytes += newPhotos[slot]!.size; }
          else if (data.photos[slot]) fd.append(`keepPhoto_${slot}`, "1");
        }
        // The upload goes through a serverless function with a ~4.5 MB request-body
        // ceiling; past that it fails at the network layer. Photos are compressed on
        // selection so this is a safety net, with a message the operator can act on.
        if (uploadBytes > 4 * 1024 * 1024) {
          throw new Error("These files are too large to upload together (over ~4 MB). Re-add the photos — they'll be compressed — or use fewer at a time.");
        }
        let res: Response;
        try {
          res = await fetch("/api/reports/generate", { method: "POST", body: fd });
        } catch {
          throw new Error("Upload failed — this usually means the files are too large. Re-add the photos (they'll be compressed) and try again.");
        }
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || "Couldn't save the report.");
        setNewPhotos({}); setNewPhotoPreview({}); setNewSource(null);
        setMsg({ tone: "ok", text: `Saved version ${body.version}.` });
        router.refresh();
      } catch (e) {
        setMsg({ tone: "err", text: e instanceof Error ? e.message : "Couldn't save." });
      }
    });
  }

  function deliver() {
    if (!confirm("Mark this order delivered and email the customer?")) return;
    setMsg(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/reports/deliver", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId }) });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || "Couldn't deliver.");
        setMsg({ tone: "ok", text: "Delivered — the customer has been emailed." });
        router.refresh();
      } catch (e) {
        setMsg({ tone: "err", text: e instanceof Error ? e.message : "Couldn't deliver." });
      }
    });
  }

  function deleteVersion(id: string) {
    if (!confirm("Delete this version? Its files will be removed.")) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/reports/version/${id}`, { method: "DELETE" });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || "Couldn't delete.");
        router.refresh();
      } catch (e) {
        setMsg({ tone: "err", text: e instanceof Error ? e.message : "Couldn't delete." });
      }
    });
  }

  const input = "w-full rounded-lg border border-border-soft bg-white px-3 py-2 text-sm text-charcoal outline-none focus:border-copper-400";
  const label = "block text-xs font-semibold uppercase tracking-wide text-stone mb-1";

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
      {/* controls */}
      <div className="flex flex-col gap-5">
        {!canEdit && (
          <div className="rounded-xl bg-navy-50 p-4 text-sm text-charcoal">
            This order is <b>delivered</b>. Generating new versions is closed. You can still view the report and remove old versions below.
          </div>
        )}
        {msg && (
          <div className={`rounded-xl px-4 py-3 text-sm ${msg.tone === "ok" ? "bg-success-500/12 text-success-700" : "bg-red-50 text-red-700"}`}>{msg.text}</div>
        )}

        <div className="rounded-2xl border border-border-soft bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg text-navy-900">Source export</h2>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-white ${SOURCE_TONE[source]}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-white/90" />{SOURCE_LABEL[source]}
            </span>
          </div>
          <div className="mt-4">
            <span className={label}>AppliCad .xml export</span>
            <input type="file" accept=".xml,.dab,.txt,text/xml,application/xml" disabled={!canEdit}
              onChange={(e) => onDab(e.target.files?.[0])}
              className="block w-full text-sm text-charcoal file:mr-3 file:rounded-lg file:border-0 file:bg-navy-900 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-navy-700 disabled:opacity-50" />
            {newSource ? <p className="mt-1 text-xs text-stone">{newSource.name}</p> : hasSourceOnFile ? <p className="mt-1 text-xs text-stone">An export is already on file.</p> : null}
          </div>
          {warnings.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-lg bg-copper-50 p-3 text-xs text-copper-800">{warnings.map((w, i) => <li key={i}>• {w}</li>)}</ul>
          )}
        </div>

        <div className="rounded-2xl border border-border-soft bg-white p-5">
          <h2 className="font-serif text-lg text-navy-900">Property photos</h2>
          <p className="mt-1 text-xs text-stone">Aerial is the cover; N/S/E/W are the oblique page; street is page 7.</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {PHOTO_SLOTS.map(({ slot, label: lbl, hint }) => (
              <label key={slot} className={`rounded-xl border border-dashed border-border-soft p-2 text-center ${canEdit ? "cursor-pointer hover:border-copper-400" : "opacity-60"}`}>
                <div className="aspect-[4/3] overflow-hidden rounded-lg bg-navy-50">
                  {previewData.photos[slot]
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={previewData.photos[slot]} alt={lbl} className="h-full w-full object-contain" />
                    : <span className="flex h-full items-center justify-center text-[11px] text-stone">Upload</span>}
                </div>
                <div className="mt-1 text-[11px] font-semibold text-charcoal">{lbl}</div>
                <div className="text-[10px] text-stone">{hint}</div>
                <input type="file" accept="image/*" className="hidden" disabled={!canEdit} onChange={(e) => onPhoto(slot, e.target.files?.[0])} />
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-border-soft bg-white p-5">
          <h2 className="font-serif text-lg text-navy-900">Report details</h2>
          <div className="mt-3 grid gap-3">
            <div><span className={label}>Client</span><input className={input} value={data.meta.client} onChange={(e) => patchMeta("client", e.target.value)} /></div>
            <div><span className={label}>Company</span><input className={input} value={data.meta.company ?? ""} onChange={(e) => patchMeta("company", e.target.value)} /></div>
            <div><span className={label}>Property address</span><input className={input} value={data.meta.propertyAddress} onChange={(e) => patchMeta("propertyAddress", e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><span className={label}>Claim no.</span><input className={input} value={data.meta.claimNo ?? ""} onChange={(e) => patchMeta("claimNo", e.target.value)} /></div>
              <div><span className={label}>Date</span><input className={input} value={data.meta.date} onChange={(e) => patchMeta("date", e.target.value)} /></div>
            </div>
          </div>
        </div>

        {data.structures.length > 1 && (
          <div className="rounded-2xl border border-border-soft bg-white p-5">
            <h2 className="font-serif text-lg text-navy-900">Detected structures</h2>
            <p className="mt-1 text-xs text-stone">Clustered from the export by shared edges — these become the Summary columns. Rename them, <b className="font-semibold text-navy-700">Merge</b> an extra building into Main (folds its measurements in), or <b className="font-semibold text-red-600">Exclude</b> a phantom/artifact cluster (drops it from the totals and the plan).</p>
            <div className="mt-3 grid gap-2">
              {data.structures.map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input className={`${input} flex-1`} value={s.name} onChange={(e) => patchStructureName(i, e.target.value)} />
                  <span className="whitespace-nowrap text-xs text-stone">{Math.round(s.areaSqFt).toLocaleString()} sq ft</span>
                  {i === 0 ? (
                    <span className="whitespace-nowrap rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-700">Main</span>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => mergeIntoMain(i)}
                        disabled={!canEdit}
                        title="Fold this building's measurements into Main and remove the column"
                        className="whitespace-nowrap text-xs font-semibold text-navy-700 transition hover:text-navy-900 disabled:opacity-40"
                      >
                        Merge
                      </button>
                      <button
                        type="button"
                        onClick={() => excludeStructure(i)}
                        disabled={!canEdit}
                        title="Drop this cluster from the totals and remove it from the plan diagram"
                        className="whitespace-nowrap text-xs font-semibold text-red-600 transition hover:text-red-700 disabled:opacity-40"
                      >
                        Exclude
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* actions */}
        <div className="flex flex-col gap-2">
          {canEdit && (
            <button onClick={save} disabled={pending} className="rounded-xl bg-copper-500 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-copper-600 disabled:opacity-60">
              {pending ? "Saving…" : hasVersion ? "Save new version" : "Save report"}
            </button>
          )}
          <div className="flex gap-2">
            <a href={`/reports/${orderId}`} target="_blank" rel="noreferrer"
              className={`flex-1 rounded-xl border border-border-soft bg-white px-5 py-2.5 text-center text-sm font-semibold text-navy-900 transition hover:bg-navy-50 ${hasVersion ? "" : "pointer-events-none opacity-50"}`}>
              View / Download
            </a>
            {canEdit && (
              <button onClick={deliver} disabled={pending || !hasVersion} className="flex-1 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-700 disabled:opacity-50">
                Mark delivered
              </button>
            )}
          </div>
        </div>

        {versions.length > 0 && (
          <div className="rounded-2xl border border-border-soft bg-white p-5">
            <h2 className="font-serif text-lg text-navy-900">Versions</h2>
            <ul className="mt-3 divide-y divide-border-soft">
              {versions.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-charcoal">
                    v{v.version}
                    {v.is_current && <span className="ml-2 rounded-full bg-success-500/15 px-2 py-0.5 text-[11px] font-semibold text-success-700">current</span>}
                    <span className="ml-2 text-xs text-stone">{new Date(v.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                  </span>
                  {!v.is_current && (
                    <button onClick={() => deleteVersion(v.id)} disabled={pending} className="text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50">Delete</button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* live preview */}
      <div className="rounded-2xl border border-border-soft bg-navy-50/60 p-4 sm:p-6 lg:sticky lg:top-24">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-stone">Live preview · 8 pages</span>
          <span className="text-xs text-stone">Insurance Standard</span>
        </div>
        <div className="mx-auto max-h-[80vh] max-w-[720px] overflow-auto">
          <ReportDocument data={previewData} />
        </div>
      </div>
    </div>
  );
}
