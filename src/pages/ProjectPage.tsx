import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { dayDate, localToday } from "../../shared/dates.js";
import { plannedDelivery, viewProject } from "../../shared/schedule.js";
import PlanEditor from "../components/PlanEditor.js";
import ProjectView from "../components/ProjectView.js";
import { button } from "../components/styles.js";
import { Button, Dialog, Notice } from "../components/ui.js";
import { api, messageFrom, type Saved } from "../lib/api.js";
import { useMeta } from "../lib/meta.js";
import { useLoad } from "../lib/use-load.js";

function ShareDialog({ saved, open, onClose, onToken, onAgree }: { saved: Saved; open: boolean; onClose: () => void; onToken: (token: string | null) => void; onAgree: () => Promise<void> }) {
  const [state, setState] = useState<{ busy?: boolean; error?: string; copied?: boolean }>({});
  const { project } = saved;
  const link = saved.shareToken ? `${window.location.origin}/p/${saved.shareToken}` : null;
  const act = async (work: () => Promise<void>) => {
    setState({ busy: true });
    try {
      await work();
      setState({});
    } catch (error) {
      setState({ error: messageFrom(error) });
    }
  };
  const change = (on: boolean) => act(async () => onToken((await api.share(saved.id, on)).shareToken));
  return (
    <Dialog open={open} onClose={onClose} title={`Share with ${project.client}`}>
      <p>They see what you need from them, the delivery date and why it moved, on both sides. They can mark work as sent or give you a new date. Lines from your proposal stay private.</p>
      {link && <p className="mt-4 rounded-control bg-mist p-4 text-meta break-all">{link}</p>}
      {state.error && <p role="alert" className="mt-3 font-semibold">{state.error}</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        {link ? (
          <>
            <Button onClick={() => void navigator.clipboard.writeText(link).then(() => setState({ copied: true }), () => setState({ error: "Copying is blocked here. Select the link and copy it yourself." }))}>{state.copied ? "Copied" : "Copy link"}</Button>
            <a href={link} target="_blank" rel="noreferrer" className={button("outline")}>See their page</a>
            <Button kind="quiet" disabled={state.busy} onClick={() => void change(false)}>Turn the link off</Button>
          </>
        ) : <Button disabled={state.busy} onClick={() => void change(true)}>Create a link</Button>}
        <Button kind="quiet" onClick={onClose}>Close</Button>
      </div>
      {!project.agreed && (
        <div className="mt-6 border-t border-line pt-5">
          <p><strong>Has {project.client} agreed to {dayDate(plannedDelivery(project))}?</strong> Lock it in, and every later move is measured from that date.</p>
          <Button kind="orange" className="mt-3" disabled={state.busy} onClick={() => void act(onAgree)}>They agreed to this date</Button>
        </div>
      )}
    </Dialog>
  );
}

export default function ProjectPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [today] = useState(localToday);
  const { data: saved, error, reload, patch } = useLoad(id, (signal) => api.project(id, signal));
  const [dialog, setDialog] = useState<"share" | "delete" | null>(null);
  const [editing, setEditing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const view = useMemo(() => (saved ? viewProject(saved.project, today) : null), [saved, today]);
  useMeta(saved ? `${saved.project.title} | Plotline` : "Project | Plotline");

  if (error) {
    return (
      <div className="gutter max-w-[46rem] space-y-4 py-16">
        <h1 className="font-display text-h2 font-extrabold">This project did not open</h1>
        <Notice tone="error">{error}</Notice>
        <div className="flex flex-wrap gap-x-5 gap-y-2"><Button onClick={reload}>Try again</Button><Link to="/projects" className={button("outline")}>See your projects</Link></div>
      </div>
    );
  }
  if (!saved || !view) return <p className="gutter py-16 text-ink-soft" role="status">Opening the project</p>;

  const { project } = saved;
  const update = (next: Saved) => patch(() => next);
  const edit = (on: boolean) => {
    setEditing(on);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const agree = async () => {
    setProblem(null);
    update(await api.agree(id, today));
  };

  if (editing) {
    return (
      <div className="gutter py-10 lg:py-14">
        <h1 className="font-display text-h2 font-extrabold">Change the plan</h1>
        {project.agreed && <p className="mt-3 max-w-[60ch] text-lead">{project.client} agreed to this plan. If your change moves delivery, it is listed as a plan change.</p>}
        <div className="mt-8">
          <PlanEditor initial={project} agreed={Boolean(project.agreed)} submit="Save the changes" onCancel={() => edit(false)} onSubmit={async (plan, reason) => {
            update(await api.editPlan(id, { ...plan, reason, version: saved.version, today }));
            edit(false);
          }} />
        </div>
      </div>
    );
  }

  return (
    <>
      <ProjectView
        project={project}
        view={view}
        today={today}
        link={saved.shareToken ? `${window.location.origin}/p/${saved.shareToken}` : null}
        actions={
          <>
            <Button onClick={() => setDialog("share")}>Share</Button>
            <Button kind="outline" onClick={() => edit(true)}>Change the plan</Button>
            <Button kind="quiet" onClick={() => setDialog("delete")}>Delete</Button>
          </>
        }
        notice={
          <>
            {problem && <Notice tone="error">{problem}</Notice>}
            {!project.agreed && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-control bg-mist px-5 py-4">
                <p className="flex-1 basis-72"><strong>Lock the date once {project.client} agrees.</strong> Later moves are measured from it.</p>
                <Button kind="outline" onClick={() => void agree().catch((reason: unknown) => setProblem(messageFrom(reason)))}>They agreed to {dayDate(plannedDelivery(project))}</Button>
              </div>
            )}
          </>
        }
        onStep={async (step, input) => update(await api.step(id, step, { ...input, today }))}
        onMessage={async (text) => (await api.message(id, text, today)).found}
      />
      <ShareDialog saved={saved} open={dialog === "share"} onClose={() => setDialog(null)} onAgree={agree} onToken={(shareToken) => patch((current) => ({ ...current, shareToken }))} />
      <Dialog open={dialog === "delete"} onClose={() => setDialog(null)} title={`Delete ${project.title}?`}>
        <p>This removes the plan, its history and the client link. It cannot be undone.</p>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
          <Button onClick={() => void api.remove(id).then(() => navigate("/projects"), (reason: unknown) => { setDialog(null); setProblem(messageFrom(reason)); })}>Delete this project</Button>
          <Button kind="quiet" onClick={() => setDialog(null)}>Keep it</Button>
        </div>
      </Dialog>
    </>
  );
}
