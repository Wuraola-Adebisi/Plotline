import { Copy, MoreHorizontal } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { count, dayDate, longDate, shortDate } from "../../shared/dates.js";
import { draftMessage } from "../../shared/message.js";
import type { ScheduledStep, View } from "../../shared/schedule.js";
import type { Project, ReadMessage } from "../../shared/types.js";
import { messageFrom, type StepInput } from "../lib/api.js";
import { cn } from "../lib/cn.js";
import PlotLine, { LineKey } from "./PlotLine.js";
import { field } from "./styles.js";
import { TrackerRow } from "./Tracker.js";
import { Button, Field, Notice } from "./ui.js";
import Why, { MovedLine } from "./Why.js";

type Props = {
  project: Project;
  view: View;
  today: string;
  link: string | null;
  actions: ReactNode;
  notice?: ReactNode;
  onStep: (id: string, input: StepInput) => Promise<void>;
  onMessage: (text: string) => Promise<ReadMessage>;
};

type Form = "done" | "expected";

function StepForm({ item, form, today, onClose, onSave }: { item: ScheduledStep; form: Form; today: string; onClose: () => void; onSave: (input: StepInput) => Promise<void> }) {
  const id = useId();
  const [date, setDate] = useState(form === "done" ? (item.step.sentOn ?? today) : (item.step.expectedOn ?? (item.finish > today ? item.finish : today)));
  const [reason, setReason] = useState(item.step.reason ?? "");
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});
  const ask = date > item.due;
  return (
    <form
      className="mt-4 space-y-4 rounded-control bg-paper p-4 text-ink ring-[1.5px] ring-ink ring-inset"
      onSubmit={(event) => {
        event.preventDefault();
        setState({ busy: true });
        onSave({ [form === "done" ? "doneOn" : "expectedOn"]: date, reason: ask ? reason : null }).then(onClose, (error: unknown) => setState({ error: messageFrom(error) }));
      }}
    >
      <div>
        <label htmlFor={`${id}-date`} className="mb-1.5 block font-semibold">{form === "done" ? (item.step.owner === "client" ? "When did it arrive?" : "When did you finish?") : "New expected date"}</label>
        <input id={`${id}-date`} type="date" required value={date} {...(form === "done" ? { max: today } : { min: today })} onChange={(event) => setDate(event.target.value)} className={cn(field, "max-w-56")} />
      </div>
      {ask && (
        <div>
          <label htmlFor={`${id}-reason`} className="mb-1.5 block font-semibold">Reason <span className="font-normal text-ink-soft">(optional, the client sees it)</span></label>
          <input id={`${id}-reason`} value={reason} maxLength={160} onChange={(event) => setReason(event.target.value)} className={field} />
        </div>
      )}
      {state.error && <p role="alert" className="font-semibold">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><Button type="submit" disabled={state.busy || !date}>Save</Button><Button kind="quiet" onClick={onClose}>Cancel</Button></div>
    </form>
  );
}

/** The step to deal with now, with its one main action. */
function NowCard({ item, project, today, onStep }: { item: ScheduledStep; project: Project; today: string; onStep: Props["onStep"] }) {
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { step } = item;
  const client = step.owner === "client";
  const line = step.sentOn ? `${project.client} says it was sent on ${dayDate(step.sentOn)}. Check it, then accept it or send it back.`
    : step.expectedOn ? `Expected ${dayDate(step.expectedOn)}. It was due ${dayDate(item.due)}.`
    : item.late > 0 ? `Due ${dayDate(item.due)}, ${count(item.late, "working day")} ago.`
    : `Due ${dayDate(item.due)}. ${item.slack ? `${count(item.slack, "spare day")} before delivery moves.` : "Delivery moves if it runs over."}`;
  return (
    <div className={cn("rounded-panel p-6", client ? "bg-orange" : "bg-ink text-paper")}>
      <p className="text-meta font-semibold">{step.sentOn ? "Ready for you to check" : client ? `Waiting on ${project.client}` : "With you now"}</p>
      <p className="mt-1 text-h3 font-bold">{step.title}</p>
      <p className="mt-1">{line}</p>
      {form ? <StepForm key={form} item={item} form={form} today={today} onClose={() => setForm(null)} onSave={(input) => onStep(step.id, input)} /> : (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button kind={client ? "primary" : "orange"} onClick={() => setForm("done")}>{step.sentOn ? "Accept it" : client ? "It arrived" : "Mark as done"}</Button>
          {step.sentOn ? <Button kind="quiet" onClick={() => onStep(step.id, { sentOn: null }).catch((reason: unknown) => setError(messageFrom(reason)))}>Not complete</Button> : <Button kind="quiet" onClick={() => setForm("expected")}>{step.expectedOn ? "Change the date" : "Set a new date"}</Button>}
        </div>
      )}
      {error && <p role="alert" className="mt-2 font-semibold">{error}</p>}
    </div>
  );
}

function StepRow({ item, last, project, today, onStep }: { item: ScheduledStep; last: boolean; project: Project; today: string; onStep: Props["onStep"] }) {
  const { step, state } = item;
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);
  const menu = "flex min-h-11 w-full items-center px-4 text-left font-semibold hover:bg-mist";
  const status = step.doneOn ? `done ${dayDate(step.doneOn)}${item.late > 0 ? `, ${count(item.late, "working day")} late` : ""}`
    : step.sentOn ? "sent and ready to check"
    : state === "late" ? `${count(item.late, "working day")} past ${dayDate(item.due)}`
    : state === "now" ? `due ${dayDate(item.finish)}`
    : `${shortDate(item.start)} to ${shortDate(item.finish)}`;
  return (
    <TrackerRow item={item} last={last}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cn("break-words", state === "next" ? "text-ink-soft" : "font-bold")}>{step.title}</p>
          <p className="text-meta text-ink-soft">{step.owner === "client" ? project.client : "You"}, {status}{step.reason ? `. ${step.reason}` : ""}</p>
        </div>
        <details className="group relative -mt-2 flex-none" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }} onKeyDown={(event) => { if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); } }}>
          <summary className="grid size-11 list-none place-items-center rounded-pill hover:bg-mist [&::-webkit-details-marker]:hidden" aria-label={`Actions for ${step.title}`}><MoreHorizontal size={20} /></summary>
          <div className="absolute right-0 z-10 w-52 overflow-hidden rounded-control border border-line bg-paper py-1" onClick={(event) => { const box = event.currentTarget.closest("details"); if (box) box.open = false; }}>
            {step.doneOn ? <button type="button" className={menu} onClick={() => onStep(step.id, { doneOn: null }).catch((reason: unknown) => setError(messageFrom(reason)))}>Reopen</button> : (
              <>
                <button type="button" className={menu} onClick={() => setForm("done")}>{step.owner === "client" ? "It arrived" : "Mark as done"}</button>
                <button type="button" className={menu} onClick={() => setForm("expected")}>Set a new date</button>
              </>
            )}
          </div>
        </details>
      </div>
      {form && <StepForm key={form} item={item} form={form} today={today} onClose={() => setForm(null)} onSave={(input) => onStep(step.id, input)} />}
      {error && <p role="alert" className="mt-2 font-semibold">{error}</p>}
    </TrackerRow>
  );
}

function ClientMessage({ project, onMessage, onStep }: { project: Project; onMessage: Props["onMessage"]; onStep: Props["onStep"] }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<{ busy?: boolean; found?: ReadMessage; error?: string; saved?: boolean }>({});
  const title = project.steps.find((step) => step.id === state.found?.stepId)?.title;
  const read = async () => {
    setState({ busy: true });
    try {
      const found = await onMessage(text);
      setState(found ? { found } : { error: "No step and date found in this message. Set the new date on the step yourself." });
    } catch (error) {
      setState({ error: messageFrom(error) });
    }
  };
  const apply = async () => {
    if (!state.found) return;
    try {
      await onStep(state.found.stepId, { expectedOn: state.found.date });
      setText("");
      setState({ saved: true });
    } catch (error) {
      setState({ error: messageFrom(error) });
    }
  };
  return (
    <section>
      <h2 className="font-display text-h3 font-bold">Did they reply?</h2>
      <form className="mt-3 space-y-3" onSubmit={(event) => { event.preventDefault(); if (text.trim() && !state.busy) void read(); }}>
        <Field label="Paste their message" hint="Plotline looks for the step they mean and the date they give.">
          {(props) => <textarea {...props} rows={3} className={field} value={text} onChange={(event) => { setText(event.target.value); setState({}); }} />}
        </Field>
        <Button type="submit" kind="outline" disabled={!text.trim() || state.busy}>{state.busy ? "Reading" : "Find the date"}</Button>
      </form>
      {state.found && (
        <div className="mt-4 rounded-control bg-orange-soft p-4" role="status">
          <p><strong>{title}</strong> is now expected on <strong>{longDate(state.found.date)}</strong>.</p>
          <p className="mt-1 text-meta">“{state.found.source}”</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2"><Button onClick={() => void apply()}>Use this date</Button><Button kind="quiet" onClick={() => setState({})}>That is wrong</Button></div>
        </div>
      )}
      {state.saved && <div className="mt-3"><Notice tone="good">The plan has moved to match.</Notice></div>}
      {state.error && <div className="mt-3"><Notice tone="error">{state.error}</Notice></div>}
    </section>
  );
}

function Update({ project, view, link }: { project: Project; view: View; link: string | null }) {
  const draft = draftMessage(project, view, link);
  const [copied, setCopied] = useState<string | null>(null);
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-h3 font-bold">Your update</h2>
        <Button kind="outline" className="min-h-11 px-4" onClick={() => void navigator.clipboard.writeText(draft).then(() => setCopied(draft))}><Copy size={17} aria-hidden="true" /> {copied === draft ? "Copied" : "Copy"}</Button>
      </div>
      <pre className="mt-4 rounded-panel rounded-bl-none bg-mist p-5 font-sans text-meta leading-relaxed break-words whitespace-pre-wrap">{draft}</pre>
      {!link && <p className="mt-2 text-meta text-ink-soft">Share the project to add a link.</p>}
    </section>
  );
}

export default function ProjectView({ project, view, today, link, actions, notice, onStep, onMessage }: Props) {
  const current = view.steps.filter((item) => item.state === "late" || item.state === "now");
  return (
    <div className="gutter py-8 lg:py-12">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 className="min-w-0 font-display text-h3 font-bold break-words">{project.title} <span className="font-sans font-normal text-ink-soft">for {project.client}</span></h1>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">{actions}</div>
      </div>
      {notice && <div className="mt-5">{notice}</div>}

      <div className="mt-8 grid grid-cols-1 items-start gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div aria-live="polite">
          <p className="font-semibold">{view.finished ? "Delivered" : "Delivery"}</p>
          <p className="text-h1 font-bold tracking-tighter">{dayDate(view.delivery)}</p>
          <p className="mt-3 max-w-[46ch] text-lead">{project.agreed || view.moved !== 0 ? <MovedLine view={view} client={project.client} mine="you" /> : `${project.client} has not agreed to this date yet.`}</p>
        </div>
        {current.length > 0 && <div className="space-y-3">{current.map((item) => <NowCard key={item.step.id} item={item} project={project} today={today} onStep={onStep} />)}</div>}
      </div>

      <section aria-label="Plan" className="mt-12 border-y border-line py-8">
        <PlotLine view={view} client={project.client} today={today} />
        <div className="mt-5"><LineKey client={project.client} progress /></div>
      </section>

      <div className="mt-12 grid grid-cols-1 gap-x-20 gap-y-14 lg:grid-cols-2">
        <section aria-labelledby="steps-title">
          <h2 id="steps-title" className="font-display text-h3 font-bold">Steps</h2>
          <ol className="mt-6">{view.steps.map((item, index) => <StepRow key={item.step.id} item={item} last={index === view.steps.length - 1} project={project} today={today} onStep={onStep} />)}</ol>
        </section>
        <div className="min-w-0 space-y-14">
          <section aria-labelledby="why-title">
            <h2 id="why-title" className="font-display text-h3 font-bold">Why the date moved</h2>
            <div className="mt-6"><Why view={view} client={project.client} mine="You" /></div>
          </section>
          <Update project={project} view={view} link={link} />
          {project.steps.some((step) => step.owner === "client" && !step.doneOn) && <ClientMessage project={project} onMessage={onMessage} onStep={onStep} />}
        </div>
      </div>
    </div>
  );
}
