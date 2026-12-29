"use client";

import { useRef, useState } from "react";
import { ReportDocument } from "@/components/report/report-document";
import { buildPrintableHtml } from "@/lib/report/report-styles";
import { parseDab } from "@/lib/report/parse-dab";
import { sampleReportData } from "@/lib/report/sample";
import { PHOTO_SLOTS, type ParseResult, type PhotoSlot, type ReportData } from "@/lib/report/types";

function readText(file: File): Promise<string> {
  return new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result || "")); r.onerror = () => res(""); r.readAsText(file); });
}
function readDataUrl(file: File): Promise<string> {
  return new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result || "")); r.onerror = () => res(""); r.readAsDataURL(file); });
}

const SOURCE_LABEL: Record<ParseResult["source"], string> = {
  parsed: "Parsed from file",
  partial: "Partially parsed",
  sample: "Sample data",
};
const SOURCE_TONE: Record<ParseResult["source"], string> = {
  parsed: "bg-success-500",
  partial: "bg-copper-500",
  sample: "bg-stone",
};

export function ReportTester() {
  const [data, setData] = useState<ReportData>(() => sampleReportData());
  const [source, setSource] = useState<ParseResult["source"]>("sample");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [dabName, setDabName] = useState<string>("");
  const previewRef = useRef<HTMLDivElement>(null);

  function patchMeta(key: keyof ReportData["meta"], value: string) {
    setData((d) => ({ ...d, meta: { ...d.meta, [key]: value } }));
  }

  function patchStructureName(index: number, name: string) {
    setData((d) => ({ ...d, structures: d.structures.map((s, i) => (i === index ? { ...s, name } : s)) }));
  }

  async function onDab(file: File | undefined) {
    if (!file) return;
    setDabName(file.name);
    const text = await readText(file);
    const result = parseDab(text);
    setSource(result.source);
    setWarnings(result.warnings);
    setData((d) => ({ ...result.data, photos: d.photos })); // keep uploaded photos
  }

  async function onPhoto(slot: PhotoSlot, file: File | undefined) {
    if (!file) return;
    const url = await readDataUrl(file);
    setData((d) => ({ ...d, photos: { ...d.photos, [slot]: url } }));
  }

  function loadSample() {
    setData((d) => ({ ...sampleReportData(), photos: d.photos }));
    setSource("sample"); setWarnings([]); setDabName("");
  }

  // Print via a hidden iframe — robust against pop-up blockers; the browser's
  // own print dialog is where the user chooses "Save as PDF".
  function printReport() {
    const root = previewRef.current?.querySelector(".report-root");
    if (!root) return;
    const title = `${data.meta.orderRef} — Measurement Report`;
    const html = buildPrintableHtml(root.innerHTML, title, "iframe");

    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    Object.assign(iframe.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
    iframe.onload = () => {
      const win = iframe.contentWindow;
      if (!win) return;
      const go = () => { win.focus(); win.print(); setTimeout(() => iframe.remove(), 1500); };
      // Wait for webfonts so the Fraunces lockup prints correctly.
      const fonts = (win.document as Document & { fonts?: FontFaceSet }).fonts;
      if (fonts?.ready) fonts.ready.then(() => setTimeout(go, 150)).catch(go);
      else setTimeout(go, 600);
    };
    document.body.appendChild(iframe);
    iframe.srcdoc = html;
  }

  // Open the report in a new tab for viewing (may be pop-up blocked).
  function openInTab() {
    const root = previewRef.current?.querySelector(".report-root");
    if (!root) return;
    const html = buildPrintableHtml(root.innerHTML, `${data.meta.orderRef} — Measurement Report`, "tab");
    const w = window.open("", "_blank");
    if (!w) { alert("Pop-up blocked — use “Print / Save as PDF” instead."); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }

  const input = "w-full rounded-lg border border-border-soft bg-white px-3 py-2 text-sm text-charcoal outline-none focus:border-copper-400";
  const label = "block text-xs font-semibold uppercase tracking-wide text-stone mb-1";

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
      {/* ---- controls ---- */}
      <div className="flex flex-col gap-5 lg:sticky lg:top-24">
        <div className="rounded-2xl border border-border-soft bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg text-navy-900">Inputs</h2>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-white ${SOURCE_TONE[source]}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-white/90" />{SOURCE_LABEL[source]}
            </span>
          </div>

          <div className="mt-4">
            <span className={label}>dab / xml export</span>
            <input type="file" accept=".dab,.xml,.txt,text/xml,application/xml"
              onChange={(e) => onDab(e.target.files?.[0])}
              className="block w-full text-sm text-charcoal file:mr-3 file:rounded-lg file:border-0 file:bg-navy-900 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-navy-700" />
            {dabName ? <p className="mt-1 text-xs text-stone">{dabName}</p> : null}
            <button onClick={loadSample} className="mt-2 text-xs font-semibold text-copper-600 hover:text-copper-700">↺ Reset to sample data</button>
          </div>

          {warnings.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-lg bg-copper-50 p-3 text-xs text-copper-800">
              {warnings.map((w, i) => <li key={i}>• {w}</li>)}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-border-soft bg-white p-5">
          <h2 className="font-serif text-lg text-navy-900">Property photos</h2>
          <p className="mt-1 text-xs text-stone">Labelled slots — the aerial is the cover; N/S/E/W are the oblique page; street is page 7.</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {PHOTO_SLOTS.map(({ slot, label: lbl, hint }) => (
              <label key={slot} className="cursor-pointer rounded-xl border border-dashed border-border-soft p-2 text-center hover:border-copper-400">
                <div className="aspect-[4/3] overflow-hidden rounded-lg bg-navy-50">
                  {data.photos[slot]
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={data.photos[slot]} alt={lbl} className="h-full w-full object-cover" />
                    : <span className="flex h-full items-center justify-center text-[11px] text-stone">Upload</span>}
                </div>
                <div className="mt-1 text-[11px] font-semibold text-charcoal">{lbl}</div>
                <div className="text-[10px] text-stone">{hint}</div>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(slot, e.target.files?.[0])} />
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-border-soft bg-white p-5">
          <h2 className="font-serif text-lg text-navy-900">Report details</h2>
          <div className="mt-3 grid gap-3">
            <div><span className={label}>Client</span><input className={input} value={data.meta.client} onChange={(e) => patchMeta("client", e.target.value)} /></div>
            <div><span className={label}>Property address</span><input className={input} value={data.meta.propertyAddress} onChange={(e) => patchMeta("propertyAddress", e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><span className={label}>Order ref</span><input className={input} value={data.meta.orderRef} onChange={(e) => patchMeta("orderRef", e.target.value)} /></div>
              <div><span className={label}>Claim no.</span><input className={input} value={data.meta.claimNo ?? ""} onChange={(e) => patchMeta("claimNo", e.target.value)} /></div>
            </div>
            <div><span className={label}>Date</span><input className={input} value={data.meta.date} onChange={(e) => patchMeta("date", e.target.value)} /></div>
          </div>
        </div>

        {data.structures.length > 1 && (
          <div className="rounded-2xl border border-border-soft bg-white p-5">
            <h2 className="font-serif text-lg text-navy-900">Detected structures</h2>
            <p className="mt-1 text-xs text-stone">Clustered from the export by shared edges. Rename as needed — these become the Summary columns.</p>
            <div className="mt-3 grid gap-2">
              {data.structures.map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input className={`${input} flex-1`} value={s.name} onChange={(e) => patchStructureName(i, e.target.value)} />
                  <span className="whitespace-nowrap text-xs text-stone">{Math.round(s.areaSqFt).toLocaleString()} sq ft</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <button onClick={printReport} className="rounded-xl bg-copper-500 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-copper-600">
            Print / Save as PDF
          </button>
          <button onClick={openInTab} className="rounded-xl border border-border-soft bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 transition hover:bg-navy-50">
            Open in new tab
          </button>
        </div>
      </div>

      {/* ---- live preview ---- */}
      <div className="rounded-2xl border border-border-soft bg-navy-50/60 p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-stone">Live preview · 8 pages</span>
          <span className="text-xs text-stone">Insurance Standard</span>
        </div>
        <div ref={previewRef} className="mx-auto max-w-[760px]">
          <ReportDocument data={data} />
        </div>
      </div>
    </div>
  );
}
