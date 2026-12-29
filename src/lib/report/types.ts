/**
 * Report data model — the single shape the report template renders from.
 *
 * It is produced two ways:
 *   • parsed from an AppliCad / dab-xml export (see parse-dab.ts), plus
 *   • the employee's labelled property photos.
 *
 * Everything the template needs is here; totals and derived numbers are
 * computed from `structures` at render time (see compute.ts) so the parts
 * can never disagree.
 */

/** A roofed structure on the property. Common case: one Main + one Garage. */
export interface Structure {
  /** Display name/column header, e.g. "Main", "Garage", "Bldg 1". */
  name: string;
  areaSqFt: number;
  ridges: number;
  hips: number;
  rakes: number;
  eaves: number;
  /** Gutter runs with no fascia (AppliCad "GUTTER-ONLY") — tracked separately so
   *  they never inflate the eave total. */
  gutters: number;
  valleys: number;
  stepFlashing: number;
  apronFlashing: number;
  parapet: number;
  chimneys: number;
  skylights: number;
  solar: number;
}

export interface PitchRow {
  /** Rise over 12, e.g. "10:12". */
  pitch: string;
  areaSqFt: number;
}

/** The six labelled photo slots the employee fills. */
export type PhotoSlot = "aerial" | "north" | "south" | "east" | "west" | "street";

export const PHOTO_SLOTS: { slot: PhotoSlot; label: string; hint: string }[] = [
  { slot: "aerial", label: "Aerial View", hint: "Top-down · used on the cover" },
  { slot: "north", label: "North Side", hint: "Oblique" },
  { slot: "south", label: "South Side", hint: "Oblique" },
  { slot: "east", label: "East Side", hint: "Oblique" },
  { slot: "west", label: "West Side", hint: "Oblique" },
  { slot: "street", label: "Street View", hint: "Ground-level frontage" },
];

export interface ReportMeta {
  client: string;
  company?: string;
  phone?: string;
  contactAddress?: string;
  propertyAddress: string;
  /** e.g. "ARM-000006". */
  orderRef: string;
  claimNo?: string;
  refId?: string;
  /** Human date, e.g. "Sep 15, 2026". */
  date: string;
  predominantPitch: string;
  facets: number;
  site: string;
  /** Report type from the ordered service, e.g. "Residential Roof" / "Commercial Roof".
   *  Rendered as the cover + running-header eyebrow. */
  reportType?: string;
}

/** Real roof geometry parsed from an AppliCad export (plan view = x/y). */
export interface GeoPoint { id: string; x: number; y: number; z: number }
export interface GeoLine { id: string; type: string; length: number; a: string; b: string; structureIndex: number }
export interface GeoFace { id: string; area: number; pitch: string; pointIds: string[]; structureIndex: number }
export interface RoofGeometry {
  points: Record<string, GeoPoint>;
  lines: GeoLine[];
  faces: GeoFace[];
  northOrientation: number;
}

export interface ReportData {
  meta: ReportMeta;
  structures: Structure[];
  pitches: PitchRow[];
  /** Waste percentages to tabulate, e.g. [5,10,12,15,18,20,25]. */
  wastePcts: number[];
  /** slot → image URL (http, blob, or data URL). Missing slots render a placeholder. */
  photos: Partial<Record<PhotoSlot, string>>;
  /** Real plan geometry when parsed from a dab/xml; absent for sample data. */
  geometry?: RoofGeometry;
}

/** Where a parsed ReportData's numbers came from — surfaced to the operator. */
export interface ParseResult {
  data: ReportData;
  source: "parsed" | "partial" | "sample";
  warnings: string[];
}
