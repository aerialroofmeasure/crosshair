"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check } from "lucide-react";
import { Select, type SelectOption } from "@/components/ui/select";
import { statusToneClasses } from "@/components/portal/status-pill";
import { STATUS_LABELS, type OrderStatus } from "@/lib/orders";
import { cn } from "@/lib/utils";

const OPTIONS: SelectOption[] = (
  ["pending_payment", "paid", "in_progress", "delivered", "cancelled"] as OrderStatus[]
).map((s) => ({ value: s, label: STATUS_LABELS[s] }));

export function StatusSelect({
  orderId,
  current,
  size = "sm",
}: {
  orderId: string;
  current: OrderStatus;
  /** "lg" = a slightly larger pill, used when the status is the only control. */
  size?: "sm" | "lg";
}) {
  const router = useRouter();
  const [value, setValue] = useState<OrderStatus>(current);
  const [seenCurrent, setSeenCurrent] = useState<OrderStatus>(current);
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // Keep the pill in sync with server truth after a router.refresh() (e.g. an
  // assignment flips the order to "In progress"). React's recommended way to
  // reset derived state when a prop changes is to adjust it during render —
  // doing this in an effect trips react-hooks/set-state-in-effect and cascades.
  if (current !== seenCurrent) {
    setSeenCurrent(current);
    setValue(current);
  }

  async function save(next: OrderStatus) {
    setValue(next);
    setError(null);
    setSaved(false);
    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/order-status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: orderId, status: next }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Couldn't update.");
        }
        setSaved(true);
        timer.current = setTimeout(() => setSaved(false), 2500);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't update.");
        setValue(current); // revert
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      {/* The status pill IS the control: it shows the current status and, on
          click, opens the menu to change it — one datapoint, not two. */}
      <Select
        value={value}
        onChange={(v) => save(v as OrderStatus)}
        options={OPTIONS}
        ariaLabel="Order status — click to change"
        variant="pill"
        leadingDot
        triggerLabel={STATUS_LABELS[value]}
        className={cn(
          statusToneClasses(value),
          size === "lg" && "px-4 py-1.5 text-sm gap-2",
          pending && "animate-pulse"
        )}
        disabled={pending}
        invalid={!!error}
      />
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-[color:var(--color-stone)]" />}
      {!pending && saved && <Check className="h-3.5 w-3.5 text-[color:var(--color-copper-600)]" />}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
