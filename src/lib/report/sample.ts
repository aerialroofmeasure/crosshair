import type { ReportData } from "./types";

/** Default waste percentages tabulated on the Waste Factor page. */
export const DEFAULT_WASTE_PCTS = [5, 10, 12, 15, 18, 20, 25];

/**
 * A realistic sample report (one Main + one detached Garage) used for the
 * admin tester and as the fallback when a dab/xml can't be fully parsed.
 * Photos are intentionally empty — the operator uploads them.
 */
export function sampleReportData(): ReportData {
  return {
    meta: {
      client: "Stephen Strelecki",
      company: "Strelecki Roofing",
      phone: "724-771-7377",
      contactAddress: "741B Kimball Ave, Burlington, WI",
      propertyAddress: "2725 Knollcrest Dr, Burlington, WI 53105",
      orderRef: "ARM-000000",
      claimNo: "20-2026-10091",
      refId: "sample-report",
      date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
      predominantPitch: "10:12",
      facets: 11,
      site: "aerialroofmeasure.com",
      reportType: "Residential Roof",
    },
    structures: [
      { name: "Main Building", areaSqFt: 2787, ridges: 72, hips: 25, rakes: 198, eaves: 170, gutters: 24, valleys: 84, stepFlashing: 95, apronFlashing: 80, parapet: 0, chimneys: 1, skylights: 0, solar: 0 },
      { name: "Building 1",    areaSqFt: 400,  ridges: 15, hips: 0,  rakes: 37,  eaves: 35,  gutters: 0,  valleys: 0,  stepFlashing: 18, apronFlashing: 18, parapet: 0, chimneys: 0, skylights: 0, solar: 0 },
    ],
    pitches: [
      { pitch: "3:12", areaSqFt: 128 },
      { pitch: "4:12", areaSqFt: 289 },
      { pitch: "10:12", areaSqFt: 2770 },
    ],
    wastePcts: DEFAULT_WASTE_PCTS,
    photos: {},
  };
}
