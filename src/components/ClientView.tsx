import { ArrowRight, Check } from "lucide-react";
import { useId, useState } from "react";
import { addWorkdays, count, dayDate, isDate, longDate, shortDate, workdayFrom } from "../../shared/dates.js";
import { deliveryIf, viewProject, type ScheduledStep, type View } from "../../shared/schedule.js";
import type { Project } from "../../shared/types.js";
import { cn } from "../lib/cn.js";
import { field } from "./styles.js";
import { TrackerRow } from "./Tracker.js";
import { Button } from "./ui.js";
import Why from "./Why.js";

type Props = {
  project: Project;
  view: View;
  today: string;
  busy?: boolean;
  /** Set inside another page, so headings there stay in order. */
  embedded?: boolean;
  onSent: (step: string, undo: boolean) => void;
  onExpect: (step: string, date: string) => void;
};

/** Lets the client see what each date would do before they promise it. */
function DatePicker({ item, project, today, busy, onPick, onClose }: { item: ScheduledStep; project: Project; today: string; busy?: boolean; onPick: (date: string) => void; onClose: () => void }) {
  const id = useId();
  const off = new Set(project.daysOff);
  const from = workdayFrom(today, off);
  // Before the due date, the useful choices are the ones after it.
  const due = workdayFrom(item.due, off);
  const options = due > from ? [0, 2, 5, 8].map((days) => addWorkdays(due, days, off)) : [0, 1, 3, 5].map((days) => addWorkdays(from, days, off));
  const now = viewProject(project, today).delivery;
  const [date, setDate] = useState(item.step.expectedOn ?? options[1]);
  const custom = !options.includes(date);
  const [other, setOther] = useState(custom);
  const delivery = isDate(date) && date >= today ? deliveryIf(project, today, item.step.id, date) : null;
  return (
    <form className="mt-6" onSubmit={(event) => { event.preventDefault(); if (delivery) onPick(date); }}>
      <fieldset>
        <legend className="font-bold">When can you send it?</legend>
        <div className="mt-3 overflow-hidden rounded-control border-[1.5px] border-ink">
          {options.map((option) => (
            <label key={option} className={cn("flex min-h-13 cursor-pointer items-center gap-3 border-b border-line px-4 has-focus-visible:outline-3 has-focus-visible:-outline-offset-4 has-focus-visible:outline-ink", !other && date === option ? "bg-orange-soft" : "hover:bg-mist")}>
              <input type="radio" name={`${id}-date`} className="size-5 accent-ink" checked={!other && date === option} onChange={() => { setOther(false); setDate(option); }} />
              <span className="flex-1 font-semibold">{option === today ? "Today" : dayDate(option)}{option === due && <span className="font-normal text-ink-soft"> (due date)</span>}</span>
              <span className="flex items-center gap-1.5 text-meta text-ink-soft">{deliveryIf(project, today, item.step.id, option) === now ? "No change" : <><ArrowRight size={15} aria-hidden="true" /><span className="sr-only">delivery </span>{shortDate(deliveryIf(project, today, item.step.id, option))}</>}</span>
            </label>
          ))}
          <label className={cn("flex min-h-13 cursor-pointer items-center gap-3 px-4", other ? "bg-orange-soft" : "hover:bg-mist")}>
            <input type="radio" name={`${id}-date`} className="size-5 accent-ink" checked={other} onChange={() => setOther(true)} />
            <span className="font-semibold">Another day</span>
          </label>
        </div>
      </fieldset>
      {other && <div className="mt-3"><label htmlFor={`${id}-other`} className="mb-1 block text-meta font-semibold">Pick a day</label><input id={`${id}-other`} type="date" min={today} value={date} onChange={(event) => setDate(event.target.value)} className={field} /></div>}
      <p className="mt-4" aria-live="polite">{delivery ? <>Delivery would be <strong>{longDate(delivery)}</strong>.</> : "Choose today or a later day."}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2"><Button type="submit" disabled={busy || !delivery}>Tell {project.from}</Button><Button kind="quiet" onClick={onClose}>Cancel</Button></div>
    </form>
  );
}

function Task({ item, project, view, today, busy, embedded, onSent, onExpect }: { item: ScheduledStep } & Pick<Props, "embedded" | "project" | "view" | "today" | "busy" | "onSent" | "onExpect">) {
  const [picking, setPicking] = useState(false);
  const { step } = item;
  if (step.sentOn) {
    return (
      <div className="rounded-panel bg-mist p-5 sm:p-7">
        <p className="flex items-center gap-3 text-lead font-bold"><span className="grid size-8 flex-none place-items-center rounded-pill bg-ink text-paper"><Check size={18} strokeWidth={3} aria-hidden="true" /></span>{step.title}</p>
        <p className="mt-2">Thank you. You marked this as sent on {dayDate(step.sentOn)}, and {project.from} is checking it. Your part is not holding anything up.</p>
        <Button kind="quiet" className="mt-2 px-0" disabled={busy} onClick={() => onSent(step.id, true)}>I have not sent it yet</Button>
      </div>
    );
  }
  const late = item.state === "late";
  return (
    <div className="rounded-panel bg-orange p-5 sm:p-7">
      <p className={cn("font-bold tracking-tight", embedded ? "text-h3" : "text-h2")}>{step.title}</p>
      <p className="mt-2 text-lead">
        {step.expectedOn && step.expectedOn >= today ? <>You said <strong>{dayDate(step.expectedOn)}</strong>. Delivery is {dayDate(view.delivery)} with that date.</>
          : late ? <>It was due {dayDate(item.due)}. Send it today and delivery is <strong>{dayDate(view.delivery)}</strong>.</>
          : <>Due <strong>{dayDate(item.due)}</strong>. {item.slack ? `There ${item.slack === 1 ? "is" : "are"} ${count(item.slack, "spare day")} after that before delivery moves.` : "Delivery moves if it comes later."}</>}
      </p>
      {picking ? (
        <div className="mt-5 rounded-control bg-paper p-4 sm:p-5 [&>form]:mt-0"><DatePicker item={item} project={project} today={today} busy={busy} onClose={() => setPicking(false)} onPick={(date) => { onExpect(step.id, date); setPicking(false); }} /></div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1">
          <Button disabled={busy} onClick={() => onSent(step.id, false)}><Check size={18} aria-hidden="true" /> I have sent it</Button>
          <Button kind="quiet" disabled={busy} onClick={() => setPicking(true)}>{step.expectedOn ? "Change the date" : "I need another date"}</Button>
        </div>
      )}
    </div>
  );
}

/** What the client opens. First what they need to do, then when they get it, then everything else. */
export default function ClientView({ project, view, today, busy, embedded, onSent, onExpect }: Props) {
  const [showDone, setShowDone] = useState(false);
  const tasks = view.steps.filter((item) => item.step.owner === "client" && (item.state === "now" || item.state === "late"));
  const open = tasks.filter((item) => !item.step.sentOn);
  const theirs = view.steps.find((item) => item.step.owner === "you" && (item.state === "now" || item.state === "late"));
  const next = view.steps.find((item) => item.step.owner === "client" && item.state === "next");
  const done = view.steps.filter((item) => item.step.doneOn);
  const hidden = done.length > 2 && !showDone;
  const listed = hidden ? view.steps.filter((item) => !item.step.doneOn) : view.steps;
  const Title = embedded ? "p" : "h1";
  const Heading = embedded ? "p" : "h2";
  const heading = "font-display text-h3 font-bold";

  return (
    <div className="space-y-12">
      <header>
        <p className="text-ink-soft">{project.title}</p>
        <Title className={cn("mt-1.5 font-display font-extrabold text-balance", embedded ? "text-[1.75rem] leading-[1.05]" : "text-h2")}>
          {view.finished ? "Your project is finished" : open.length ? (open.length === 1 ? "One thing is needed from you" : `${open.length} things are needed from you`) : "Nothing is needed from you"}
        </Title>
        {!open.length && !view.finished && <p className="mt-3 text-lead">{theirs ? `${project.from} is working on “${theirs.step.title}”.` : ""}{next ? ` Your next part is “${next.step.title}”, around ${dayDate(next.start)}.` : ""}</p>}
        {tasks.length > 0 && <div className="mt-6 space-y-3">{tasks.map((item) => <Task key={item.step.id} item={item} project={project} view={view} today={today} busy={busy} embedded={embedded} onSent={onSent} onExpect={onExpect} />)}</div>}
      </header>

      <section>
        <Heading className={heading}>{view.finished ? "Delivered" : "Delivery"}</Heading>
        <p className={cn("mt-2 font-bold tracking-tight", embedded ? "text-[2rem] leading-tight" : "text-h2")}>{dayDate(view.delivery)}</p>
        {view.moved === 0 ? <p className="mt-1 text-ink-soft">{project.agreed ? "The date you agreed." : "The planned date."}</p> : <p className="mt-1 text-ink-soft"><s>{dayDate(view.agreed)}</s>, {count(Math.abs(view.moved), "working day")} {view.moved > 0 ? "later" : "earlier"} than agreed.</p>}
      </section>

      {view.delays.some((delay) => delay.moved !== 0) && (
        <section>
          <Heading className={heading}>Why the date moved</Heading>
          <div className="mt-5"><Why view={{ ...view, delays: view.delays.filter((delay) => delay.moved !== 0) }} client="Your side" mine={project.from} /></div>
        </section>
      )}

      <section>
        <Heading className={heading}>Progress</Heading>
        <p className="mt-1 text-ink-soft">{done.length} of {view.steps.length} steps done</p>
        {hidden && <button type="button" className="mt-4 flex min-h-11 items-center gap-4 font-semibold" onClick={() => setShowDone(true)}><span aria-hidden="true" className="grid size-9 place-items-center rounded-pill bg-ink text-paper"><Check size={18} strokeWidth={3} /></span><span className="underline decoration-[1.5px] underline-offset-4">Show the {done.length} finished steps</span></button>}
        <ol className="mt-5">
          {listed.map((item, index) => (
            <TrackerRow key={item.step.id} item={item} last={index === listed.length - 1}>
              <p className={cn(item.state === "next" ? "text-ink-soft" : "font-bold")}>{item.step.title}</p>
              <p className="text-meta text-ink-soft">{item.step.owner === "client" ? "You" : project.from}, {item.step.doneOn ? `done ${dayDate(item.step.doneOn)}` : item.step.sentOn ? "sent and being checked" : item.state === "next" ? `${shortDate(item.start)} to ${shortDate(item.finish)}` : `by ${dayDate(item.finish)}`}</p>
            </TrackerRow>
          ))}
        </ol>
      </section>
    </div>
  );
}
