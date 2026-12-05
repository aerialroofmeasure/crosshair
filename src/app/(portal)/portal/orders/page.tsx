import { ArrowRight, FolderOpen, FilePlus, Clock, MapPin, Link2, ExternalLink } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/portal/page-header";
import { EmptyCard } from "@/components/portal/empty-card";
import { StatusPill } from "@/components/portal/status-pill";
import { ReportDownloads, type DownloadableFile } from "@/components/portal/report-downloads";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatRef, formatLabelShort, speedLabelShort, type OrderStatus, type FileKind } from "@/lib/orders";
import { cn } from "@/lib/utils";

export const metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

interface OrderRow {
  id: string;
  order_number: number;
  service_name: string;
  format: string;
  speed: string;
  status: OrderStatus;
  location_mode: "type" | "link";
  street: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  maps_link: string | null;
  total_cents: number;
  created_at: string;
  completed_at: string | null;
}

export default async function OrdersPage() {
  let orders: OrderRow[] = [];
  const filesByOrder = new Map<string, DownloadableFile[]>();

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      const { data, error } = await supabase
        .from("orders")
        .select(
          "id, order_number, service_name, format, speed, status, location_mode, street, city, state, zip, maps_link, total_cents, created_at, completed_at"
        )
        .eq("user_id", userData.user.id)
        .order("created_at", { ascending: false });
      if (!error && data) orders = data as OrderRow[];

      // Pull the delivered files (RLS lets a customer read their own).
      const deliveredIds = orders.filter((o) => o.status === "delivered").map((o) => o.id);
      if (deliveredIds.length > 0) {
        const { data: files } = await supabase
          .from("order_files")
          .select("id, order_id, kind, file_name, size_bytes")
          .in("order_id", deliveredIds);
        for (const f of (files ?? []) as (DownloadableFile & { order_id: string; kind: FileKind })[]) {
          const arr = filesByOrder.get(f.order_id) ?? [];
          arr.push(f);
          filesByOrder.set(f.order_id, arr);
        }
      }
    }
  } catch {
    // Supabase not configured — render empty state
  }

  const pending = orders.filter((o) => o.status !== "delivered" && o.status !== "cancelled");
  const completed = orders.filter((o) => o.status === "delivered");
  const cancelled = orders.filter((o) => o.status === "cancelled");

  return (
    <div>
      <PageHeader
        eyebrow="Orders"
        title="All your orders"
        description="Track what's in progress and download your finished reports."
        action={
          <ButtonLink href="/portal/orders/new" size="md" variant="secondary">
            <FilePlus className="h-4 w-4" />
            New order
          </ButtonLink>
        }
      />

      {orders.length === 0 ? (
        <div className="mt-10">
          <EmptyCard
            icon={<FolderOpen className="h-6 w-6" />}
            title="No orders yet"
            description="When you place an order it'll show up here with live status, delivery ETAs and download links the moment it ships."
            action={
              <ButtonLink href="/portal/orders/new" size="md">
                <FilePlus className="h-4 w-4" />
                Start your first order
                <ArrowRight className="h-4 w-4" />
              </ButtonLink>
            }
          />
        </div>
      ) : (
        <div className="mt-10 grid gap-4">
          {[...pending, ...completed, ...cancelled].map((o) => (
            <CustomerOrderCard key={o.id} order={o} files={filesByOrder.get(o.id) ?? []} />
          ))}
        </div>
      )}
    </div>
  );
}

function addressLine(o: OrderRow) {
  return [o.street, o.city, o.state, o.zip].filter(Boolean).join(", ") || "—";
}

/** Left accent stripe per status — mirrors the staff order cards. */
function stripeFor(status: OrderStatus): string {
  switch (status) {
    case "in_progress":
      return "bg-gradient-to-b from-[color:var(--color-copper-400)] to-[color:var(--color-copper-600)]";
    case "delivered":
      return "bg-gradient-to-b from-[color:var(--color-copper-400)] to-[color:var(--color-copper-600)]";
    case "cancelled":
      return "bg-gradient-to-b from-red-400 to-red-600";
    case "paid":
      return "bg-gradient-to-b from-[color:var(--color-copper-400)] to-[color:var(--color-copper-600)]";
    default:
      return "bg-gradient-to-b from-[color:var(--color-stone)] to-[color:var(--color-charcoal)]";
  }
}

/** Compact customer order card — mirrors the prototype's `custOrderCard`. */
function CustomerOrderCard({ order: o, files }: { order: OrderRow; files: DownloadableFile[] }) {
  const dateLine =
    o.status === "delivered" && o.completed_at
      ? `Delivered ${new Date(o.completed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : `Placed ${new Date(o.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;

  return (
    <div className="relative neu-card p-5 pl-6 overflow-hidden transition-transform hover:-translate-y-0.5">
      <span aria-hidden className={cn("absolute left-0 top-5 bottom-5 w-1 rounded-r-full", stripeFor(o.status))} />
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="font-numeric font-semibold text-sm text-[color:var(--color-navy-900)]">{formatRef(o.order_number)}</span>
            <StatusPill status={o.status} />
          </div>
          <div className="mt-2.5 text-[15px] font-medium text-[color:var(--color-navy-900)]">{o.service_name}</div>
          <div className="mt-1 flex items-start gap-1.5 text-xs text-[color:var(--color-charcoal)]">
            {o.location_mode === "link" ? (
              <Link2 className="h-3.5 w-3.5 mt-0.5 text-[color:var(--color-stone)] flex-shrink-0" />
            ) : (
              <MapPin className="h-3.5 w-3.5 mt-0.5 text-[color:var(--color-stone)] flex-shrink-0" />
            )}
            <span className="min-w-0">
              {o.location_mode === "link" ? (
                <a href={o.maps_link ?? "#"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[color:var(--color-copper-700)] hover:underline">
                  Open map link <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                addressLine(o)
              )}
            </span>
          </div>
          <div className="mt-1 text-xs text-[color:var(--color-stone)]">
            {formatLabelShort(o.format)} · {speedLabelShort(o.speed)}
          </div>
        </div>
        <div className="font-numeric font-bold text-lg text-[color:var(--color-navy-900)] flex-shrink-0">
          ${(o.total_cents / 100).toFixed(0)}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[color:var(--color-border-soft)]">
        <span className="inline-flex items-center gap-1.5 text-xs text-[color:var(--color-stone)]">
          <Clock className="h-3 w-3" />
          {dateLine}
        </span>
        {o.status === "delivered" ? (
          <ReportDownloads files={files} compact accent="copper" />
        ) : o.status === "cancelled" ? null : (
          <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold bg-[color:var(--color-copper-500)]/14 text-[color:var(--color-copper-700)] border border-[color:var(--color-copper-500)]/30">
            <Clock className="h-3 w-3" />
            Preparing
          </span>
        )}
      </div>
    </div>
  );
}
