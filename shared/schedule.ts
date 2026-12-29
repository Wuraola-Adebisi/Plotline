import { addWorkdays, later, workdayFrom, workdaysBetween, type Calendar } from "./dates.js";
import type { Owner, Project, Step } from "./types.js";

export type StepState = "done" | "late" | "now" | "next";

export type ScheduledStep = {
  step: Step;
  start: string;
  /** Where it finishes now, counting real dates and today's lateness. */
  finish: string;
  /** Where it would finish if it took the planned number of days from its start. */
  due: string;
  /** Working days past due. Negative when it came in early. */
  late: number;
  state: StepState;
  /** Working days it can still slip before delivery moves. Only open steps have it. */
  slack: number | null;
};

export type Delay = {
  key: string;
  owner: Owner | "scope";
  title: string;
  reason: string | null;
  /** How late the step itself was. Null for a change to the plan. */
  late: number | null;
  /** How far it moved the delivery date, in working days. */
  moved: number;
  open: boolean;
  /** The client says it is sent and it has not been accepted yet. */
  sent: boolean;
};

export type View = {
  steps: ScheduledStep[];
  delivery: string;
  /** The date the client agreed to, or the plan's own date before anyone agreed. */
  agreed: string;
  moved: number;
  movedBy: Record<Owner | "scope", number>;
  delays: Delay[];
  finished: boolean;
};

type Plan = Pick<Project, "startDate" | "daysOff" | "steps">;
type Placed = { start: string; finish: string; due: string };

/** Steps in `real` use what happened. The rest take their planned length after whatever comes before them. */
function place(plan: Plan, off: Calendar, today: string, real: ReadonlySet<string>, forced?: { id: string; finish: string }) {
  const placed = new Map<string, Placed>();
  const first = workdayFrom(plan.startDate, off);
  for (const step of plan.steps) {
    const before = step.after.flatMap((id) => placed.get(id)?.finish ?? []);
    const start = before.length ? addWorkdays(before.reduce(later), 1, off) : first;
    const due = addWorkdays(start, step.days - 1, off);
    let finish = due;
    if (forced?.id === step.id) finish = forced.finish;
    else if (real.has(step.id)) {
      // Work the client has sent stops their clock, even before it is accepted.
      // Anything else that is open cannot finish before today, whatever was promised.
      finish = step.doneOn ?? step.sentOn ?? later(step.expectedOn ?? due, today);
    }
    placed.set(step.id, { start: start < finish ? start : finish, finish, due });
  }
  return placed;
}

const lastFinish = (placed: Map<string, Placed>) => [...placed.values()].map((item) => item.finish).reduce(later);

export function plannedDelivery(plan: Plan) {
  return lastFinish(place(plan, new Set(plan.daysOff), plan.startDate, new Set()));
}

/**
 * Places every step on the calendar and explains why delivery moved.
 *
 * Lateness is added one step at a time, in the order things finished, and each
 * step is charged only with the days it moved delivery itself. The parts always
 * add up to the whole, and nobody is blamed for a delay they inherited.
 */
export function viewProject(project: Project, today: string): View {
  const off = new Set(project.daysOff);
  const all = new Set(project.steps.map((step) => step.id));
  const placed = place(project, off, today, all);
  const delivery = lastFinish(placed);

  const steps = project.steps.map((step): ScheduledStep => {
    const spot = placed.get(step.id)!;
    const late = workdaysBetween(spot.due, spot.finish, off);
    const waiting = step.after.some((id) => !project.steps.find((item) => item.id === id)?.doneOn);
    const state: StepState = step.doneOn ? "done" : waiting ? "next" : late > 0 ? "late" : "now";
    let slack: number | null = null;
    if (!step.doneOn) {
      slack = 0;
      while (slack < 20 && lastFinish(place(project, off, today, all, { id: step.id, finish: addWorkdays(spot.finish, slack + 1, off) })) <= delivery) slack += 1;
    }
    return { step, ...spot, late, state, slack };
  });

  const order = steps
    .filter((item) => item.step.doneOn || item.step.expectedOn || item.step.sentOn || item.finish !== item.due)
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (a.item.finish < b.item.finish ? -1 : a.item.finish > b.item.finish ? 1 : a.index - b.index));

  const applied = new Set<string>();
  let before = lastFinish(place(project, off, today, applied));
  const delays: Delay[] = project.changes.map((change, index) => ({ key: `change-${index}`, owner: "scope", title: change.reason, reason: null, late: null, moved: change.days, open: false, sent: false }));
  const agreed = project.agreed?.delivery ?? before;
  for (const { item } of order) {
    applied.add(item.step.id);
    const now = place(project, off, today, applied);
    const after = lastFinish(now);
    const moved = workdaysBetween(before, after, off);
    before = after;
    const spot = now.get(item.step.id)!;
    const late = workdaysBetween(spot.due, spot.finish, off);
    if (moved !== 0 || late > 0) delays.push({ key: item.step.id, owner: item.step.owner, title: item.step.title, reason: item.step.reason, late, moved, open: !item.step.doneOn, sent: Boolean(item.step.sentOn) && !item.step.doneOn });
  }

  const movedBy = { you: 0, client: 0, scope: 0 };
  for (const delay of delays) movedBy[delay.owner] += delay.moved;
  return { steps, delivery, agreed, moved: workdaysBetween(agreed, delivery, off), movedBy, delays, finished: project.steps.every((step) => step.doneOn) };
}

/** What delivery becomes if an open step arrives on a given date. */
export function deliveryIf(project: Project, today: string, stepId: string, date: string) {
  return viewProject({ ...project, steps: project.steps.map((step) => (step.id === stepId ? { ...step, expectedOn: date, sentOn: null } : step)) }, today).delivery;
}

export const LIMITS = { steps: 60, days: 120, proposal: 100_000 } as const;

/** Returns what is wrong with a plan, or null when it can be used. */
export function checkPlan(plan: Plan): string | null {
  if (plan.steps.length === 0) return "Add at least one step.";
  if (plan.steps.length > LIMITS.steps) return `A project holds up to ${LIMITS.steps} steps.`;
  const seen = new Set<string>();
  for (const [index, step] of plan.steps.entries()) {
    if (!step.title.trim()) return `Give step ${index + 1} a name.`;
    if (!Number.isInteger(step.days) || step.days < 1 || step.days > LIMITS.days) return `Step ${index + 1} needs a length from 1 to ${LIMITS.days} working days.`;
    if (seen.has(step.id)) return "Two steps share the same ID.";
    if (step.after.some((id) => !seen.has(id))) return `Step ${index + 1} waits on a step that comes after it.`;
    seen.add(step.id);
  }
  return null;
}

/** Explains one delay in words that are fair to read from either side. */
export function describeDelay(delay: Delay) {
  const days = (value: number) => `${value} working ${value === 1 ? "day" : "days"}`;
  const effect = delay.moved > 0 ? `moved delivery ${days(delay.moved)} later` : delay.moved < 0 ? `brought delivery ${days(-delay.moved)} forward` : "did not move delivery";
  if (delay.late === null) return `A change to the plan ${effect}.`;
  const how = delay.late > 0 ? `${days(delay.late)} ${delay.open && !delay.sent ? "past its date" : "late"}` : delay.late < 0 ? `${days(-delay.late)} early` : "on time";
  if (delay.sent) return `Sent ${how} and being checked. This ${effect}.`;
  if (delay.open) return `Still open, ${how}. This ${delay.moved > 0 ? "has " : ""}${effect} so far.`;
  return `Finished ${how}. This ${effect}.`;
}
