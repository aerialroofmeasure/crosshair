"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { METRICS, sortPitchesAsc } from "@/lib/report/compute";
import type { ReportData, Structure } from "@/lib/report/types";

/* ---------------------------------------------------- pure data transforms --- */

/** Fold structure `i` (>=1) into Main (0): add every metric into Main, drop the
 *  column, and remap the plan geometry's structureIndex so it stays consistent. */
export function mergeStructureIntoMain(d: ReportData, i: number): ReportData {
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
}

/** Exclude structure `i` (>=1) entirely: drop its numbers AND remove its faces /
 *  lines from the plan, then recompute facets + pitch-by-area from what remains. */
export function excludeStructureFromData(d: ReportData, i: number): ReportData {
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
    const pm = new Map<string, number>();
    for (const f of faces) pm.set(f.pitch, (pm.get(f.pitch) ?? 0) + f.area);
    pitches = sortPitchesAsc([...pm.entries()].map(([pitch, areaSqFt]) => ({ pitch, areaSqFt })));
    const predominant = [...pm.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? d.meta.predominantPitch;
    meta = { ...d.meta, facets: faces.length, predominantPitch: predominant };
  }
  return { ...d, structures, geometry, meta, pitches };
}

/* --------------------------------------------------------------- component --- */

const inputCls = "w-full rounded-lg border border-border-soft bg-white px-2.5 py-1.5 text-sm text-charcoal outline-none focus:border-copper-400 disabled:opacity-50";
const microLabel = "block text-[10px] font-semibold uppercase tracking-wide text-stone mb-0.5";

export function StructuresEditor({
  data,
  setData,
  canEdit = true,
}: {
  data: ReportData;
  setData: Dispatch<SetStateAction<ReportData>>;
  canEdit?: boolean;
}) {
  // While a numeric field is focused we hold the raw string so partial input
  // (e.g. "3." mid-decimal) isn't reformatted out from under the cursor.
  const [raw, setRaw] = useState<Record<string, string>>({});
  const setRawKey = (k: string, v: string) => setRaw((p) => ({ ...p, [k]: v }));
  const clearRaw = (k: string) => setRaw((p) => { const n = { ...p }; delete n[k]; return n; });
  const numVal = (k: string, actual: number) => (k in raw ? raw[k] : actual === 0 ? "" : String(actual));
  const toNum = (v: string) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

  function patchName(i: number, name: string) {
    setData((d) => ({ ...d, structures: d.structures.map((s, j) => (j === i ? { ...s, name } : s)) }));
  }
  function patchMetric(i: number, key: keyof Structure, value: string) {
    setData((d) => ({ ...d, structures: d.structures.map((s, j) => (j === i ? { ...s, [key]: toNum(value) } : s)) }));
  }
  function patchPitch(i: number, field: "pitch" | "areaSqFt", value: string) {
    setData((d) => ({ ...d, pitches: d.pitches.map((p, j) => (j === i ? { ...p, [field]: field === "areaSqFt" ? toNum(value) : value } : p)) }));
  }
  function addPitch() { setData((d) => ({ ...d, pitches: [...d.pitches, { pitch: "", areaSqFt: 0 }] })); }
  function removePitch(i: number) { setData((d) => ({ ...d, pitches: d.pitches.filter((_, j) => j !== i) })); }

  return (
    <div className="flex flex-col gap-5">
      {/* ---- per-structure values ---- */}
      <div className="rounded-2xl border border-border-soft bg-white p-5">
        <h2 className="font-serif text-lg text-navy-900">Structures &amp; measurements</h2>
        <p className="mt-1 text-xs text-stone">
          Clustered from the export — each is a Summary column. Rename them, edit any value,
          <b className="font-semibold text-navy-700"> Merge</b> an extra building into Main, or
          <b className="font-semibold text-red-600"> Exclude</b> an artifact cluster.
        </p>
        <div className="mt-4 flex flex-col gap-4">
          {data.structures.map((s, i) => (
            <div key={i} className="rounded-xl border border-border-soft/70 bg-navy-50/30 p-3">
              <div className="flex items-center gap-2">
                <input
                  className={`${inputCls} flex-1 font-semibold`}
                  value={s.name}
                  disabled={!canEdit}
                  onChange={(e) => patchName(i, e.target.value)}
                />
                {i === 0 ? (
                  <span className="whitespace-nowrap rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-700">Main</span>
                ) : (
                  <>
                    <button type="button" onClick={() => setData((d) => mergeStructureIntoMain(d, i))} disabled={!canEdit}
                      title="Fold this building's measurements into Main and remove the column"
                      className="whitespace-nowrap text-xs font-semibold text-navy-700 transition hover:text-navy-900 disabled:opacity-40">Merge</button>
                    <button type="button" onClick={() => setData((d) => excludeStructureFromData(d, i))} disabled={!canEdit}
                      title="Drop this cluster from the totals and remove it from the plan diagram"
                      className="whitespace-nowrap text-xs font-semibold text-red-600 transition hover:text-red-700 disabled:opacity-40">Exclude</button>
                  </>
                )}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
                {METRICS.map((m) => {
                  const k = `m:${i}:${m.key}`;
                  return (
                    <div key={m.key} className="flex flex-col">
                      <span className={microLabel}>{m.label}</span>
                      <input
                        type="number" step="any" inputMode="decimal" placeholder="0"
                        className={`${inputCls} mt-auto`}
                        disabled={!canEdit}
                        value={numVal(k, Number(s[m.key]) || 0)}
                        onChange={(e) => { setRawKey(k, e.target.value); patchMetric(i, m.key, e.target.value); }}
                        onBlur={() => clearRaw(k)}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ---- pitch by area ---- */}
      <div className="rounded-2xl border border-border-soft bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg text-navy-900">Pitch by area</h2>
          <button type="button" onClick={addPitch} disabled={!canEdit}
            className="text-xs font-semibold text-copper-600 transition hover:text-copper-700 disabled:opacity-40">+ Add pitch</button>
        </div>
        <p className="mt-1 text-xs text-stone">Shown on the Summary page, ordered low → high pitch. Edit, add or remove rows.</p>
        <div className="mt-3 flex flex-col gap-2">
          {data.pitches.map((p, i) => {
            const k = `p:${i}:area`;
            return (
              <div key={i} className="flex items-center gap-2">
                <input className={`${inputCls} flex-1`} placeholder="e.g. 6:12" value={p.pitch} disabled={!canEdit}
                  onChange={(e) => patchPitch(i, "pitch", e.target.value)} />
                <input type="number" step="any" inputMode="decimal" placeholder="0" className={`${inputCls} w-28`} disabled={!canEdit}
                  value={numVal(k, p.areaSqFt)}
                  onChange={(e) => { setRawKey(k, e.target.value); patchPitch(i, "areaSqFt", e.target.value); }}
                  onBlur={() => clearRaw(k)} />
                <span className="text-[11px] text-stone">sq ft</span>
                <button type="button" onClick={() => removePitch(i)} disabled={!canEdit}
                  title="Remove this pitch row"
                  className="text-xs font-semibold text-red-600 transition hover:text-red-700 disabled:opacity-40">✕</button>
              </div>
            );
          })}
          {data.pitches.length === 0 && <p className="text-xs text-stone">No pitch rows — add one.</p>}
        </div>
      </div>
    </div>
  );
}
