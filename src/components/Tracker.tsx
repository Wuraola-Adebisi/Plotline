import { Check } from "lucide-react";
import type { ReactNode } from "react";
import type { ScheduledStep } from "../../shared/schedule.js";
import { cn } from "../lib/cn.js";

/** The plan as a list with the line running down the side, like tracking a parcel. */
export function TrackerRow({ item, last, children }: { item: ScheduledStep; last: boolean; children: ReactNode }) {
  const { step, state } = item;
  const active = state === "now" || state === "late";
  const client = step.owner === "client";
  return (
    <li className="relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-4 pb-7 last:pb-0">
      {!last && <span aria-hidden="true" className={cn("absolute top-5 bottom-[-0.75rem] left-[1.125rem] -translate-x-1/2", step.doneOn ? cn("w-2", client ? "bg-orange" : "bg-ink") : "w-0 border-l-[3px] border-dotted border-ink-soft")} />}
      <span aria-hidden="true" className={cn("relative z-[1] grid size-9 place-items-center rounded-pill", step.doneOn ? (client ? "bg-orange text-ink" : "bg-ink text-paper") : active ? cn("border-[6px] bg-paper", client ? "border-orange" : "border-ink") : "border-2 border-ink-soft bg-paper")}>
        {step.doneOn && <Check size={18} strokeWidth={3} />}
      </span>
      <div className="min-w-0 pt-1">{children}</div>
    </li>
  );
}
