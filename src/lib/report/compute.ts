import type { ReportData, Structure } from "./types";

/** Metric rows shown in the Summary table, in order. */
export const METRICS: { key: keyof Structure; label: string; decimals?: number }[] = [
  { key: "areaSqFt", label: "Total Area (sq ft)" },
  { key: "ridges", label: "Ridges (ft)" },
  { key: "hips", label: "Hips (ft)" },
  { key: "rakes", label: "Rakes (ft)" },
  { key: "eaves", label: "Eaves (ft)" },
  { key: "gutters", label: "Gutters (ft)" },
  { key: "valleys", label: "Valleys (ft)" },
  { key: "stepFlashing", label: "Step Flashing (ft)" },
  { key: "apronFlashing", label: "Apron Flashing (ft)" },
  { key: "parapet", label: "Parapet (ft)" },
  { key: "chimneys", label: "Chimneys" },
  { key: "skylights", label: "Skylights" },
  { key: "solar", label: "Solar Panels" },
];

const NUMERIC_KEYS: (keyof Structure)[] = [
  "areaSqFt", "ridges", "hips", "rakes", "eaves", "gutters", "valleys",
  "stepFlashing", "apronFlashing", "parapet", "chimneys", "skylights", "solar",
];

/** Sum a metric across every structure. */
export function sumMetric(structures: Structure[], key: keyof Structure): number {
  return structures.reduce((acc, s) => acc + (Number(s[key]) || 0), 0);
}

/** A synthetic "Total" structure (sum of all) for the leading Summary column. */
export function totalsStructure(structures: Structure[]): Structure {
  const out = { name: "Total" } as Structure;
  for (const k of NUMERIC_KEYS) (out[k] as number) = sumMetric(structures, k);
  return out;
}

export const totalAreaSqFt = (d: ReportData) => sumMetric(d.structures, "areaSqFt");
export const totalSquares = (d: ReportData) => totalAreaSqFt(d) / 100;

/** Format a number with grouping and fixed decimals ("3,187", "31.87"). */
export function fmt(n: number, decimals = 0): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** Waste table rows: area + squares at each configured waste %. */
export function wasteRows(d: ReportData): { pct: number; areaSqFt: number; squares: number }[] {
  const base = totalAreaSqFt(d);
  return d.wastePcts.map((pct) => {
    const areaSqFt = Math.round(base * (1 + pct / 100));
    return { pct, areaSqFt, squares: areaSqFt / 100 };
  });
}

/** Total line lengths for the Length-diagram legend (industry colour keys). */
export function lengthLegend(d: ReportData) {
  const s = d.structures;
  return [
    { key: "Ridges", ft: sumMetric(s, "ridges"), color: "rg" as const },
    { key: "Hips", ft: sumMetric(s, "hips"), color: "hp" as const },
    { key: "Valleys", ft: sumMetric(s, "valleys"), color: "vl" as const },
    { key: "Rakes", ft: sumMetric(s, "rakes"), color: "rk" as const },
    { key: "Eaves", ft: sumMetric(s, "eaves"), color: "e" as const },
    { key: "Apron flash", ft: sumMetric(s, "apronFlashing"), color: "ap" as const },
    { key: "Step flash", ft: sumMetric(s, "stepFlashing"), color: "st" as const },
    { key: "Parapet", ft: sumMetric(s, "parapet"), color: "pp" as const },
  ];
}

/** A one-line description of the structure count for the Summary note. */
export function structuresNote(d: ReportData): string {
  const others = d.structures.slice(1);
  if (d.structures.length <= 1) return "1 structure — main building only.";
  return `${d.structures.length} structures — one main building plus ${others.length} detached (${others
    .map((s) => s.name)
    .join(", ")}).`;
}

/** Report-type label from the ordered service name (e.g. "Residential Roof",
 *  "Commercial Roof", "Multifamily"). A trailing "Report" is dropped so it never
 *  reads twice next to the cover's "Measurement Report" title. */
export function reportTypeLabel(serviceName?: string | null): string {
  return (serviceName || "").replace(/\s*report\s*$/i, "").trim();
}

/** Numeric slope of a pitch label ("3:12" → 3, "flat" → 0). Unknown → Infinity. */
export function pitchSlope(label: string): number {
  if (!label) return Infinity;
  if (/^flat$/i.test(label)) return 0;
  const m = label.match(/^(\d+(?:\.\d+)?)\s*:\s*12$/);
  if (m) return Number(m[1]);
  const n = Number(label);
  return Number.isFinite(n) ? n : Infinity;
}

/** Pitch rows ordered by ascending slope (flat / lowest pitch first). */
export function sortPitchesAsc<T extends { pitch: string }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => pitchSlope(a.pitch) - pitchSlope(b.pitch));
}
