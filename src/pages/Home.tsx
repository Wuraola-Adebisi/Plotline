import { ArrowRight } from "lucide-react";
import { useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { count, localToday, shortDate, workdayFrom } from "../../shared/dates.js";
import { checkPlanRead } from "../../shared/read/check.js";
import { readProposalWithRules } from "../../shared/read/rules.js";
import { viewProject } from "../../shared/schedule.js";
import { lateCopy, sampleProject, SAMPLE_PROPOSAL } from "../../shared/sample.js";
import type { Step } from "../../shared/types.js";
import ClientView from "../components/ClientView.js";
import PlotLine, { LineKey } from "../components/PlotLine.js";
import { button, field } from "../components/styles.js";
import { Button, Field, Notice } from "../components/ui.js";
import { api, messageFrom } from "../lib/api.js";
import { cn } from "../lib/cn.js";
import { useMeta } from "../lib/meta.js";

const NONE: ReadonlySet<string> = new Set();

function Hero() {
  const [late, setLate] = useState(6);
  const [today] = useState(localToday);
  const start = workdayFrom(today, NONE);
  const show = (days: number) => viewProject(lateCopy(start, days), start);
  const view = show(late);
  const until = show(10).delivery;
  const spare = late - view.moved;

  return (
    <section className="gutter pt-8 pb-14 md:pt-11">
      <h1 className="font-display text-h1 font-extrabold">Client late? <span className="lg:block">Show the new date.</span></h1>
      <div className="mt-6 flex flex-col gap-x-12 gap-y-6 lg:flex-row lg:items-end lg:justify-between">
        <p className="max-w-[62ch] text-lead">Plotline turns your proposal into a plan and tracks what you are waiting for. When something comes in late, only the work after it moves, and your client sees why.</p>
        <div className="flex flex-none flex-wrap items-center gap-x-6 gap-y-2">
          <Link to="/new" className={button()}>Make a plan</Link>
          <Link to="/sample" className={button("quiet")}>Try the sample</Link>
        </div>
      </div>

      <div className="mt-9 border-t border-line pt-7">
        <div className="grid grid-cols-1 items-center gap-x-16 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <label htmlFor="late" className="block text-lead font-bold">The client sends the copy {late === 0 ? "on time" : `${count(late, "day")} late`}</label>
            <input id="late" type="range" min={0} max={10} value={late} onChange={(event) => setLate(Number(event.target.value))} aria-valuetext={late === 0 ? "On time" : `${late} working days late`} className="mt-1 h-11 w-full" style={{ "--fill": `${late * 10}%` } as CSSProperties} />
          </div>
          <p className="min-h-16" aria-live="polite">
            <strong className="block text-h3">{view.moved === 0 ? `Delivery stays on ${shortDate(view.delivery)}` : `Delivery moves from ${shortDate(view.agreed)} to ${shortDate(view.delivery)}`}</strong>
            {late === 0 ? "Everything is on time." : view.moved === 0 ? "You were still on the wireframes, so nothing is held up." : `That is ${count(view.moved, "day")}. You used the first ${spare === 1 ? "day" : `${spare} days`} on the wireframes.`}
          </p>
        </div>
        <div className="mt-5"><PlotLine view={view} client="the client" until={until} /></div>
        <div className="mt-4"><LineKey client="the client" /></div>
      </div>
    </section>
  );
}

function FromProposal() {
  const plan = useMemo(() => checkPlanRead(readProposalWithRules(SAMPLE_PROPOSAL, localToday()), SAMPLE_PROPOSAL), []);
  const owners = new Map(plan.steps.map((step) => [step.source, step.owner]));
  return (
    <section className="gutter section-y" aria-labelledby="proposal">
      <h2 id="proposal" className="max-w-[18ch] font-display text-h2 font-extrabold">Start with the proposal you already sent</h2>
      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <div className="rounded-panel bg-mist p-6 sm:p-9">
            {SAMPLE_PROPOSAL.split("\n").map((line, index) => {
              const owner = owners.get(line.replace(/^\d+\.\s*/, ""));
              return line ? <p key={index} className={cn(index === 0 && "mb-3 text-lead font-bold", !owner && index > 0 && "my-3 text-ink-soft", owner && "py-1")}><span className={cn(owner && "box-decoration-clone rounded-[0.375rem] px-1.5 py-0.5", owner === "client" && "bg-orange", owner === "you" && "bg-paper")}>{line}</span></p> : null;
            })}
          </div>
        </div>
        <div>
          <p className="max-w-[48ch] text-lead">Plotline finds the steps, how long each one takes and who has to act. You check the plan before it is used.</p>
          <ol className="mt-8">
            {plan.steps.map((step, index) => (
              <li key={step.id} className="relative grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-start gap-x-4 pb-5 last:pb-0">
                {index < plan.steps.length - 1 && <span aria-hidden="true" className={cn("absolute top-4 -bottom-2 left-[1.125rem] w-2 -translate-x-1/2", step.owner === "client" ? "bg-orange" : "bg-ink")} />}
                <span className={cn("relative grid size-9 place-items-center rounded-pill font-semibold tabular-nums", step.owner === "client" ? "bg-orange" : "bg-ink text-paper")}>{index + 1}</span>
                <span className="pt-1"><span className="font-semibold">{step.title}</span>{!step.source && <span className="mt-1 block w-fit rounded-control bg-orange-soft px-3 py-1 text-meta">Added. The proposal never asks for it.</span>}</span>
                <span className="pt-1 text-meta whitespace-nowrap text-ink-soft">{count(step.days, "day")}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

const clientPoints = [
  ["What you need comes first", "No menu and no chart. The page opens with the one thing you are waiting for."],
  ["They can answer with a date", "Each day shows the delivery it leads to, so they know what they are choosing before they choose it."],
  ["It is fair to them", "Your late days are listed beside theirs. When they mark work as sent, their clock stops until you check it."],
];

function ClientSide() {
  const [today] = useState(localToday);
  const [project, setProject] = useState(() => sampleProject(today));
  const change = (id: string, next: Partial<Step>) => setProject((current) => ({ ...current, steps: current.steps.map((step) => (step.id === id ? { ...step, ...next } : step)) }));
  return (
    <section className="bg-ink text-paper" aria-labelledby="client-side">
      <div className="gutter section-y grid grid-cols-1 items-start gap-14 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-24">
        <div className="lg:sticky lg:top-28">
          <h2 id="client-side" className="max-w-[16ch] font-display text-h2 font-extrabold">A page your client will want to open</h2>
          <p className="mt-5 max-w-[48ch] text-lead">They get a link on their phone, with your name on it. This one works, so try it.</p>
          <dl className="mt-10 max-w-[52ch] space-y-7">
            {clientPoints.map(([title, text]) => <div key={title}><dt className="text-lead font-bold">{title}</dt><dd className="mt-1">{text}</dd></div>)}
          </dl>
        </div>
        <div className="mx-auto w-full max-w-[26rem] overflow-hidden rounded-[2.5rem] border-[10px] border-ink-soft bg-paper text-ink">
          <div className="h-[44rem] overflow-y-auto overscroll-contain px-5 pb-10" tabIndex={0} role="region" aria-label="Example of the client's page">
            <p className="border-b border-line py-5 font-bold">{project.from}<span className="block text-meta font-normal text-ink-soft">for {project.client}</span></p>
            <div className="pt-8"><ClientView embedded project={project} view={viewProject(project, today)} today={today} onSent={(id, undo) => change(id, { sentOn: undo ? null : today })} onExpect={(id, date) => change(id, { expectedOn: date, sentOn: null })} /></div>
          </div>
        </div>
      </div>
    </section>
  );
}

const faqs = [
  { q: "How does it decide who caused a delay?", a: "It replays the project in the order things finished and charges each step only with the days it moved delivery itself. If the client is a week late and you finish on time after that, all of the movement is theirs. The parts always add up to the total." },
  { q: "What if a late step does not change anything?", a: "Then delivery stays where it is, and the page says so. A step with room to spare can slip without moving the end date." },
  { q: "Is this AI?", a: "Not yet. This test version reads proposals and messages with fixed rules, and it works best when your proposal lists one step per line. A language model will take over the reading after testing, and this page will say so when it does. The dates are always worked out by plain arithmetic." },
  { q: "Does the client need an account?", a: "No. They open a link, and it carries your name. You can turn it off at any time." },
  { q: "What happens when I add extra work?", a: "Once a plan is agreed, a change that moves delivery needs a reason. It is listed as a plan change, apart from anyone's late days." },
  { q: "Does it contact my client?", a: "No. It writes the update and you send it from wherever you already talk." },
  { q: "What does it cost?", a: "It is free while it is being tested." },
];

function Questions() {
  return (
    <section className="gutter section-y grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]" aria-labelledby="questions">
      <h2 id="questions" className="font-display text-h2 font-extrabold">Questions</h2>
      <div className="border-t border-line">
        {faqs.map((item) => (
          <details key={item.q} className="group border-b border-line">
            <summary className="flex min-h-14 list-none items-center justify-between gap-4 py-3 text-lead font-semibold [&::-webkit-details-marker]:hidden">{item.q}<span aria-hidden="true" className="font-display text-h3 leading-none group-open:rotate-45">+</span></summary>
            <p className="max-w-[62ch] pb-5 text-ink-soft">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Testers() {
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");
    if (!/^\S+@\S+\.\S+$/.test(value("email").trim())) return setError("Enter an email address like name@example.com.");
    setStatus("sending");
    setError(null);
    try {
      await api.joinTesters({ email: value("email"), role: value("role"), website: value("website") });
      setStatus("done");
    } catch (reason) {
      setError(messageFrom(reason));
      setStatus("idle");
    }
  };

  return (
    <section className="bg-orange" aria-labelledby="testers">
      <div className="gutter section-y grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 id="testers" className="font-display text-h2 font-extrabold">Waiting on a client right now? Help test Plotline</h2>
          <p className="mt-4 max-w-[50ch] text-lead">Leave your email and we will write to ask how you handle late clients. You can also start right now without it.</p>
          <Link to="/new" className={cn(button("quiet"), "mt-4 px-0")}>Make a plan <ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
        {status === "done" ? (
          <div className="self-center"><Notice tone="good"><strong>You are on the list.</strong> We will email you about testing.</Notice></div>
        ) : (
          <form noValidate onSubmit={submit} className="space-y-5">
            <Field label="Email" error={error}>{(props) => <input {...props} name="email" type="email" autoComplete="email" className={field} />}</Field>
            <Field label="What do you do?">{(props) => (
              <select {...props} name="role" className={field} defaultValue="Freelancer"><option>Freelancer</option><option>Studio or agency owner</option><option>Project manager</option><option>Something else</option></select>
            )}</Field>
            <div hidden><label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label></div>
            <Button type="submit" disabled={status === "sending"}>{status === "sending" ? "Joining" : "Join the test group"}</Button>
          </form>
        )}
      </div>
    </section>
  );
}

export default function Home() {
  useMeta("Plotline: show clients what a delay does to the delivery date", { description: "Turn a proposal into a plan that marks every step waiting on the client. When one runs late, delivery moves and the client sees why.", index: true });
  return <><Hero /><FromProposal /><ClientSide /><Questions /><Testers /></>;
}
