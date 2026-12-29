"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check } from "lucide-react";
import { Select, type SelectOption } from "@/components/ui/select";

export interface AssignOption {
  id: string;
  name: string;
}

const UNASSIGN = "__unassign__";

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
  const [seenCurrent, setSeenCurrent] = useState<string | null>(current);
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // Stay in sync with server truth after a refresh (e.g. an admin unassigns and
  // the order drops back to the pool, or another admin reassigns it). Adjust
  // during render rather than in an effect (lint-clean, no cascading renders).
  if (current !== seenCurrent) {
    setSeenCurrent(current);
    setValue(current ?? "");
  }

  function save(choice: string) {
    const next = choice === UNASSIGN ? "" : choice;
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

  const options: SelectOption[] = [
    ...(value ? [{ value: UNASSIGN, label: "Unassigned" }] : []),
    ...employees.map((e) => ({ value: e.id, label: e.name })),
  ];

  return (
    <div className="flex items-center gap-2">
      <Select
        value={value}
        onChange={save}
        options={options}
        placeholder="Assign employee"
        ariaLabel="Assign employee"
        variant="adm"
        disabled={pending || disabled}
      />
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-[color:var(--color-stone)]" />}
      {!pending && saved && <Check className="h-3.5 w-3.5 text-[color:var(--color-copper-600)]" />}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
