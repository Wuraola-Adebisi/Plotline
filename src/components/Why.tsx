import { count, dayDate } from "../../shared/dates.js";
import { describeDelay, type View } from "../../shared/schedule.js";
import { cn } from "../lib/cn.js";

type Names = { client: string; mine: string };

/** What moved delivery. Both sides read the same facts, with bars sized by the days each one added. */
export default function Why({ view, client, mine }: { view: View } & Names) {
  if (view.delays.length === 0) return <p className="text-ink-soft">Nothing has moved the date so far.</p>;
  const names = { you: mine, client, scope: "Change to the plan" };
  const most = Math.max(1, ...view.delays.map((delay) => Math.abs(delay.moved)));
  return (
    <ul className="space-y-6">
      {view.delays.map((delay) => (
        <li key={delay.key}>
          <div className="flex items-baseline justify-between gap-4">
            <p className="font-bold">{delay.title}</p>
            <p className="flex-none font-bold tabular-nums">{delay.moved === 0 ? "No change" : `${delay.moved > 0 ? "+" : "−"}${count(Math.abs(delay.moved), "day")}`}</p>
          </div>
          <span aria-hidden="true" className="mt-2 block h-2.5 rounded-pill bg-mist"><span className={cn("block h-full rounded-pill", delay.owner === "client" ? "bg-orange" : delay.owner === "you" ? "bg-ink" : "border-2 border-ink bg-paper")} style={{ width: `${(Math.abs(delay.moved) / most) * 100}%` }} /></span>
          <p className="mt-2 text-meta text-ink-soft"><strong className="text-ink">{names[delay.owner]}.</strong> {describeDelay(delay)}{delay.reason ? ` ${delay.reason}.` : ""}</p>
        </li>
      ))}
    </ul>
  );
}

export function MovedLine({ view, client, mine }: { view: View } & Names) {
  if (view.moved === 0) return <>{view.finished ? "Delivered on the agreed date." : "On the agreed date."}</>;
  const part = (days: number, who: string) => (days === 0 ? [] : [days > 0 ? `${count(days, "day")} from ${who}` : `${count(-days, "day")} saved by ${who}`]);
  const parts = [...part(view.movedBy.client, client), ...part(view.movedBy.you, mine), ...part(view.movedBy.scope, "changes to the plan")];
  return <>{count(Math.abs(view.moved), "working day")} {view.moved > 0 ? "after" : "before"} the agreed {dayDate(view.agreed)}: {parts.join(", ")}.</>;
}
