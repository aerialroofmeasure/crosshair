"use client";

export function ReportPrintButton({ label = "Download / Print (Save as PDF)" }: { label?: string }) {
  return (
    <button
      onClick={() => window.print()}
      className="rounded-lg bg-copper-500 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-copper-600"
    >
      {label}
    </button>
  );
}
