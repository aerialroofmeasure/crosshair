import type { GeoFace, GeoLine, GeoPoint, ParseResult, ReportData, RoofGeometry, Structure } from "./types";
import { sampleReportData, DEFAULT_WASTE_PCTS } from "./sample";
import { sortPitchesAsc } from "./compute";

/**
 * Parser for an AppliCad Roof Wizard export.
 *
 * The authoritative input is the **XML** export (`APPLICAD_EXPORT`): it carries
 * every face (area + pitch), every line (type + length) and every point (x,y,z),
 * so we parse it precisely and derive the full report + real plan geometry from
 * it. Structures (Main + detached garages/outbuildings) are discovered by
 * clustering faces that share an edge — the XML puts everything under one ROOF.
 *
 * The binary `.dab` is AppliCad's internal format; we can't read measurements
 * from it, so if given one we tell the operator to upload the `.xml` instead.
 * Anything else falls back to a tolerant keyword scan, then the sample.
 *
 * Isomorphic: pure string parsing (regex), no DOMParser — runs on client+server.
 */

type MetricKey = keyof Omit<Structure, "name">;

const LINE_TYPE_TO_METRIC: Record<string, MetricKey> = {
  RIDGE: "ridges",
  HIP: "hips",
  VALLEY: "valleys",
  GABLE: "rakes",
  FASCIA: "eaves",
  "GUTTER-ONLY": "gutters",
  STEP: "stepFlashing",
  APRON: "apronFlashing",
  WALL: "parapet",
};

const EMPTY_METRICS = (): Omit<Structure, "name"> => ({
  areaSqFt: 0, ridges: 0, hips: 0, rakes: 0, eaves: 0, gutters: 0, valleys: 0,
  stepFlashing: 0, apronFlashing: 0, parapet: 0, chimneys: 0, skylights: 0, solar: 0,
});

const attr = (s: string, n: string): string => {
  const m = s.match(new RegExp("(?:^|\\s)" + n + "\\s*=\\s*\"([^\"]*)\"", "i"));
  return m ? m[1] : "";
};

const pitchLabel = (raw: string): string => {
  const n = Math.round(Number(raw));
  return Number.isFinite(n) && n > 0 ? `${n}:12` : "flat";
};

const looksLikeXml = (t: string) => /<APPLICAD_EXPORT|<POLYGON\b|<\/STRUCTURES>/i.test(t);
const looksLikeDab = (t: string) => /Roof Wizard|ENTITY TYPE\s*:|\u0000/.test(t);

/* ------------------------------------------------------------------ XML path */

function parseXml(text: string): ParseResult {
  const warnings: string[] = [];

  // Points
  const points: Record<string, GeoPoint> = {};
  for (const m of text.matchAll(/<POINT\b([^>]*)\/>/gi)) {
    const id = attr(m[1], "id");
    const [x, y, z] = attr(m[1], "data").split(",").map(Number);
    if (id) points[id] = { id, x: x || 0, y: y || 0, z: z || 0 };
  }

  // Lines
  type RawLine = { id: string; type: string; length: number; a: string; b: string };
  const rawLines: RawLine[] = [];
  for (const m of text.matchAll(/<LINE\b([^>]*)\/>/gi)) {
    const a = m[1];
    const p = attr(a, "path").split(",");
    rawLines.push({ id: attr(a, "id"), type: attr(a, "type").toUpperCase(), length: Number(attr(a, "LENGTH")) || 0, a: p[0] || "", b: p[1] || "" });
  }
  const lineById = new Map(rawLines.map((l) => [l.id, l]));

  // Faces (POLYGON)
  type RawFace = { id: string; area: number; pitch: string; lineIds: string[] };
  const rawFaces: RawFace[] = [];
  for (const m of text.matchAll(/<POLYGON\b([^>]*)\/>/gi)) {
    const a = m[1];
    rawFaces.push({ id: attr(a, "id"), area: Number(attr(a, "size")) || 0, pitch: pitchLabel(attr(a, "pitch")), lineIds: attr(a, "path").split(",").filter(Boolean) });
  }

  if (!rawFaces.length) {
    warnings.push("No roof faces found in the XML — showing sample data.");
    return { data: sampleReportData(), source: "sample", warnings };
  }

  // Cluster faces into structures by shared edge (union-find over shared line ids).
  const parent = rawFaces.map((_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a: number, b: number) => { parent[find(a)] = find(b); };
  const lineToFaces: Record<string, number[]> = {};
  rawFaces.forEach((f, i) => f.lineIds.forEach((l) => (lineToFaces[l] ??= []).push(i)));
  Object.values(lineToFaces).forEach((fs) => { for (let i = 1; i < fs.length; i++) union(fs[0], fs[i]); });

  const compMap = new Map<number, number[]>();
  rawFaces.forEach((_, i) => {
    const r = find(i);
    const list = compMap.get(r) ?? (compMap.set(r, []), compMap.get(r)!);
    list.push(i);
  });

  // The points that bound a face (its lines' endpoints), and a cluster's x/y
  // footprint + z height-band, used to re-join over-split sections below.
  const facePoints = (fi: number): GeoPoint[] => {
    const set = new Set<string>();
    rawFaces[fi].lineIds.forEach((l) => { const ln = lineById.get(l); if (ln) { set.add(ln.a); set.add(ln.b); } });
    return [...set].map((id) => points[id]).filter(Boolean);
  };
  type Box = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };
  const boxOf = (faceIdxs: number[]): Box => {
    const b: Box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const fi of faceIdxs) for (const p of facePoints(fi)) {
      b.minX = Math.min(b.minX, p.x); b.maxX = Math.max(b.maxX, p.x);
      b.minY = Math.min(b.minY, p.y); b.maxY = Math.max(b.maxY, p.y);
      b.minZ = Math.min(b.minZ, p.z); b.maxZ = Math.max(b.maxZ, p.z);
    }
    return b;
  };
  const areaOf = (faceIdxs: number[]) => faceIdxs.reduce((a, fi) => a + rawFaces[fi].area, 0);

  // AppliCad models abutting roof sections (porch roofs, crickets, apron/step
  // transitions) as edge-disconnected faces, so pure edge clustering over-splits
  // one building into several. Fold a small section back into Main when it is at
  // the same height (z bands overlap — which leaves phantom artifact geometry at
  // an impossible z out, for manual Exclude) AND its footprint touches or nearly
  // touches Main. A substantial or clearly-separated cluster stays its own building.
  let clusters = [...compMap.values()].sort((a, b) => areaOf(b) - areaOf(a));
  let mergedCount = 0;
  if (clusters.length > 1) {
    const GAP = 5;               // ft — footprint must touch / nearly touch Main
    const MAX_MERGE_AREA = 250;  // sq ft — only small attached sections, never a building
    const main = clusters[0];
    const mainBox = boxOf(main);
    const gap1d = (aMin: number, aMax: number, bMin: number, bMax: number) =>
      aMax < bMin ? bMin - aMax : bMax < aMin ? aMin - bMax : 0;
    const zOverlaps = (b: Box) => b.minZ <= mainBox.maxZ && b.maxZ >= mainBox.minZ;
    const footprintGap = (b: Box) => Math.max(
      gap1d(b.minX, b.maxX, mainBox.minX, mainBox.maxX),
      gap1d(b.minY, b.maxY, mainBox.minY, mainBox.maxY),
    );
    const kept: number[][] = [];
    for (let i = 1; i < clusters.length; i++) {
      const c = clusters[i];
      const cb = boxOf(c);
      if (areaOf(c) < MAX_MERGE_AREA && zOverlaps(cb) && footprintGap(cb) <= GAP) {
        main.push(...c); // fold these faces into Main
        mergedCount++;
      } else {
        kept.push(c);
      }
    }
    clusters = [main, ...kept];
  }

  // Build a structure per cluster, largest first. Metrics rounded to 2 dp so the
  // editable values in the builder read cleanly.
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const comps = clusters.map((faceIdxs) => {
    const m = EMPTY_METRICS();
    const lineIds = new Set<string>();
    for (const fi of faceIdxs) {
      m.areaSqFt += rawFaces[fi].area;
      rawFaces[fi].lineIds.forEach((l) => lineIds.add(l));
    }
    for (const lid of lineIds) {
      const ln = lineById.get(lid);
      if (!ln) continue;
      const key = LINE_TYPE_TO_METRIC[ln.type];
      if (key) (m[key] as number) += ln.length;
    }
    for (const k of Object.keys(m) as (keyof typeof m)[]) m[k] = r2(m[k]);
    return { faceIdxs, metrics: m };
  }).sort((a, b) => b.metrics.areaSqFt - a.metrics.areaSqFt);

  // Name: largest = Main Building, then Building 1, Building 2 …
  const structures: Structure[] = comps.map((c, i) => ({ name: i === 0 ? "Main Building" : `Building ${i}`, ...c.metrics }));

  // Map every face/line to its structure index for the diagram.
  const faceToStruct = new Map<string, number>();
  comps.forEach((c, si) => c.faceIdxs.forEach((fi) => faceToStruct.set(rawFaces[fi].id, si)));
  const lineToStruct = new Map<string, number>();
  comps.forEach((c, si) => c.faceIdxs.forEach((fi) => rawFaces[fi].lineIds.forEach((l) => { if (!lineToStruct.has(l)) lineToStruct.set(l, si); })));

  // Pitches (global), grouped by label, ordered by ascending slope for the table;
  // the predominant pitch is the one covering the most area.
  const pitchMap = new Map<string, number>();
  for (const f of rawFaces) pitchMap.set(f.pitch, (pitchMap.get(f.pitch) ?? 0) + f.area);
  const pitches = sortPitchesAsc([...pitchMap.entries()].map(([pitch, areaSqFt]) => ({ pitch, areaSqFt: r2(areaSqFt) })));
  const predominantPitch = [...pitchMap.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";

  // Geometry for the plan diagram.
  const geoFaces: GeoFace[] = rawFaces.map((f) => {
    const pts = new Set<string>();
    f.lineIds.forEach((l) => { const ln = lineById.get(l); if (ln) { pts.add(ln.a); pts.add(ln.b); } });
    return { id: f.id, area: f.area, pitch: f.pitch, pointIds: [...pts], structureIndex: faceToStruct.get(f.id) ?? 0 };
  });
  const geoLines: GeoLine[] = rawLines.map((l) => ({ id: l.id, type: l.type, length: l.length, a: l.a, b: l.b, structureIndex: lineToStruct.get(l.id) ?? 0 }));
  const geometry: RoofGeometry = {
    points,
    lines: geoLines,
    faces: geoFaces,
    northOrientation: Number(attr((text.match(/<STRUCTURES\b([^>]*)>/i) ?? ["", ""])[1], "northorientation")) || 0,
  };

  // Meta from the export.
  const dbFile = attr((text.match(/<DATABASE\b([^>]*)\/>/i) ?? ["", ""])[1], "FILE");
  const propertyAddress = dbFile.replace(/\.dab$/i, "").trim() || sampleReportData().meta.propertyAddress;

  const data: ReportData = {
    meta: {
      client: "",
      company: "",
      phone: "",
      contactAddress: "",
      propertyAddress,
      orderRef: "ARM-000000",
      claimNo: "",
      refId: "",
      date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
      predominantPitch,
      facets: rawFaces.length,
      site: "aerialroofmeasure.com",
    },
    structures,
    pitches,
    wastePcts: DEFAULT_WASTE_PCTS,
    photos: {},
    geometry,
  };

  const names = structures.map((s) => s.name).join(", ");
  warnings.push(`Parsed ${rawFaces.length} facets, ${rawLines.length} edges → ${structures.length} structure(s): ${names}.`);
  if (mergedCount > 0) warnings.push(`Folded ${mergedCount} small attached section(s) into Main. If any should stand alone, re-upload; or edit values / Merge / Exclude below.`);
  if (structures.length > 1) warnings.push("Multiple structures detected — rename, Merge into Main, or Exclude an artifact cluster below. All values are editable.");
  warnings.push("Fill in client, order ref and claim number — the XML doesn't carry those.");
  return { data, source: "parsed", warnings };
}

/* ------------------------------------------------- keyword fallback (non-XML) */

const num = (s: string) => Number(s.replace(/,/g, ""));
function findValue(haystack: string, name: string): number | null {
  const re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[^0-9\\-]{0,40}([0-9][0-9,]*\\.?[0-9]*)", "i");
  const m = haystack.match(re);
  return m ? num(m[1]) : null;
}

const FALLBACK_FIELDS: { key: MetricKey; names: string[] }[] = [
  { key: "areaSqFt", names: ["total area", "roof area", "plan area"] },
  { key: "ridges", names: ["ridge"] }, { key: "hips", names: ["hip"] },
  { key: "valleys", names: ["valley"] }, { key: "rakes", names: ["rake", "gable"] },
  { key: "eaves", names: ["eave", "fascia"] },
  { key: "gutters", names: ["gutter"] },
  { key: "stepFlashing", names: ["step flashing", "step flash"] },
  { key: "apronFlashing", names: ["apron"] },
];

function parseFallback(text: string): ParseResult {
  const base = sampleReportData();
  const lower = text.toLowerCase();
  const found: Partial<Record<MetricKey, number>> = {};
  for (const { key, names } of FALLBACK_FIELDS) {
    for (const n of names) { const v = findValue(lower, n); if (v != null && !Number.isNaN(v)) { found[key] = v; break; } }
  }
  if (!Object.keys(found).length) {
    return { data: base, source: "sample", warnings: ["Couldn't recognise this file — showing sample data. Upload the AppliCad .xml export."] };
  }
  const main = base.structures[0];
  const structure: Structure = { ...main, name: "Main Building", ...found };
  return {
    data: { ...base, structures: [structure], photos: {} },
    source: "partial",
    warnings: [`Recognised ${Object.keys(found).length} field(s) by keyword. For full accuracy + the roof diagram, upload the AppliCad .xml export.`],
  };
}

/* ----------------------------------------------------------------- dispatcher */

export function parseDab(raw: string): ParseResult {
  const text = (raw || "").trim();
  if (!text) return { data: sampleReportData(), source: "sample", warnings: ["Empty file — showing sample data."] };
  if (looksLikeXml(text)) return parseXml(text);
  if (looksLikeDab(text)) {
    return { data: sampleReportData(), source: "sample", warnings: ["This looks like a binary .dab file — please upload the AppliCad .xml export instead (same job, File → Export → XML)."] };
  }
  return parseFallback(text);
}
