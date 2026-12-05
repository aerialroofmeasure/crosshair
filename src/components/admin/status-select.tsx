"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check, ChevronDown } from "lucide-react";
import { STATUS_LABELS, type OrderStatus } from "@/lib/orders";
import { cn } from "@/lib/utils";

const OPTIONS: OrderStatus[] = ["pending_payment", "paid", "in_progress", "delivered", "cancelled"];

export function StatusSelect({ orderId, current }: { orderId: string; current: OrderStatus }) {
  const router = useRouter();
  const [value, setValue] = useState<OrderStatus>(current);
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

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
      <div className="relative">
        <select
          value={value}
          onChange={(e) => save(e.target.value as OrderStatus)}
          disabled={pending}
          aria-label="Set order status"
          className={cn(
            "neu-btn hover:neu-btn-hover h-10 min-w-[168px] w-full appearance-none rounded-xl pl-4 pr-9 text-sm text-[color:var(--color-navy-900)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-copper-500)]/30 transition",
            error && "ring-2 ring-red-300",
            pending && "opacity-60 cursor-not-allowed"
          )}
        >
          {OPTIONS.map((o) => (
            <option key={o} value={o}>
              {STATUS_LABELS[o]}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--color-stone)]" />
      </div>
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-[color:var(--color-stone)]" />}
      {!pending && saved && <Check className="h-3.5 w-3.5 text-[color:var(--color-copper-600)]" />}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
