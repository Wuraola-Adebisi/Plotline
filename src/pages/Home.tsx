import { ArrowRight } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { count, dayName, daysBetween, localToday, monthName, shortDate, workdayFrom } from "../../shared/dates.js";
import { checkPlanRead } from "../../shared/read/check.js";
import { readProposalWithRules } from "../../shared/read/rules.js";
import { viewProject } from "../../shared/schedule.js";
import { lateCopy, sampleProject, SAMPLE_PROPOSAL } from "../../shared/sample.js";
import type { Project, Step } from "../../shared/types.js";
import ClientView from "../components/ClientView.js";
import PlotLine, { LineKey } from "../components/PlotLine.js";
import { button, field } from "../components/styles.js";
import { Button, Field, Notice } from "../components/ui.js";
import { api, messageFrom } from "../lib/api.js";
import { cn } from "../lib/cn.js";
import { useMeta } from "../lib/meta.js";

const NONE: ReadonlySet<string> = new Set();

/** The word stretches with the delay: Archivo runs from 62% to 125% wide. */
const stretch = (late: number) => ({ fontStretch: `${62 + late * 6.3}%` });

function Sheet({ date, was, moved }: { date: string; was: string; moved: number }) {
  return (
    <div className="relative mx-auto w-full max-w-[23rem] pb-10 lg:mr-3">
      <div className="overflow-hidden rounded-panel bg-paper text-center shadow-[0_0.75rem_0_var(--color-ink)]">
        <p className="relative bg-ink py-4 font-display text-h2 leading-none font-bold text-paper">
          <span aria-hidden="true" className="absolute top-1/2 left-7 size-4 -translate-y-1/2 rounded-pill bg-orange" />
          {monthName(date)}
          <span aria-hidden="true" className="absolute top-1/2 right-7 size-4 -translate-y-1/2 rounded-pill bg-orange" />
        </p>
        <p key={date} className="page-turn pt-5 pb-6">
          <span className="block font-display text-[13rem] leading-[0.8] font-extrabold tracking-tighter tabular-nums sm:text-[15rem]">{Number(date.slice(8))}</span>
          <span className="mt-6 block text-h3 font-semibold max-sm:pl-20">{dayName(date)}</span>
        </p>
      </div>
      {moved > 0 && (
        <p className="absolute bottom-0 -left-3 -rotate-6 rounded-control border-[3px] border-ink bg-paper px-5 py-2.5 text-center sm:-left-9">
          <span className="block text-meta font-semibold">Was</span>
          <s className="block font-display text-h2 leading-none font-extrabold decoration-orange decoration-[5px]">{shortDate(was)}</s>
        </p>
      )}
    </div>
  );
}

const DEMO_DAYS = 6;

function Hero() {
  // Plays once from "on time" to six days late, and stops as soon as someone takes the slider.
  const [late, setLate] = useState(() => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? DEMO_DAYS : 0));
  const [held, setHeld] = useState(false);
  const [today] = useState(localToday);
  const start = workdayFrom(today, NONE);
  const show = (days: number) => viewProject(lateCopy(start, days), start);
  const view = show(late);
  const until = show(10).delivery;
  const spare = late - view.moved;

  useEffect(() => {
    if (held || late >= DEMO_DAYS) return;
    const timer = setTimeout(() => setLate((days) => days + 1), late === 0 ? 700 : 170);
    return () => clearTimeout(timer);
  }, [held, late]);

  return (
    <>
      <section className="bg-orange">
        <div className="gutter grid grid-cols-1 items-center gap-x-10 gap-y-12 pt-10 pb-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:pt-12 lg:pb-14">
          <div>
            <h1 className="font-display text-poster font-extrabold lg:text-[8.6vw] xl:text-[clamp(7rem,10vw,10rem)]">
              <span className="block whitespace-nowrap">Client <span className="late-word" style={stretch(late)}>late?</span></span>
              <span className="block">Show the</span>
              <span className="block">new date.</span>
            </h1>
            <p className="mt-7 max-w-[46ch] text-lead font-medium">Paste your proposal and Plotline marks every step that waits on the client. When one is late, they get a link with the new date and the reason.</p>
            <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-2">
              <Link to="/new" className={cn(button(), "min-h-14 px-8 text-lead")}>Make a plan</Link>
              <Link to="/sample" className={cn(button("quiet"), "hover:decoration-ink")}>Try the sample</Link>
            </div>
          </div>
          <div className="lg:w-[25rem]"><Sheet date={view.delivery} was={view.agreed} moved={view.moved} /></div>
        </div>
        <div className="bg-ink text-paper">
          <div className="gutter grid grid-cols-1 items-center gap-x-16 gap-y-4 py-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div>
              <label htmlFor="late" className="block font-display text-h3 leading-tight font-bold">The client sends the copy {late === 0 ? "on time" : `${count(late, "day")} late`}</label>
              <input id="late" type="range" min={0} max={10} value={late} onPointerDown={() => setHeld(true)} onChange={(event) => { setHeld(true); setLate(Number(event.target.value)); }} aria-valuetext={late === 0 ? "On time" : `${late} working days late`} className="on-dark mt-2 h-11 w-full" style={{ "--fill": `${late * 10}%`, "--rest": "var(--color-ink-soft)" } as CSSProperties} />
            </div>
            <p className="min-h-[4.75rem]" aria-live={held ? "polite" : "off"}>
              <strong className="block font-display text-h3 leading-tight font-bold">{view.moved === 0 ? "Delivery does not move" : `Delivery moves ${count(view.moved, "day")}`}</strong>
              <span className="mt-1 block">{late === 0 ? "Everything is on time." : view.moved === 0 ? "You were still on the wireframes, so nothing is held up." : `You used the first ${spare === 1 ? "day" : `${spare} days`} on the wireframes, so ${spare === 1 ? "it does" : "they do"} not count.`}</span>
            </p>
          </div>
        </div>
      </section>
      <section className="gutter section-y" aria-labelledby="moves">
        <h2 id="moves" className="max-w-[20ch] font-display text-h1 font-extrabold">A late file only moves the work that needed it</h2>
        <p className="mt-5 max-w-[58ch] text-lead">This is the project behind that date. Black work is yours and orange is the client's. Move the slider above and watch what follows.</p>
        <div className="mt-10"><PlotLine view={view} client="the client" until={until} /></div>
        <div className="mt-4"><LineKey client="the client" /></div>
      </section>
    </>
  );
}

function FromProposal() {
  const { steps, title, total } = useMemo(() => {
    const start = workdayFrom(localToday(), NONE);
    const read = checkPlanRead(readProposalWithRules(SAMPLE_PROPOSAL, start), SAMPLE_PROPOSAL);
    const project: Project = { title: "", client: "", from: "", startDate: start, daysOff: [], agreed: null, changes: [], steps: read.steps.map((step) => ({ ...step, doneOn: null, expectedOn: null, sentOn: null, reason: null })) };
    const { steps, delivery } = viewProject(project, start);
    return { steps, title: SAMPLE_PROPOSAL.split("\n")[0], total: daysBetween(start, delivery) + 1 };
  }, []);
  const from = steps[0].start;
  return (
    <section className="bg-mist" aria-labelledby="proposal">
      <div className="gutter section-y">
        <div className="grid grid-cols-1 items-end gap-x-16 gap-y-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <h2 id="proposal" className="max-w-[14ch] font-display text-h1 font-extrabold">Start with the proposal you already sent</h2>
          <p className="max-w-[48ch] text-lead">Each line becomes a step with a length and an owner. Plotline adds the approvals you forgot to ask for, and you check everything before it is used.</p>
        </div>
        <div className="mt-12 lg:grid lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
          <p className="rounded-t-panel bg-paper px-6 pt-7 pb-3 font-display text-h3 font-bold sm:px-8">{title}</p>
        </div>
        <ol>
          {steps.map((item, index) => {
            const { source, title: name, owner } = item.step;
            const left = (daysBetween(from, item.start) / total) * 100;
            const width = ((daysBetween(item.start, item.finish) + 1) / total) * 100;
            const before = left + width > 62;
            const last = index === steps.length - 1;
            return (
              <li key={item.step.id} className="lg:grid lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
                <div className={cn("flex items-center bg-paper px-6 py-2 sm:px-8", last && "lg:rounded-b-panel lg:pb-6")}>
                  {source ? <span>{source}</span> : <span className="font-semibold">{name}<span className="block text-meta font-normal">Added, because the proposal never asks for it</span></span>}
                </div>
                <div className={cn("bg-paper px-6 pb-4 lg:bg-transparent lg:py-1 lg:pr-0 lg:pl-8 sm:px-8", last && "rounded-b-panel pb-8 lg:pb-5")}>
                  <div className="relative h-5 lg:h-12">
                    <span aria-hidden="true" className={cn("absolute inset-y-0 rounded-control max-lg:rounded-pill", owner === "client" ? "bg-orange" : "bg-ink", !source && "border-[3px] border-dashed border-ink")} style={{ left: `${left}%`, width: `${width}%` }} />
                    <span className="absolute top-1/2 hidden -translate-y-1/2 px-3 font-semibold whitespace-nowrap lg:block" style={before ? { right: `${100 - left}%` } : { left: `${left + width}%` }}>{name} <span className="font-normal text-ink-soft">{count(item.step.days, "day")}</span></span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-6"><LineKey client="the client" /></div>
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
          <h2 id="client-side" className="max-w-[16ch] font-display text-h1 font-extrabold">A page your client will want to open</h2>
          <p className="mt-5 max-w-[48ch] text-lead">They get a link on their phone, with your name on it. This one works, so try it.</p>
          <dl className="mt-12">
            {clientPoints.map(([title, text]) => <div key={title} className="grid grid-cols-1 gap-x-8 gap-y-2 border-t border-ink-soft py-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"><dt className="font-display text-h3 leading-tight font-bold">{title}</dt><dd>{text}</dd></div>)}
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

/** The two sides of a delay, sized by the days each step added. */
function Split() {
  const [today] = useState(localToday);
  const view = viewProject(sampleProject(today), today);
  return (
    <section className="gutter section-y" aria-labelledby="split">
      <h2 id="split" className="font-display text-h1 font-extrabold">{count(view.moved, "day")} later. <span className="block">{view.movedBy.client} theirs, {view.movedBy.you} yours.</span></h2>
      <p className="mt-5 max-w-[60ch] text-lead">Every day of delay is counted once and given to the side that caused it. Your client sees the same count as you do, including the days that are yours.</p>
      <ul className="mt-12 flex flex-col gap-1.5 md:flex-row">
        {view.delays.map((delay) => (
          <li key={delay.key} style={{ flexGrow: delay.moved, flexBasis: `${delay.moved * 1.25}rem` }} className={cn("flex min-w-0 flex-col justify-between gap-6 rounded-panel p-5 md:min-h-72 md:min-w-44 md:p-6", delay.owner === "client" ? "bg-orange" : "bg-ink text-paper")}>
            <span className="font-display text-poster leading-[0.8] font-extrabold max-md:text-h1 md:text-[7rem]">+{delay.moved}</span>
            <span><strong className="block font-display text-h3 leading-tight font-bold">{delay.title}</strong><span className="mt-1 block">{delay.reason ?? "Still waiting"}</span></span>
          </li>
        ))}
      </ul>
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
      <h2 id="questions" className="font-display text-h1 font-extrabold">Questions</h2>
      <div className="border-t border-line">
        {faqs.map((item, index) => (
          <details key={item.q} open={index === 0} className="group border-b border-line">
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
          <h2 id="testers" className="font-display text-h1 font-extrabold">Waiting on a client right now? Help test Plotline</h2>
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
  return <><Hero /><FromProposal /><ClientSide /><Split /><Questions /><Testers /></>;
}
