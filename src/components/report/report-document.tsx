import { Logo } from "@/components/brand/logo";
import { RoofPlan, type PlanMode } from "./roof-plan";
import { REPORT_CSS } from "@/lib/report/report-styles";
import type { PhotoSlot, ReportData, Structure } from "@/lib/report/types";
import {
  METRICS, fmt, sumMetric, totalAreaSqFt, totalSquares, wasteRows, lengthLegend, structuresNote,
} from "@/lib/report/compute";

// Must stay in step with EDGE in roof-plan.tsx — one distinct hue per line type.
const LEGEND_COLORS: Record<string, string> = {
  rg: "#E03131", hp: "#7048E8", vl: "#1971C2", rk: "#2F9E44",
  e: "#343A40", ap: "#E8590C", st: "#0C8599", pp: "#8B5E34",
};

function Seal() {
  return (
    <svg className="seal" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="46" fill="none" stroke="#C9892F" strokeWidth="3" />
      <circle cx="50" cy="50" r="38" fill="none" stroke="#C9892F" strokeWidth="1" strokeDasharray="2 3" />
      <path d="M34 50 L46 62 L68 36" fill="none" stroke="#C9892F" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Photo({ url, label, ratio }: { url?: string; label: string; ratio: string }) {
  return (
    <div className="ribox" style={{ aspectRatio: ratio }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="rimg" src={url} alt={label} />
      ) : (
        <div className="ph">Upload<br />{label}</div>
      )}
    </div>
  );
}

function Header({ data, meta }: { data: ReportData; meta: string }) {
  return (
    <div className="rhd">
      <div className="rlogo"><Logo variant="lockup" tone="navy" className="w-full! h-auto!" /></div>
      <div className="rhmeta"><div className="t">{meta}</div>{data.meta.orderRef}</div>
    </div>
  );
}

function AddressBar({ data }: { data: ReportData }) {
  return (
    <div className="rabar"><span>{data.meta.propertyAddress}</span><span className="r">{data.meta.orderRef}</span></div>
  );
}

function Footer({ data, page }: { data: ReportData; page?: number }) {
  return (
    <div className="rfoot">
      <div className="rule" />
      <div className="fine">© {new Date().getFullYear()} Aerial Roof Measure · Measurements certified accurate and generated from aerial imagery · {data.meta.site}</div>
      {page ? <div className="pn">PAGE {page}</div> : null}
    </div>
  );
}

/* ---------------- pages ---------------- */

function Cover({ data }: { data: ReportData }) {
  const m = data.meta;
  const toc: [string, string][] = [
    ["Images", "1"], ["Summary & Pitches", "2"], ["Oblique Photos", "3"], ["Length Diagram", "4"],
    ["Area Diagram", "5"], ["Pitch Diagram", "6"], ["Street View", "7"], ["Waste Factor", "8"],
  ];
  const meas: [string, string][] = [
    ["Total roof area", `${fmt(totalAreaSqFt(data))} sq ft`],
    ["Total squares", fmt(totalSquares(data), 2)],
    ["Predominant pitch", m.predominantPitch],
    ["Ridges / hips", `${fmt(sumMetric(data.structures, "ridges") + sumMetric(data.structures, "hips"))} ft`],
    ["Valleys", `${fmt(sumMetric(data.structures, "valleys"))} ft`],
    ["Rakes", `${fmt(sumMetric(data.structures, "rakes"))} ft`],
    ["Eaves", `${fmt(sumMetric(data.structures, "eaves"))} ft`],
    ["Facets", String(m.facets)],
  ];
  return (
    <div className="report-page">
      <div className="rhd" style={{ alignItems: "flex-start", paddingTop: "4.2cqw" }}>
        <div className="rlogo lg"><Logo variant="lockup" tone="navy" className="w-full! h-auto!" /></div>
        <div className="rhmeta" style={{ paddingTop: "1cqw" }}>
          <div className="t">Measurement Report</div>{m.date}<br />{m.claimNo ? `Claim ${m.claimNo}` : ""}
        </div>
      </div>
      <AddressBar data={data} />
      <div className="rbody rgrid2">
        <div>
          <Photo url={data.photos.aerial} label="Aerial View" ratio="3 / 2" />
          <div className="rcap">Aerial view — primary structure.</div>
          <div className="rclaim">
            <b>Claim information</b><br />
            {m.claimNo ? <>Claim no. {m.claimNo}<br /></> : null}
            {m.refId ? <>Ref. {m.refId}</> : null}
          </div>
          <div className="rprepared" style={{ marginTop: "2.2cqw" }}>
            <h4>PREPARED FOR</h4>
            <div className="g">
              <span className="k">Contact</span><span>{m.client}</span>
              {m.company ? <><span className="k">Company</span><span>{m.company}</span></> : null}
              {m.contactAddress ? <><span className="k">Address</span><span>{m.contactAddress}</span></> : null}
              {m.phone ? <><span className="k">Phone</span><span>{m.phone}</span></> : null}
            </div>
          </div>
        </div>
        <div>
          <div className="rbandmini">TABLE OF CONTENTS</div>
          <div style={{ padding: "1.4cqw 0 0" }}>
            {toc.map(([a, b]) => (<div className="rtoc" key={a}>{a}<span className="d" />{b}</div>))}
          </div>
          <div className="rbandmini" style={{ marginTop: "1.8cqw" }}>MEASUREMENTS</div>
          <div style={{ padding: "1.2cqw 0 0" }}>
            {meas.map(([k, v]) => (<div className="rmrow" key={k}><span className="k">{k}</span><b>{v}</b></div>))}
          </div>
          <div className="rbadge"><Seal /><div><div className="bt">Certified Accurate</div><div className="bs">{m.site}/guarantee</div></div></div>
        </div>
      </div>
      <Footer data={data} />
    </div>
  );
}

function SummaryPage({ data }: { data: ReportData }) {
  const structures = data.structures;
  type Row = { label: string; total: string; cells: string[] };
  const rows: Row[] = [];
  const pushMetric = (label: string, fn: (s: Structure) => number, dec = 0) => {
    rows.push({
      label,
      total: fmt(structures.reduce((a, s) => a + fn(s), 0), dec),
      cells: structures.map((s) => fmt(fn(s), dec)),
    });
  };
  for (const m of METRICS) {
    pushMetric(m.label, (s) => Number(s[m.key]) || 0);
    if (m.key === "areaSqFt") pushMetric("Total Area (squares)", (s) => s.areaSqFt / 100, 2);
  }
  const pitchTotal = data.pitches.reduce((a, p) => a + p.areaSqFt, 0);
  return (
    <div className="report-page">
      <Header data={data} meta="Summary" />
      <AddressBar data={data} />
      <div className="rband">Summary &amp; Pitches</div>
      <div className="rbody sumpg">
        <table className="rt">
          <thead>
            <tr><th>Measurement</th><th>Total</th>{structures.map((s) => <th key={s.name}>{s.name}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td>{r.label}</td><td><b>{r.total}</b></td>
                {r.cells.map((c, i) => <td key={i}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="rsplit">
          <div style={{ flex: "0 0 52%" }}>
            <div className="rsubt">Pitch by area</div>
            <table className="rt">
              <thead><tr><th>Pitch / Slope</th><th>Area (sq ft)</th></tr></thead>
              <tbody>
                {data.pitches.map((p) => (<tr key={p.pitch}><td>{p.pitch}</td><td><b>{fmt(p.areaSqFt)}</b></td></tr>))}
                <tr><td><b>Total</b></td><td><b>{fmt(pitchTotal)}</b></td></tr>
              </tbody>
            </table>
          </div>
          <div style={{ flex: 1 }}>
            <div className="rsubt">Structures</div>
            <p className="rlead" style={{ padding: 0 }}>
              {structuresNote(data)} Columns are generated from the dab/xml — extra garages or outbuildings each add a column here and a total.
            </p>
          </div>
        </div>
      </div>
      <Footer data={data} page={2} />
    </div>
  );
}

function ObliquePage({ data }: { data: ReportData }) {
  const cells: [PhotoSlot, string][] = [["north", "North Side"], ["south", "South Side"], ["east", "East Side"], ["west", "West Side"]];
  return (
    <div className="report-page">
      <Header data={data} meta="Oblique Views" />
      <AddressBar data={data} />
      <div className="rband">Oblique Photos</div>
      <div className="rbody">
        <p className="rlead">Four oblique aerial angles of the structure for reference.</p>
        <div className="robl">
          {cells.map(([slot, label]) => (
            <div className="rcell" key={slot}>
              <div className="rcap2">{label}</div>
              <Photo url={data.photos[slot]} label={label} ratio="4 / 3" />
            </div>
          ))}
        </div>
      </div>
      <Footer data={data} page={3} />
    </div>
  );
}

function DiagramPage({ data, mode, page }: { data: ReportData; mode: PlanMode; page: number }) {
  const titles: Record<PlanMode, string> = { length: "Length Diagram", area: "Area Diagram", pitch: "Pitch Diagram" };
  let head: React.ReactNode;
  if (mode === "length") {
    head = (
      <div className="rlegend">
        <div className="h">Total line lengths</div>
        {lengthLegend(data).map((l) => (
          <div className="rli" key={l.key} style={{ color: LEGEND_COLORS[l.color] }}>{l.key} <span className="k">{fmt(l.ft)} ft</span></div>
        ))}
      </div>
    );
  } else if (mode === "area") {
    head = <p className="rlead">Facet areas in square feet. Total roof area {fmt(totalAreaSqFt(data))} sq ft across {data.meta.facets} facets.</p>;
  } else {
    head = <p className="rlead">Pitch per facet (rise : run). Predominant pitch {data.meta.predominantPitch}.</p>;
  }
  const real = !!data.geometry?.lines.length;
  const note = real
    ? "Plan view generated from the AppliCad export, projected top-down. Lengths and areas are rounded; labels on very small segments and facets are omitted for clarity."
    : "Schematic preview — final per-facet geometry is drawn from the dab/xml export. Values are rounded to the nearest foot; labels under 5 ft omitted.";
  return (
    <div className="report-page">
      <Header data={data} meta={titles[mode]} />
      <AddressBar data={data} />
      <div className="rband">{titles[mode]}</div>
      <div className="rbody">
        {head}
        <div className="rdiagbox"><RoofPlan mode={mode} geometry={data.geometry} /></div>
        <p className="rnote">{note}</p>
      </div>
      <Footer data={data} page={page} />
    </div>
  );
}

function StreetPage({ data }: { data: ReportData }) {
  return (
    <div className="report-page">
      <Header data={data} meta="Street View" />
      <AddressBar data={data} />
      <div className="rband">Street View</div>
      <div className="rbody">
        <p className="rlead">Ground-level view of the property frontage.</p>
        <Photo url={data.photos.street} label="Street View" ratio="16 / 10" />
        <div className="rcap">{data.meta.propertyAddress}</div>
      </div>
      <Footer data={data} page={7} />
    </div>
  );
}

function WastePage({ data }: { data: ReportData }) {
  const rows = wasteRows(data);
  return (
    <div className="report-page">
      <Header data={data} meta="Waste Factor" />
      <AddressBar data={data} />
      <div className="rband">Waste Factor</div>
      <div className="rbody">
        <p className="rlead">Suggested material order including waste, on {fmt(totalAreaSqFt(data))} sq ft ({fmt(totalSquares(data), 2)} squares). (SqFt = square feet · Sq = squares.)</p>
        <table className="rt">
          <thead><tr><th>Waste</th>{rows.map((w) => <th key={w.pct}>{w.pct}%</th>)}</tr></thead>
          <tbody>
            <tr><td><b>Area (SqFt)</b></td>{rows.map((w) => <td key={w.pct}>{fmt(w.areaSqFt)}</td>)}</tr>
            <tr><td><b>Area (Sq)</b></td>{rows.map((w) => <td key={w.pct}>{fmt(w.squares, 2)}</td>)}</tr>
          </tbody>
        </table>
        <div className="rsubt">Notes</div>
        <p className="rlead" style={{ padding: 0 }}>Waste percentages are guidance only; actual waste varies with roof complexity, material and crew. Hips, valleys and cut-up roofs typically warrant the higher end.</p>
      </div>
      <Footer data={data} page={8} />
    </div>
  );
}

/** The full 8-page report. Styles travel with it via the injected <style>. */
export function ReportDocument({ data }: { data: ReportData }) {
  return (
    <div className="report-root">
      <style dangerouslySetInnerHTML={{ __html: REPORT_CSS }} />
      <Cover data={data} />
      <SummaryPage data={data} />
      <ObliquePage data={data} />
      <DiagramPage data={data} mode="length" page={4} />
      <DiagramPage data={data} mode="area" page={5} />
      <DiagramPage data={data} mode="pitch" page={6} />
      <StreetPage data={data} />
      <WastePage data={data} />
    </div>
  );
}
