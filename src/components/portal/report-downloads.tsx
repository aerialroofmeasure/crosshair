import { Download, FileText } from "lucide-react";
import { FILE_KIND_LABELS, type FileKind } from "@/lib/orders";
import { cn } from "@/lib/utils";

export interface DownloadableFile {
  id: string;
  kind: FileKind;
  file_name: string;
  size_bytes: number | null;
}

/** copper = customer portal (neumorphic), emp = employee portal (outlined amethyst). */
type DownloadAccent = "copper" | "emp";

const CHIP_STYLE: Record<DownloadAccent, string> = {
  copper: "neu-btn hover:neu-btn-hover active:neu-btn-active",
  emp: "btn-emp-outline hover:btn-emp-outline-hover",
};

const DL_ICON: Record<DownloadAccent, string> = {
  copper: "text-[color:var(--color-copper-600)]",
  emp: "text-[color:var(--color-emp-600)]",
};

/** Outlined label-chip tint for the compact variant (mirrors prototype `.dlbtn`). */
const OUTLINE_STYLE: Record<DownloadAccent, string> = {
  copper:
    "border-[1.5px] border-[color:var(--color-copper-500)]/45 text-[color:var(--color-copper-700)] hover:border-[color:var(--color-copper-500)] hover:bg-[color:var(--color-copper-500)]/8",
  emp: "btn-emp-outline hover:btn-emp-outline-hover",
};

function prettySize(bytes: number | null): string | null {
  if (!bytes && bytes !== 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Renders the delivered report files for an order as download links.
 * Each link hits /api/reports/[fileId], which authorizes the caller and
 * redirects to a short-lived signed URL.
 */
export function ReportDownloads({
  files,
  compact = false,
  accent = "copper",
}: {
  files: DownloadableFile[];
  compact?: boolean;
  accent?: DownloadAccent;
}) {
  if (files.length === 0) {
    return (
      <p className="text-xs text-[color:var(--color-stone)] italic">Files are being finalized.</p>
    );
  }

  // Compact: small label-only chips (PDF / ESX) for card footers — mirrors the
  // prototype's `.dlbtn`. The outline tint follows the portal accent.
  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {files.map((f) => (
          <a
            key={f.id}
            href={`/api/reports/${f.id}`}
            className={cn(
              "group inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-[13px] font-semibold transition-all",
              OUTLINE_STYLE[accent]
            )}
          >
            <Download className="h-3.5 w-3.5 transition-transform group-hover:translate-y-0.5" />
            {FILE_KIND_LABELS[f.kind]}
          </a>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {files.map((f) => {
        const size = prettySize(f.size_bytes);
        return (
          <a
            key={f.id}
            href={`/api/reports/${f.id}`}
            className={cn("group inline-flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm transition-all", CHIP_STYLE[accent])}
          >
            <span className="h-8 w-8 rounded-lg bg-[color:var(--color-navy-900)] text-[color:var(--color-copper-300)] flex items-center justify-center flex-shrink-0">
              <FileText className="h-4 w-4" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block truncate font-medium text-[color:var(--color-navy-900)]">{f.file_name}</span>
              <span className="block text-[11px] text-[color:var(--color-stone)]">
                {FILE_KIND_LABELS[f.kind]}
                {size ? ` · ${size}` : ""}
              </span>
            </span>
            <Download className={cn("h-4 w-4 flex-shrink-0 transition-transform group-hover:translate-y-0.5", DL_ICON[accent])} />
          </a>
        );
      })}
    </div>
  );
}
