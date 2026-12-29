import { useState } from "react";
import { Link } from "react-router-dom";
import { count, dayDate, localToday } from "../../shared/dates.js";
import { viewProject } from "../../shared/schedule.js";
import { button } from "../components/styles.js";
import { Button, Notice } from "../components/ui.js";
import { api, messageFrom, type Saved } from "../lib/api.js";
import { cn } from "../lib/cn.js";
import { useMeta } from "../lib/meta.js";
import { useLoad } from "../lib/use-load.js";

const OLD_KEY = "plotline-data";

function readOldPlots() {
  try {
    const value = localStorage.getItem(OLD_KEY);
    return value && value !== "[]" ? value : null;
  } catch {
    return null;
  }
}

/** Plotline used to save milestone plans in the browser. This hands them back. */
function OldPlots() {
  const [plots] = useState(readOldPlots);
  if (!plots) return null;
  const download = () => {
    const url = URL.createObjectURL(new Blob([plots], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "old-plotline-plans.json";
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="mt-12 rounded-panel bg-mist p-6">
      <p><strong>Looking for your milestone plans?</strong> Plotline no longer makes them. Yours are still saved in this browser.</p>
      <Button kind="quiet" className="px-0" onClick={download}>Download my old plans</Button>
    </div>
  );
}

function OtherDevice() {
  const [state, setState] = useState<{ link?: string; error?: string; copied?: boolean }>({});
  const show = async () => {
    try {
      const { key } = await api.workspace();
      if (key) setState({ link: `${window.location.origin}/open#${key}` });
    } catch (error) {
      setState({ error: messageFrom(error) });
    }
  };
  return (
    <div className="mt-12 max-w-[60ch]">
      <h2 className="font-display text-h3 font-bold">Use another device</h2>
      <p className="mt-1 text-ink-soft">There are no accounts yet, so your projects belong to this browser. A private link opens them somewhere else. Save it too: if you clear this browser, the link is the only way back.</p>
      {state.link ? (
        <div className="mt-3">
          <p className="rounded-control bg-mist p-4 text-meta break-all">{state.link}</p>
          <p className="mt-2 text-meta">Anyone with this link can read, change and delete your projects.</p>
          <Button kind="outline" className="mt-3" onClick={() => void navigator.clipboard.writeText(state.link!).then(() => setState({ ...state, copied: true }))}>{state.copied ? "Copied" : "Copy link"}</Button>
        </div>
      ) : <Button kind="outline" className="mt-3" onClick={() => void show()}>Show my private link</Button>}
      {state.error && <p role="alert" className="mt-2 font-semibold">{state.error}</p>}
    </div>
  );
}

function Row({ saved, today }: { saved: Saved; today: string }) {
  const { project } = saved;
  const view = viewProject(project, today);
  const current = view.steps.find((item) => item.state === "late") ?? view.steps.find((item) => item.state === "now");
  const sent = view.steps.find((item) => item.step.sentOn && !item.step.doneOn);
  const theirs = !sent && current?.step.owner === "client";
  const status = view.finished ? "Finished" : sent ? `Check: ${sent.step.title}` : current ? `${current.step.owner === "client" ? `Waiting on ${project.client}` : "With you"}: ${current.step.title}` : "Not started";
  return (
    <li className="border-b border-line">
      <Link to={`/project/${saved.id}`} className="grid grid-cols-1 items-center gap-x-8 gap-y-3 px-2 py-5 transition-colors hover:bg-mist md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_12rem]">
        <span className="min-w-0"><span className="block font-display text-h3 font-bold break-words">{project.title}</span><span className="text-ink-soft">{project.client}</span></span>
        <span><span className={cn("rounded-control box-decoration-clone px-2.5 py-1 font-semibold", theirs ? "bg-orange" : "bg-mist")}>{status}</span>{current && !sent && current.late > 0 && <span className="mt-1 block text-meta">{count(current.late, "working day")} past its date</span>}</span>
        <span className="md:text-right"><strong className="block">{dayDate(view.delivery)}</strong><span className="text-meta text-ink-soft">{!project.agreed ? "Not agreed yet" : view.moved === 0 ? "On the agreed date" : `${count(Math.abs(view.moved), "day")} ${view.moved > 0 ? "later" : "earlier"} than agreed`}</span></span>
      </Link>
    </li>
  );
}

export default function Projects() {
  useMeta("Projects | Plotline");
  const [today] = useState(localToday);
  const { data, error, reload } = useLoad("projects", (signal) => api.projects(signal));
  const projects = data?.projects;
  return (
    <div className="gutter py-10 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-h2 font-extrabold">Projects</h1>
        {projects && projects.length > 0 && <Link to="/new" className={button()}>New plan</Link>}
      </div>
      {error && <div className="mt-8 space-y-3"><Notice tone="error">{error}</Notice><Button kind="outline" onClick={reload}>Try again</Button></div>}
      {!data && !error && <p className="mt-8 text-ink-soft" role="status">Loading your projects</p>}
      {projects?.length === 0 && (
        <div className="mt-8 max-w-[52ch]">
          <p className="text-lead">Nothing here yet. Paste a proposal to make your first plan, or open the sample to see one in progress.</p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2"><Link to="/new" className={button()}>Make a plan</Link><Link to="/sample" className={button("outline")}>Open the sample project</Link></div>
        </div>
      )}
      {projects && projects.length > 0 && <ul className="mt-8 border-t border-line">{projects.map((saved) => <Row key={saved.id} saved={saved} today={today} />)}</ul>}
      <OldPlots />
      {projects && projects.length > 0 && <OtherDevice />}
    </div>
  );
}
