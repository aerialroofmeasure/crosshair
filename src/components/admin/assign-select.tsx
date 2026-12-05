"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AssignOption {
  id: string;
  name: string;
}

export function AssignSelect({
  orderId,
  current,
  employees,
  disabled,
}: {
  orderId: string;
  current: string | null;
  employees: AssignOption[];
  disabled?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState<string>(current ?? "");
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function save(next: string) {
    const prev = value;
    setValue(next);
    setError(null);
    setSaved(false);
    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/assign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, employeeId: next || null }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Couldn't assign.");
        }
        setSaved(true);
        timer.current = setTimeout(() => setSaved(false), 2500);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't assign.");
        setValue(prev);
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <select
          value={value}
          onChange={(e) => save(e.target.value)}
          disabled={pending || disabled}
          aria-label="Assign employee"
          className={cn(
            "btn-adm hover:btn-adm-hover h-10 min-w-[168px] w-full appearance-none rounded-xl pl-4 pr-9 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[color:var(--color-adm-500)]/40 transition",
            (pending || disabled) && "opacity-60 cursor-not-allowed"
          )}
        >
          <option value="" className="text-[color:var(--color-navy-900)]">Assign employee</option>
          {employees.map((e) => (
            <option key={e.id} value={e.id} className="text-[color:var(--color-navy-900)]">
              {e.name}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/80" />
      </div>
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-[color:var(--color-stone)]" />}
      {!pending && saved && <Check className="h-3.5 w-3.5 text-[color:var(--color-copper-600)]" />}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
