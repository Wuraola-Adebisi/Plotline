import { useId } from "react";
import { addDays, count, daysBetween, later, shortDate, weekday } from "../../shared/dates.js";
import type { ScheduledStep, View } from "../../shared/schedule.js";
import type { Owner } from "../../shared/types.js";
import { cn } from "../lib/cn.js";
import { useWidth } from "../lib/use-width.js";

type Props = {
  view: View;
  client: string;
  /** Shows progress: finished work is solid and the rest is hollow. */
  today?: string;
  /** Keeps the calendar still while dates change. */
  until?: string;
};

/** Gives overlapping steps their own row. Short steps sit nearest the middle, so the line never crosses itself. */
function rowsFor(items: ScheduledStep[]) {
  const rows = new Map<string, number>();
  const taken: ScheduledStep[][] = [];
  const length = (item: ScheduledStep) => daysBetween(item.start, item.finish);
  for (const item of [...items].sort((a, b) => length(a) - length(b))) {
    let row = taken.findIndex((list) => list.every((other) => other.finish < item.start || other.start > item.finish));
    if (row < 0) row = taken.push([]) - 1;
    taken[row].push(item);
    rows.set(item.step.id, row);
  }
  return { rows, size: Math.max(1, taken.length) };
}

/** One line for the whole project. It runs along your side or the client's, depending on who has the work. */
export default function PlotLine({ view, client, today, until }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const hatch = useId();
  const compact = width < 640;
  const thick = compact ? 9 : 14;
  const core = compact ? 4 : 7;
  const gap = compact ? 46 : 74;
  const between = compact ? 62 : 78;
  const labels = compact ? 26 : 56;

  const first = view.steps.map((item) => item.start).reduce((a, b) => (a < b ? a : b));
  const last = [view.delivery, view.agreed, until ?? view.delivery].reduce(later);
  const scale = Math.max(0, width - 28) / (daysBetween(first, last) + 1);
  const x = (date: string) => 12 + daysBetween(first, date) * scale;
  const end = (date: string) => x(date) + scale;

  const lanes: Record<Owner, ReturnType<typeof rowsFor>> = { you: rowsFor(view.steps.filter((item) => item.step.owner === "you")), client: rowsFor(view.steps.filter((item) => item.step.owner === "client")) };
  const middle = labels + (lanes.you.size - 1) * gap + thick;
  const y = (item: ScheduledStep) => (item.step.owner === "you" ? middle - lanes.you.rows.get(item.step.id)! * gap : middle + between + lanes.client.rows.get(item.step.id)! * gap);
  const rail = middle + between + (lanes.client.size - 1) * gap + labels + 26;
  const byId = new Map(view.steps.map((item) => [item.step.id, item]));
  const round = Math.min(18, scale * 0.95);

  const colour = (owner: Owner) => (owner === "you" ? "stroke-ink" : "stroke-orange");
  const links = view.steps.flatMap((item) => item.step.after.map((id) => {
    const from = byId.get(id)!;
    const [x1, y1, x2, y2] = [end(from.finish), y(from), x(item.start), y(item)];
    const turn = y2 > y1 ? round : -round;
    const straight = y1 === y2;
    // More than a weekend between two steps means finished work is waiting for the other side.
    const waits = x2 - x1 > scale * 3.5;
    const corner = `M ${Math.max(x1, x2) - round} ${y1} Q ${x2} ${y1} ${x2} ${y1 + turn} V ${y2 - turn} Q ${x2} ${y2} ${x2 + round} ${y2}`;
    return { id: `${id}-${item.step.id}`, from, item, straight, waits, x1, x2, y1, y2, d: straight ? `M ${x1} ${y1} H ${x2}` : corner, lead: x2 - round > x1 ? `M ${x1 - 1} ${y1} H ${x2 - round}` : null };
  }));
  const body = (item: ScheduledStep) => {
    const into = links.filter((link) => link.item === item);
    const out = links.filter((link) => link.from === item);
    const a = x(item.start) + (into.length && into.every((link) => !link.straight) ? round : 0);
    const b = end(item.finish) - (out.length && out.every((link) => !link.straight && link.x2 - round < link.x1) ? round : 0);
    return [a, Math.max(a, b)] as const;
  };
  const solid = (item: ScheduledStep) => !today || Boolean(item.step.doneOn);

  // Names stay clear of the next step in their row and of any line that crosses their space.
  const crossings = (item: ScheduledStep) => links.filter((link) => !link.straight && Math.min(link.y1, link.y2) < y(item) + 40 && Math.max(link.y1, link.y2) > y(item) + 20).map((link) => link.x2);
  const names = view.steps.map((item) => {
    const from = x(item.start);
    const owner = item.step.owner;
    const inRow = view.steps.filter((other) => other !== item && y(other) === y(item) && other.start > item.start).map((other) => x(other.start));
    const walls = owner === "client" ? crossings(item) : [];
    const space = Math.min(...inRow, ...walls.filter((wall) => wall > from + 1).map((wall) => wall - thick), width) - from - round - 6;
    const text = item.step.title.length * (compact ? 6.9 : 8.2);
    const fits = compact ? space >= text : space >= Math.min(text, 84);
    // With no room underneath, the name goes beside the step. Near the finish it goes left of the delivery marker.
    const before = from - Math.max(0, ...walls.filter((wall) => wall < from - 1)) - thick * 2.5;
    const beside = !fits && !compact && owner === "client" && before >= 84;
    const tucked = !beside && !compact && owner === "client" && from + round + Math.min(text, 170) > end(view.delivery);
    return { item, room: Math.min(beside ? before : space, 190), shown: fits || beside || tucked, beside, tucked };
  });
  const lates = view.steps.filter((item) => item.late > 0 && item.finish > item.due);
  const finish = view.steps.find((item) => item.finish === view.delivery)!;
  const every = scale < 8 ? 14 : 7;
  const ticks: string[] = [];
  for (let date = addDays(first, (8 - weekday(first)) % 7); date <= last; date = addDays(date, every)) ticks.push(date);
  const [agreedX, nowX] = [end(view.agreed), end(view.delivery)];
  const isMoved = view.agreed !== view.delivery;

  return (
    <div
      ref={ref}
      role="img"
      aria-label={`The plan as a line between you and ${client}. ${view.steps.map((item, index) => `${index + 1}, ${item.step.title}, ${item.step.owner === "you" ? "you" : client}, until ${shortDate(item.finish)}${item.late > 0 ? `, ${count(item.late, "working day")} late` : ""}`).join(". ")}. Delivery ${shortDate(view.delivery)}.`}
      className="relative w-full"
      style={{ height: rail + (compact ? 58 : 40) }}
    >
      {width > 0 && (
        <>
          <svg width={width} height={rail + 30} className="absolute inset-0 overflow-visible" fill="none" aria-hidden="true">
            <defs>
              <pattern id={hatch} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" className="fill-orange" /><rect width="3" height="9" className="fill-ink" /></pattern>
              <pattern id={`${hatch}-you`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" className="fill-ink" /><rect width="3" height="9" className="fill-paper" /></pattern>
            </defs>

            <path d={`M 0 ${middle + between / 2} H ${width}`} className="stroke-line" strokeDasharray="2 6" />
            <path d={`M ${nowX} ${y(finish)} V ${rail}`} className="stroke-ink" strokeWidth="1.5" strokeDasharray="2 5" />
            {today && today > first && today <= last && <path d={`M ${x(today) + scale / 2} 0 V ${rail}`} className="stroke-ink" strokeWidth="1.5" />}

            {links.map((link) => link.lead && <path key={link.id} d={link.lead} className={link.waits ? "stroke-ink-soft" : colour(link.from.step.owner)} strokeWidth={link.waits ? 3 : thick} strokeDasharray={link.waits ? "1 8" : undefined} strokeLinecap={link.waits ? "round" : "butt"} />)}
            {links.map((link) => <path key={link.id} d={link.d} className={colour(link.item.step.owner)} strokeWidth={thick} />)}
            {view.steps.map((item) => {
              const [a, b] = body(item);
              return <path key={item.step.id} d={`M ${a - 0.5} ${y(item)} H ${b + 0.5}`} className={colour(item.step.owner)} strokeWidth={thick} />;
            })}
            {/* Hollow where the work is still to come. */}
            {links.map((link) => link.lead && !link.waits && !solid(link.from) && <path key={link.id} d={link.lead} className="stroke-paper" strokeWidth={core} />)}
            {links.map((link) => !solid(link.from) && <path key={link.id} d={link.d} className="stroke-paper" strokeWidth={core} />)}
            {view.steps.map((item) => {
              const [a, b] = body(item);
              return !solid(item) && <path key={item.step.id} d={`M ${a - 1} ${y(item)} H ${b + 1}`} className="stroke-paper" strokeWidth={core} />;
            })}
            {lates.map((item) => {
              const a = Math.max(x(item.start), end(item.due));
              const b = body(item)[1];
              return b > a && <rect key={item.step.id} x={a} y={y(item) - 13} width={b - a} height={26} rx={Math.min(13, (b - a) / 2)} fill={`url(#${item.step.owner === "you" ? `${hatch}-you` : hatch})`} />;
            })}
            <circle cx={x(first)} cy={y(view.steps[0])} r={compact ? 7 : 9} className="fill-paper stroke-ink" strokeWidth={compact ? 4 : 5} />
            <circle cx={nowX} cy={y(finish)} r={compact ? 8 : 12} className="fill-orange stroke-ink" strokeWidth={compact ? 4 : 5} />

            <path d={`M 0 ${rail} H ${width}`} className="stroke-line" strokeWidth="2" />
            {ticks.map((date) => <path key={date} d={`M ${x(date)} ${rail - 4} V ${rail + 4}`} className="stroke-ink-soft" strokeWidth="1.5" />)}
            {isMoved && <path d={`M ${agreedX} ${rail} H ${nowX}`} className="stroke-orange" strokeWidth="6" />}
            {isMoved && <circle cx={agreedX} cy={rail} r="6" className="fill-paper stroke-ink" strokeWidth="3" />}
            <circle cx={nowX} cy={rail} r="7" className="fill-ink" />
          </svg>

          <div aria-hidden="true">
            {names.map(({ item, room, shown, beside, tucked }) => {
              if (!shown) return null;
              const mine = item.step.owner === "you";
              const place = beside ? { right: width - x(item.start) + thick, width: room, top: y(item) - 24, height: 48, textAlign: "right" as const }
                : tucked ? { right: width - nowX + 12, width: 170, top: y(item) + thick + 4, textAlign: "right" as const }
                : { left: x(item.start) + (item === view.steps[0] ? 0 : round * 0.6), width: room, height: labels - 8, top: mine ? y(item) - thick - labels + 10 : y(item) + thick + 4 };
              return <span key={item.step.id} className={cn("absolute flex flex-col text-meta leading-tight", beside ? "justify-center" : mine ? "justify-end" : "justify-start")} style={place}><strong className={cn("font-semibold", compact ? "text-[0.8125rem] whitespace-nowrap" : "line-clamp-2")}>{item.step.title}</strong></span>;
            })}
            {today && today > first && today <= last && <span className={cn("absolute -top-1 bg-paper text-meta font-semibold", x(today) > width - 70 ? "pr-2" : "pl-2")} style={x(today) > width - 70 ? { right: width - x(today) - scale / 2 + 1 } : { left: x(today) + scale / 2 + 1 }}>Today</span>}
            {lates.map((item) => {
              const a = Math.max(x(item.start), end(item.due));
              const room = body(item)[1] - a;
              return room > 30 && <span key={item.step.id} className="absolute -translate-x-1/2 -translate-y-1/2 rounded-pill bg-paper px-2 text-meta leading-5 font-bold whitespace-nowrap" style={{ left: a + room / 2, top: y(item) }}>{room > 118 ? `${count(item.late, "day")} late` : `+${item.late}`}</span>;
            })}
            {ticks.map((date) => {
              const at = x(date);
              const near = Math.abs(at - (isMoved ? agreedX : nowX)) < 70 || Math.abs(at - nowX) < 70 || (at > agreedX && at < nowX) || at > width - 40;
              return !near && <span key={date} className="absolute text-[0.8125rem] text-ink-soft" style={{ left: at, top: rail + 8, transform: at < 24 ? undefined : "translateX(-50%)" }}>{shortDate(date)}</span>;
            })}
            {isMoved && <span className="absolute text-meta whitespace-nowrap text-ink-soft line-through" style={{ right: width - agreedX - 6, top: rail + 9 }}>{shortDate(view.agreed)}</span>}
            <span className="absolute text-meta font-bold whitespace-nowrap" style={compact || nowX > width - 90 || !isMoved || nowX - agreedX < 60 ? { right: Math.max(0, width - nowX - 20), top: rail + (compact && isMoved ? 30 : 9), ...(isMoved && !compact && nowX - agreedX < 110 ? { right: undefined, left: Math.min(nowX - 14, width - 62) } : {}) } : { left: nowX - 24, top: rail + 9 }}>{shortDate(view.delivery)}</span>
          </div>
        </>
      )}
    </div>
  );
}

export function LineKey({ client, progress }: { client: string; progress?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-1 text-meta">
      <li className="flex items-center gap-2"><span className="h-3 w-8 rounded-pill bg-ink" />With you</li>
      <li className="flex items-center gap-2"><span className="h-3 w-8 rounded-pill bg-orange" />With {client}</li>
      {progress && <li className="flex items-center gap-2"><span className="h-3 w-8 rounded-pill border-[3px] border-ink" />Still to come</li>}
    </ul>
  );
}
