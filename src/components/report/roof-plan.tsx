import type { RoofGeometry } from "@/lib/report/types";

/**
 * Roof plan for the Length / Area / Pitch diagram pages.
 *
 * When `geometry` is present (parsed from an AppliCad XML) it draws the REAL
 * plan: every edge from the export, projected top-down (x/y), coloured by type
 * with a compass rose. Length mode colours edges + labels segment lengths; Area
 * and Pitch modes draw edges dark and label each facet at its centroid.
 *
 * Without geometry (sample data) it falls back to a labelled schematic.
 */

export type PlanMode = "length" | "area" | "pitch";

// Distinct hue per line type so no two can be confused on the diagram.
// Ridge=red, Hip=violet, Valley=blue, Rake=green, Eave=charcoal,
// Apron=orange, Step=teal, Parapet=brown.
const EDGE = {
  ridge: "#E03131", hip: "#7048E8", valley: "#1971C2", rake: "#2F9E44",
  eave: "#343A40", apron: "#E8590C", step: "#0C8599", wall: "#8B5E34", plain: "#1b1b1b",
};

function edgeColor(type: string, colored: boolean): string {
  if (!colored) return "#2b3440";
  switch (type) {
    case "RIDGE": return EDGE.ridge;
    case "HIP": return EDGE.hip;
    case "VALLEY": return EDGE.valley;
    case "GABLE": return EDGE.rake;
    case "APRON": return EDGE.apron;
    case "STEP": return EDGE.step;
    case "WALL": return EDGE.wall;
    default: return EDGE.eave;
  }
}
const isFlash = (t: string) => t === "STEP" || t === "APRON";

function Watermark({ x, h }: { x: number; h: number }) {
  return (
    <text x={x} y={h / 2} transform={`rotate(90 ${x} ${h / 2})`} textAnchor="middle" fontSize="10" fill="#c4cbd4" fontFamily="sans-serif">
      © Aerial Roof Measure — All Rights Reserved
    </text>
  );
}

function Compass({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x},${y})`} fontSize="11" fill="#5b6574" fontFamily="sans-serif">
      <line x1="0" y1="-16" x2="0" y2="16" stroke="#5b6574" />
      <line x1="-16" y1="0" x2="16" y2="0" stroke="#5b6574" />
      <path d="M0 -18 L-4 -9 L4 -9 Z" fill="#c0392b" />
      <text x="0" y="-21" textAnchor="middle" fill="#c0392b" fontWeight="700">N</text>
      <text x="22" y="4" textAnchor="middle">E</text>
      <text x="-22" y="4" textAnchor="middle">W</text>
      <text x="0" y="29" textAnchor="middle">S</text>
    </g>
  );
}

const halo = { paintOrder: "stroke" as const, stroke: "#fff", strokeWidth: 3, strokeLinejoin: "round" as const };

/**
 * Greedy label de-collision: lays out labels in priority order (callers sort
 * the most important first) and drops any whose box would overlap one already
 * placed. Keeps the diagram readable for ANY geometry — dense exports no longer
 * stack numbers on top of each other. Full values always live in the Summary.
 */
type Lbl<T> = { item: T; x: number; y: number; text: string };
function nonOverlapping<T>(items: Lbl<T>[], fontSize: number): Lbl<T>[] {
  const charW = fontSize * 0.58, halfH = fontSize * 0.62 + 1.5;
  const placed: { x: number; y: number; hw: number; hh: number }[] = [];
  const out: Lbl<T>[] = [];
  for (const c of items) {
    const hw = (c.text.length * charW) / 2 + 2;
    const hit = placed.some((p) => Math.abs(p.x - c.x) < p.hw + hw && Math.abs(p.y - c.y) < p.hh + halfH);
    if (hit) continue;
    placed.push({ x: c.x, y: c.y, hw, hh: halfH });
    out.push(c);
  }
  return out;
}

function RealPlan({ geometry, mode }: { geometry: RoofGeometry; mode: PlanMode }) {
  const pts = Object.values(geometry.points);
  if (pts.length < 2) return <SchematicPlan mode={mode} />;

  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const spanX = maxX - minX || 1, spanY = maxY - minY || 1;
  const PAD = 30, VW = 620;
  const scale = (VW - 2 * PAD) / spanX;
  const VH = Math.round(spanY * scale + 2 * PAD);
  const X = (x: number) => PAD + (x - minX) * scale;
  const Y = (y: number) => PAD + (maxY - y) * scale;

  const colored = mode === "length";
  const P = geometry.points;

  return (
    <svg className="rplan" viewBox={`0 0 ${VW} ${VH}`} xmlns="http://www.w3.org/2000/svg">
      <Watermark x={VW - 12} h={VH} />

      {/* edges */}
      <g strokeLinecap="round" strokeLinejoin="round">
        {geometry.lines.map((l) => {
          const a = P[l.a], b = P[l.b];
          if (!a || !b) return null;
          const col = edgeColor(l.type, colored);
          return (
            <line key={l.id} x1={X(a.x)} y1={Y(a.y)} x2={X(b.x)} y2={Y(b.y)}
              stroke={col} strokeWidth={colored ? 2.4 : 1.7}
              strokeDasharray={colored && isFlash(l.type) ? "6 5" : undefined} />
          );
        })}
      </g>

      {/* length labels on meaningful edges — longest first, never overlapping */}
      {mode === "length" && (
        <g fontSize="12.5" fontFamily="sans-serif" textAnchor="middle">
          {nonOverlapping(
            geometry.lines
              .filter((l) => l.length >= 8 && !isFlash(l.type) && P[l.a] && P[l.b])
              .sort((a, b) => b.length - a.length)
              .map((l) => ({ item: l, x: (X(P[l.a].x) + X(P[l.b].x)) / 2, y: (Y(P[l.a].y) + Y(P[l.b].y)) / 2 - 2, text: `${Math.round(l.length)}′` })),
            12.5,
          ).map(({ item: l, x, y, text }) => (
            <text key={l.id} x={x} y={y} fill={edgeColor(l.type, true)} style={halo}>{text}</text>
          ))}
        </g>
      )}

      {/* facet labels (area / pitch) at centroids — largest first, never overlapping */}
      {mode !== "length" && (
        <g fontSize="13.5" fontFamily="sans-serif" textAnchor="middle" fill="#1b1b1b" fontWeight="600">
          {nonOverlapping(
            geometry.faces
              .filter((f) => f.area >= 40 && f.pointIds.some((id) => P[id]))
              .sort((a, b) => b.area - a.area)
              .map((f) => {
                const fp = f.pointIds.map((id) => P[id]).filter(Boolean);
                const cx = fp.reduce((s, p) => s + X(p.x), 0) / fp.length;
                const cy = fp.reduce((s, p) => s + Y(p.y), 0) / fp.length;
                return { item: f, x: cx, y: cy + 4, text: mode === "area" ? String(Math.round(f.area)) : f.pitch };
              }),
            13.5,
          ).map(({ item: f, x, y, text }) => (
            <text key={f.id} x={x} y={y} style={halo}>{text}</text>
          ))}
        </g>
      )}

      <Compass x={VW - 46} y={VH - 42} />
    </svg>
  );
}

/* ------------------------------------------------------- schematic fallback */

function SchematicPlan({ mode }: { mode: PlanMode }) {
  const colored = mode === "length";
  const E = "#1b1b1b";
  const RG = colored ? EDGE.ridge : E, VL = colored ? EDGE.valley : E, RK = colored ? EDGE.rake : E, FL = colored ? EDGE.apron : E;
  return (
    <svg className="rplan" viewBox="0 0 600 470" xmlns="http://www.w3.org/2000/svg">
      <Watermark x={586} h={470} />
      <g fill="none" strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
        <g stroke={E}><rect x="130" y="110" width="330" height="190" /><path d="M255 300 V395 M355 300 V395" /></g>
        <g stroke={RG} strokeWidth="2.6"><line x1="196" y1="205" x2="394" y2="205" /><path d="M130 110 L196 205 M130 300 L196 205 M460 110 L394 205 M460 300 L394 205" /><line x1="305" y1="300" x2="305" y2="430" /></g>
        <g stroke={RK} strokeWidth="2.6"><path d="M255 395 L305 430 L355 395" /></g>
        <g stroke={VL}><path d="M255 300 L305 252 L355 300" /></g>
        <g stroke={FL} strokeDasharray="6 5"><path d="M460 110 V300" /></g>
      </g>
      {mode === "length" && (
        <g fontSize="15" textAnchor="middle" fontFamily="sans-serif">
          <text x="295" y="100" fill="#1b1b1b">31′</text>
          <text x="305" y="199" fill={EDGE.ridge} fontWeight="600">31′</text>
          <text x="246" y="430" fill={EDGE.rake} fontWeight="600">14′</text>
        </g>
      )}
      {mode === "area" && (
        <g fontSize="17" textAnchor="middle" fontFamily="sans-serif" fill="#1b1b1b" fontWeight="600">
          <text x="295" y="165">900</text><text x="165" y="210">520</text><text x="416" y="210">610</text><text x="218" y="262">770</text><text x="305" y="372">387</text>
        </g>
      )}
      {mode === "pitch" && (
        <g fontSize="16" textAnchor="middle" fontFamily="sans-serif" fill="#1b1b1b">
          <text x="295" y="165">10:12</text><text x="166" y="210">10:12</text><text x="415" y="210">10:12</text><text x="305" y="372">4:12</text>
        </g>
      )}
      <Compass x={524} y={408} />
    </svg>
  );
}

export function RoofPlan({ mode, geometry }: { mode: PlanMode; geometry?: RoofGeometry }) {
  return geometry && geometry.lines.length ? <RealPlan geometry={geometry} mode={mode} /> : <SchematicPlan mode={mode} />;
}
