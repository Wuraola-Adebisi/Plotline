import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { localToday } from "../../shared/dates.js";
import { viewProject } from "../../shared/schedule.js";
import type { Project } from "../../shared/types.js";
import ClientView from "../components/ClientView.js";
import { Button, Notice } from "../components/ui.js";
import { api, messageFrom } from "../lib/api.js";
import { useMeta } from "../lib/meta.js";
import { useLoad } from "../lib/use-load.js";

/** The page behind a client link. It carries the freelancer's name and none of Plotline's own menu. */
export default function Shared() {
  const { token = "" } = useParams();
  const [today] = useState(localToday);
  const { data, error, reload, patch } = useLoad(token, (signal) => api.shared(token, signal));
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});
  useMeta(data ? `${data.project.title}, from ${data.project.from}` : "Your project");

  const act = async (work: () => Promise<{ project: Project }>) => {
    setState({ busy: true });
    try {
      const next = await work();
      patch(() => next);
      setState({});
    } catch (reason) {
      setState({ error: messageFrom(reason) });
    }
  };

  return (
    <div className="mx-auto flex min-h-svh max-w-[40rem] flex-col px-5 sm:px-8">
      <header className="border-b border-line py-5">
        <p className="font-bold">{data ? data.project.from : "Your project"}</p>
        {data && <p className="text-meta text-ink-soft">for {data.project.client}</p>}
      </header>
      <main className="flex-1 py-9 sm:py-12">
        {error && <div className="space-y-4"><h1 className="font-display text-h2 font-extrabold">This link does not open a project</h1><Notice tone="error">{error}</Notice><Button kind="outline" onClick={reload}>Try again</Button></div>}
        {!data && !error && <p className="text-ink-soft" role="status">Opening your project</p>}
        {state.error && <div className="mb-6"><Notice tone="error">{state.error}</Notice></div>}
        {data && <ClientView project={data.project} view={viewProject(data.project, today)} today={today} busy={state.busy} onSent={(step, undo) => void act(() => api.sent(token, step, today, undo))} onExpect={(step, date) => void act(() => api.expect(token, step, date, today))} />}
      </main>
      <footer className="border-t border-line py-6 text-meta text-ink-soft">
        {data && <p>Something wrong here? Reply to {data.project.from} wherever you usually talk.</p>}
        <p className="mt-1">Plan kept in <Link to="/" className="font-semibold text-ink underline underline-offset-4">Plotline</Link>. <Link to="/privacy" className="underline underline-offset-4">Privacy</Link></p>
      </footer>
    </div>
  );
}
