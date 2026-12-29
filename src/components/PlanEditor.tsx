import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { count, dayDate, isDate, longDate, shortDate, workdaysBetween } from "../../shared/dates.js";
import { checkPlan, LIMITS, plannedDelivery, viewProject } from "../../shared/schedule.js";
import type { Project, ReadPlan, Step } from "../../shared/types.js";
import { newStep } from "../lib/steps.js";
import { messageFrom, type PlanInput } from "../lib/api.js";
import { cn } from "../lib/cn.js";
import PlotLine, { LineKey } from "./PlotLine.js";
import { field } from "./styles.js";
import { Button, Field, Notice } from "./ui.js";

export type Draft = Pick<Project, "title" | "client" | "from" | "startDate" | "daysOff"> & { steps: Step[] };

type Props = {
  initial: Draft;
  notes?: Record<string, string[]>;
  promised?: ReadPlan["promised"];
  agreed?: boolean;
  submit: string;
  onSubmit: (plan: PlanInput, reason: string) => Promise<void>;
  onCancel: () => void;
};

export default function PlanEditor({ initial, notes = {}, promised, agreed, submit, onSubmit, onCancel }: Props) {
  const [plan, setPlan] = useState(initial);
  const [reason, setReason] = useState("");
  const [dayOff, setDayOff] = useState("");
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});
  const { steps } = plan;

  const usable = steps.filter((step) => step.title.trim() && Number.isInteger(step.days) && step.days >= 1 && step.days <= LIMITS.days);
  const ids = new Set(usable.map((step) => step.id));
  const drawn = { ...plan, steps: usable.map((step) => ({ ...step, after: step.after.filter((id) => ids.has(id)) })), agreed: null, changes: [] };
  const ready = isDate(plan.startDate) && usable.length > 0;
  const delivery = ready ? plannedDelivery(drawn) : null;
  const before = useMemo(() => (agreed ? plannedDelivery(initial) : null), [agreed, initial]);
  const moved = before && delivery ? workdaysBetween(before, delivery, new Set(plan.daysOff)) : 0;
  const over = promised && delivery ? workdaysBetween(promised.date, delivery, new Set(plan.daysOff)) : 0;

  const change = (id: string, next: Partial<Step>) => setPlan({ ...plan, steps: steps.map((step) => (step.id === id ? { ...step, ...next } : step)) });
  /** A step may only wait on steps above it, so links that no longer fit are dropped. */
  const tidy = (list: Step[]) => list.map((step, index) => ({ ...step, after: step.after.filter((id) => list.slice(0, index).some((item) => item.id === id)) }));
  const move = (index: number, by: number) => {
    const next = [...steps];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setPlan({ ...plan, steps: tidy(next) });
  };
  const remove = (index: number) => {
    const gone = steps[index];
    // Whatever waited on this step now waits on what came before it, so the chain holds.
    setPlan({ ...plan, steps: steps.filter((_, at) => at !== index).map((step) => (step.after.includes(gone.id) ? { ...step, after: [...new Set([...step.after.filter((id) => id !== gone.id), ...gone.after])] } : step)) });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (state.busy) return;
    const problem = !plan.title.trim() ? "Give the project a name." : !plan.client.trim() ? "Add the client's name." : !plan.from.trim() ? "Add your name or studio, so the client knows who this is from." : !isDate(plan.startDate) ? "Choose a start date." : checkPlan(plan) ?? (moved !== 0 && !reason.trim() ? "Say why the agreed plan is changing. The client will see it." : null);
    if (problem) return setState({ error: problem });
    setState({ busy: true });
    try {
      await onSubmit({ title: plan.title.trim(), client: plan.client.trim(), from: plan.from.trim(), startDate: plan.startDate, daysOff: plan.daysOff, steps: steps.map(({ id, title, owner, days, after, source }) => ({ id, title: title.trim(), owner, days, after, source })) }, reason.trim());
    } catch (error) {
      setState({ error: messageFrom(error) });
    }
  };
  const icon = "grid size-11 place-items-center rounded-pill hover:bg-mist disabled:opacity-30";

  return (
    <form noValidate onSubmit={save}>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Project">{(props) => <input {...props} className={field} maxLength={100} value={plan.title} onChange={(event) => setPlan({ ...plan, title: event.target.value })} />}</Field>
        <Field label="Client">{(props) => <input {...props} className={field} maxLength={80} value={plan.client} onChange={(event) => setPlan({ ...plan, client: event.target.value })} />}</Field>
        <Field label="Your name or studio">{(props) => <input {...props} autoComplete="organization" className={field} maxLength={80} value={plan.from} onChange={(event) => setPlan({ ...plan, from: event.target.value })} />}</Field>
        <Field label="Start date">{(props) => <input {...props} type="date" className={field} value={plan.startDate} onChange={(event) => setPlan({ ...plan, startDate: event.target.value })} />}</Field>
      </div>

      <div className="sticky top-[4.5rem] z-10 mt-8 rounded-control bg-ink px-5 py-3 text-paper" aria-live="polite">
        <p className="flex flex-wrap items-baseline justify-between gap-x-6">
          <strong className="text-lead">{delivery ? `Delivery ${longDate(delivery)}` : "Add a start date and a step to see delivery"}</strong>
          {promised && delivery && <span>{over > 0 ? `${count(over, "working day")} past the ${dayDate(promised.date)} promised in the proposal` : `Inside the ${dayDate(promised.date)} promised in the proposal`}</span>}
          {moved !== 0 && <span>{count(Math.abs(moved), "working day")} {moved > 0 ? "later" : "earlier"} than now</span>}
        </p>
      </div>
      {ready && <div className="mt-8"><PlotLine view={viewProject(drawn, plan.startDate)} client={plan.client || "the client"} /><div className="mt-4"><LineKey client={plan.client || "the client"} /></div></div>}

      <h2 className="mt-14 font-display text-h2 font-extrabold">Steps</h2>
      <p className="mt-2 max-w-[60ch] text-ink-soft">Check who owns each step. Anything the proposal left unclear has a note.</p>
      <ol className="mt-6 border-t border-line">
        {steps.map((step, index) => (
          <li key={step.id} className="border-b border-line py-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className={cn("grid size-9 flex-none place-items-center rounded-pill font-semibold tabular-nums", step.owner === "client" ? "bg-orange" : "bg-ink text-paper")}>{index + 1}</span>
              <input aria-label={`Step ${index + 1} name`} className={cn(field, "min-w-48 flex-1 font-semibold")} maxLength={100} value={step.title} placeholder="What happens in this step" onChange={(event) => change(step.id, { title: event.target.value })} />
              <div role="group" aria-label={`Who does step ${index + 1}`} className="flex rounded-pill bg-mist p-1">
                {(["you", "client"] as const).map((owner) => (
                  <button key={owner} type="button" aria-pressed={step.owner === owner} onClick={() => change(step.id, { owner })} className={cn("min-h-11 rounded-pill px-4 font-semibold transition-colors", step.owner === owner ? (owner === "client" ? "bg-orange" : "bg-ink text-paper") : "text-ink-soft hover:text-ink")}>{owner === "you" ? "You" : "Client"}</button>
                ))}
              </div>
              <label className="flex items-center gap-2"><input type="number" min={1} max={LIMITS.days} aria-label={`Step ${index + 1} length in working days`} className={cn(field, "w-20 px-2 text-center tabular-nums")} value={step.days || ""} onChange={(event) => change(step.id, { days: Math.trunc(Number(event.target.value)) })} /> days</label>
              <div className="flex">
                <button type="button" className={icon} disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move step ${index + 1} up`}><ArrowUp size={18} /></button>
                <button type="button" className={icon} disabled={index === steps.length - 1} onClick={() => move(index, 1)} aria-label={`Move step ${index + 1} down`}><ArrowDown size={18} /></button>
                <button type="button" className={icon} disabled={Boolean(step.doneOn)} onClick={() => remove(index)} aria-label={`Remove step ${index + 1}`}><Trash2 size={18} /></button>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 sm:pl-12">
              {(notes[step.id] ?? []).map((note) => <p key={note} className="inline-block rounded-control bg-orange-soft px-3 py-1.5 text-meta font-semibold">{note}</p>)}
              {step.source && <p className="text-meta text-ink-soft">From the proposal: “{step.source}”</p>}
              {index > 0 && (
                <details className="text-meta open:basis-full">
                  <summary className="inline-flex min-h-11 items-center underline decoration-2 underline-offset-4">{step.after.length ? `Starts after step ${step.after.map((id) => steps.findIndex((item) => item.id === id) + 1).sort((a, b) => a - b).join(" and ")}` : "Starts on day one"}</summary>
                  <fieldset className="mt-1 grid gap-x-6 sm:grid-cols-2">
                    <legend className="sr-only">Steps that must finish before step {index + 1}</legend>
                    {steps.slice(0, index).map((item, at) => (
                      <label key={item.id} className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-ink" checked={step.after.includes(item.id)} onChange={(event) => change(step.id, { after: event.target.checked ? [...step.after, item.id] : step.after.filter((id) => id !== item.id) })} /> {at + 1}. {item.title || "Unnamed step"}</label>
                    ))}
                  </fieldset>
                </details>
              )}
            </div>
          </li>
        ))}
      </ol>
      <Button kind="outline" className="mt-4" disabled={steps.length >= LIMITS.steps} onClick={() => setPlan({ ...plan, steps: [...steps, newStep(steps.length ? [steps.at(-1)!.id] : [])] })}><Plus size={18} aria-hidden="true" /> Add a step</Button>

      <div className="mt-10 max-w-[40rem]">
        <Field label="Days off (optional)" hint="Holidays and days nobody works. Weekends are already left out.">
          {(props) => <div className="flex gap-3"><input {...props} type="date" className={cn(field, "w-auto")} value={dayOff} onChange={(event) => setDayOff(event.target.value)} /><Button kind="outline" disabled={!isDate(dayOff)} onClick={() => { setPlan({ ...plan, daysOff: [...new Set([...plan.daysOff, dayOff])].sort() }); setDayOff(""); }}>Add</Button></div>}
        </Field>
        {plan.daysOff.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{plan.daysOff.map((date) => <li key={date}><button type="button" className="min-h-11 rounded-pill bg-mist px-4 text-meta font-semibold hover:bg-ink hover:text-paper" onClick={() => setPlan({ ...plan, daysOff: plan.daysOff.filter((item) => item !== date) })} aria-label={`Remove ${shortDate(date)}`}>{shortDate(date)} ×</button></li>)}</ul>}
      </div>

      {agreed && moved !== 0 && <div className="mt-8 max-w-[40rem]"><Field label="Why the plan is changing" hint="The client sees this next to the new date.">{(props) => <input {...props} className={field} maxLength={160} value={reason} onChange={(event) => setReason(event.target.value)} />}</Field></div>}
      {state.error && <div className="mt-6"><Notice tone="error">{state.error}</Notice></div>}
      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2"><Button type="submit" disabled={state.busy}>{state.busy ? "Saving" : submit}</Button><Button kind="quiet" onClick={onCancel}>Cancel</Button></div>
    </form>
  );
}
