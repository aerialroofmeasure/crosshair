/**
 * Self-contained CSS for the report document. Lives as a string so it can be
 * (a) injected into the live preview via <style>, and (b) embedded verbatim
 * into the standalone printable tab (see buildPrintableHtml). Everything is
 * scoped under `.report-root`; pages scale with container queries (cqw).
 */
export const REPORT_CSS = String.raw`
.report-root{
  --navy:#0B1E3A; --copper:#C9892F; --copper2:#9a6a22; --cream:#FAF7F2;
  --e:#1b1b1b; --rg:#c0392b; --vl:#2563eb; --rk:#1e8449; --fl:#e07b1a; --pp:#8a94a0;
  --ink:#1b2838;
  display:flex; flex-direction:column; gap:22px; color:var(--ink);
  font-family:var(--font-sans, "Inter", system-ui, sans-serif);
  /* Force the navy bars, section bands, table headers and cream boxes to
     render when "Save as PDF" / print — otherwise Chrome drops background
     fills and the header "blends" into white. Inherited by all children. */
  -webkit-print-color-adjust:exact; print-color-adjust:exact;
}
.report-root *{box-sizing:border-box}
.report-page{
  position:relative; width:100%; aspect-ratio:8.5/11; background:#fff; color:var(--ink);
  overflow:hidden; container-type:inline-size; border:1px solid rgba(0,0,0,.14);
  box-shadow:0 16px 40px -20px rgba(0,0,0,.45);
}
.report-page img{display:block}

/* ---- brand header ---- */
.rhd{display:flex;justify-content:space-between;align-items:center;padding:3.8cqw 5cqw 2.8cqw;gap:3cqw}
.rlogo{width:36cqw;flex:none}
.rlogo.lg{width:36cqw}
.rlogo svg{display:block}
.rhmeta{text-align:right;font:400 1.75cqw/1.5 var(--font-sans);color:#5a6b7e}
.rhmeta .t{font:700 2.1cqw/1.2 var(--font-sans);color:var(--navy);letter-spacing:.02em}
.rtype{font:700 1.5cqw/1.2 var(--font-sans);letter-spacing:.14em;text-transform:uppercase;color:var(--copper2);margin-bottom:.4cqw}
.rtype.lg{font-size:1.9cqw;letter-spacing:.16em;margin-bottom:.6cqw}

.rabar{background:var(--navy);color:#fff;display:flex;justify-content:space-between;align-items:center;padding:1.8cqw 5cqw;font:400 2.15cqw/1 var(--font-sans);gap:3cqw}
.rabar .r{font-weight:700;white-space:nowrap}
.rband{padding:2.1cqw 5cqw;font:600 4cqw/1 var(--font-serif, "Fraunces", Georgia, serif);color:var(--navy);letter-spacing:.005em;background:#e9eef4}
.rbody{padding:3cqw 5cqw 0}

.rfoot{position:absolute;left:5cqw;right:5cqw;bottom:2.4cqw}
.rfoot .rule{height:2px;background:var(--navy);opacity:.85;margin-bottom:1.2cqw}
.rfoot .fine{font:400 1.3cqw/1.35 var(--font-sans);color:#8a94a0;text-align:center}
.rfoot .pn{position:absolute;right:0;top:2.6cqw;font:600 1.9cqw/1 var(--font-sans);color:var(--navy)}

/* ---- photos ---- */
/* contain (not cover) so uploaded photos are never cropped — the whole image
   shows, matted on a soft neutral when its ratio differs from the slot. */
.rimg{width:100%;height:100%;object-fit:contain}
.ribox{overflow:hidden;background:#f1f4f7;border:1px solid #d3d9e0;position:relative}
.ribox .ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:.6cqw;color:#9aa7b4;font:600 1.9cqw/1.2 var(--font-sans);text-align:center;padding:2cqw}
.robl{display:grid;grid-template-columns:1fr 1fr;gap:2.6cqw 3cqw;padding:1cqw 0}
.rcell .rcap2{text-align:center;font:600 2cqw/1 var(--font-sans);color:#44586c;margin-bottom:1cqw}
.rcell .ribox{aspect-ratio:4/3}
.rlead{font:400 2.1cqw/1.4 var(--font-sans);color:#5a6b7e;padding:0 0 1.6cqw;margin:0}

/* ---- tables ---- */
table.rt{width:100%;border-collapse:collapse;font:400 2cqw/1.25 var(--font-sans)}
table.rt th,table.rt td{padding:1.15cqw 1.6cqw;text-align:right}
table.rt th:first-child,table.rt td:first-child{text-align:left}
table.rt thead th{background:var(--navy);color:#fff;font-weight:700;font-size:1.9cqw}
table.rt tbody tr:nth-child(even){background:#f4f6f9}
table.rt tbody td{border-bottom:1px solid #e9edf2}
table.rt td b{color:var(--navy)}
.rsubt{font:700 2.4cqw/1 var(--font-serif, "Fraunces", Georgia, serif);color:var(--navy);margin:3cqw 0 1.4cqw}

/* compact rhythm for the dense Summary page */
.sumpg{padding-top:2.2cqw}
.sumpg table.rt{font-size:1.85cqw}
.sumpg table.rt th,.sumpg table.rt td{padding:.66cqw 1.5cqw}
.sumpg table.rt thead th{font-size:1.75cqw}
.sumpg .rsubt{font-size:2.1cqw;margin:1.8cqw 0 .9cqw}

/* ---- legend ---- */
.rlegend{display:grid;grid-template-columns:repeat(4,1fr);gap:.5cqw 3cqw;padding:2.4cqw 0 1cqw}
.rlegend .h{grid-column:1/-1;font:700 1.9cqw/1 var(--font-sans);color:#5a6b7e;margin-bottom:.3cqw}
.rli{font:600 2cqw/1.5 var(--font-sans)}.rli .k{color:#5a6b7e;font-weight:400}

/* ---- cover blocks ---- */
.rgrid2{display:grid;grid-template-columns:1fr 1fr;gap:4cqw;padding-top:3cqw}
.rmrow{display:flex;justify-content:space-between;font:400 2.05cqw/1.9 var(--font-sans);border-bottom:1px solid #eceff3}
.rmrow .k{color:#5a6b7e}.rmrow b{color:var(--navy)}
.rtoc{display:flex;align-items:baseline;gap:1.2cqw;font:400 2.05cqw/2 var(--font-sans)}
.rtoc .d{flex:1;border-bottom:1px dotted #b7bfc9;transform:translateY(-.5cqw)}
.rprepared{background:var(--cream);border:1px solid #ece3d2;padding:2.2cqw 2.4cqw}
.rprepared h4{margin:0 0 1.2cqw;font:700 2.4cqw/1 var(--font-sans);color:var(--copper2);letter-spacing:.02em}
.rprepared .g{display:grid;grid-template-columns:auto 1fr;gap:.4cqw 1.8cqw;font:400 1.95cqw/1.35 var(--font-sans)}
.rprepared .g .k{color:#7a8798}
.rbandmini{font:700 2.6cqw/1 var(--font-sans);letter-spacing:.08em;color:var(--navy);padding:1.5cqw 1.8cqw;background:#e9eef4}
.rbadge{display:flex;align-items:center;gap:1.4cqw;margin-top:2.4cqw}
.rbadge .seal{width:6.4cqw;height:6.4cqw;flex:none}
.rbadge .bt{font:400 2.4cqw/1.1 var(--font-serif, "Fraunces", Georgia, serif);color:var(--navy)}
.rbadge .bs{font:400 1.5cqw/1 var(--font-sans);color:#8a94a0}
.rclaim{margin-top:2.2cqw;font:400 1.85cqw/1.5 var(--font-sans);color:#5a6b7e}
.rclaim b{color:var(--navy)}

.rplan{width:100%;display:block}
.rdiagbox{border:1px solid #e3e7ec;padding:1.4cqw;margin-top:1cqw}
.rcap{font:400 1.7cqw/1.3 var(--font-sans);color:#7a8798;text-align:center;margin-top:1.2cqw}
.rnote{font:400 1.65cqw/1.4 var(--font-sans);color:#5a6b7e;text-decoration:underline;text-underline-offset:2px;margin:1.6cqw 0 0}
.rsplit{display:flex;gap:4cqw;align-items:flex-start;margin-top:.5cqw}

@media print{
  .report-root{gap:0}
  .report-root .report-page{box-shadow:none;border:0;break-after:page;page-break-after:always}
  .report-root .report-page:last-child{break-after:auto;page-break-after:auto}
}
`;

/** Extra rules that give the standalone print tab true Letter pages. */
export const PRINT_PAGE_CSS = String.raw`
@page{size:letter;margin:0}
html,body{margin:0;padding:0;background:#fff}
.report-root{gap:0}
.report-root .report-page{width:8.5in;height:11in;box-shadow:none;border:0;break-after:page;page-break-after:always}
.report-root .report-page:last-child{break-after:auto;page-break-after:auto}
`;

/**
 * Build a complete, self-contained HTML document for the report from the live
 * report's innerHTML. Photos must already be data URLs so they survive in the
 * new document. Fonts are loaded fresh and the --font-* vars are set so the
 * brand lockup renders in Fraunces.
 *
 * mode "iframe" (default): bare document meant to be loaded into a hidden
 *   iframe; the parent triggers printing, so there is no toolbar or auto-print.
 * mode "tab": standalone viewable page with a Print button and auto-print.
 */
export function buildPrintableHtml(reportInnerHtml: string, title: string, mode: "iframe" | "tab" = "iframe"): string {
  const tabChrome = mode === "tab";
  const toolbar = tabChrome
    ? `<div class="toolbar"><button onclick="window.print()">Save as PDF / Print</button></div>`
    : "";
  const autoPrint = tabChrome
    ? `<script>window.addEventListener('load',function(){setTimeout(function(){window.print()},500)})<\/script>`
    : "";
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"/>
<style>
:root{--font-inter:'Inter';--font-fraunces:'Fraunces';--font-sans:'Inter',system-ui,sans-serif;--font-serif:'Fraunces',Georgia,serif}
body{background:#eef1f5;display:flex;justify-content:center;padding:16px}
.report-root{max-width:8.5in;width:100%}
${REPORT_CSS}
@media screen{.report-root .report-page{margin:0 auto 16px}}
${PRINT_PAGE_CSS}
.toolbar{position:fixed;top:12px;right:12px;z-index:10;font-family:var(--font-sans)}
.toolbar button{background:#0B1E3A;color:#fff;border:0;border-radius:8px;padding:10px 16px;font:600 14px/1 var(--font-sans);cursor:pointer;box-shadow:0 6px 18px -6px rgba(0,0,0,.5)}
@media print{.toolbar{display:none}body{padding:0;background:#fff;display:block}.report-root{max-width:none}}
</style></head>
<body>
${toolbar}
<div class="report-root">${reportInnerHtml}</div>
${autoPrint}
</body></html>`;
}
