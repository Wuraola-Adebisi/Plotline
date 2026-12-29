import { FileText } from "lucide-react";
import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { localToday, workdayFrom } from "../../shared/dates.js";
import { SAMPLE_PROPOSAL } from "../../shared/sample.js";
import type { ReadPlan } from "../../shared/types.js";
import PlanEditor, { type Draft } from "../components/PlanEditor.js";
import { field } from "../components/styles.js";
import { Button, Field, Notice } from "../components/ui.js";
import { api, messageFrom } from "../lib/api.js";
import { cn } from "../lib/cn.js";
import { ACCEPTED, readTextFile } from "../lib/files.js";
import { rememberedName, rememberName } from "../lib/name.js";
import { newStep } from "../lib/steps.js";
import { useMeta } from "../lib/meta.js";

type Review = { draft: Draft; read?: { reader: string; plan: ReadPlan } };

export default function New() {
  useMeta("New plan | Plotline");
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [today] = useState(localToday);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"file" | "read" | null>(null);
  const [over, setOver] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  const start = workdayFrom(today, new Set());

  const show = (next: Review | null) => {
    setReview(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const load = async (file: File | undefined) => {
    if (!file) return;
    setBusy("file");
    setError(null);
    try {
      setText(await readTextFile(file));
    } catch (reason) {
      setError(messageFrom(reason));
    } finally {
      setBusy(null);
    }
  };
  const read = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!text.trim()) return setError("Paste a proposal or choose a file.");
    setBusy("read");
    setError(null);
    try {
      const { reader, plan } = await api.read(text, today);
      if (plan.steps.length === 0) setError("No steps found. Put each step on its own line, such as “Design, 5 days”, or add the steps by hand.");
      else show({ read: { reader, plan }, draft: { title: plan.title, client: plan.client, from: rememberedName(), startDate: plan.startDate ?? start, daysOff: [], steps: plan.steps.map(({ id, title, owner, days, after, source }) => ({ ...newStep(after), id, title, owner, days, source })) } });
    } catch (reason) {
      setError(messageFrom(reason));
    } finally {
      setBusy(null);
    }
  };

  if (review) {
    const { read: result, draft } = review;
    return (
      <div className="gutter py-10 lg:py-14">
        <h1 className="font-display text-h2 font-extrabold">{result ? "Check the plan" : "Build the plan"}</h1>
        <div className="mt-8">
          <PlanEditor
            initial={draft}
            notes={Object.fromEntries((result?.plan.steps ?? []).map((step) => [step.id, step.notes]))}
            promised={result?.plan.promised}
            submit="Save this plan"
            onCancel={() => show(null)}
            onSubmit={async (plan) => {
              rememberName(plan.from);
              const { id } = await api.create({ ...plan, read: result && { reader: result.reader, steps: result.plan.steps } });
              navigate(`/project/${id}`);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="gutter max-w-[64rem] py-10 lg:py-14">
      <h1 className="font-display text-h2 font-extrabold">New plan</h1>
      <p className="mt-3 max-w-[56ch] text-lead">Paste the proposal or the timeline you sent the client. It works best with one step per line.</p>
      <form noValidate className="mt-8" onSubmit={read}>
        <div
          onDragOver={(event) => { event.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(event: DragEvent) => { event.preventDefault(); setOver(false); void load(event.dataTransfer.files[0]); }}
          className={cn("mb-5 flex flex-wrap items-center gap-4 rounded-panel border-[1.5px] border-dashed border-ink-soft p-6", over ? "bg-orange-soft" : "bg-mist")}
        >
          <input ref={input} type="file" accept={ACCEPTED} className="hidden" onChange={(event) => { void load(event.target.files?.[0]); event.target.value = ""; }} />
          <Button kind="outline" disabled={busy !== null} onClick={() => input.current?.click()}><FileText size={18} aria-hidden="true" /> {busy === "file" ? "Opening the file" : "Choose a file"}</Button>
          <p className="text-meta">Or drop it here. PDF, Word or text.</p>
        </div>
        <Field label="Proposal">{(props) => <textarea {...props} className={cn(field, "min-h-72")} value={text} onChange={(event) => { setText(event.target.value); setError(null); }} placeholder={"Website redesign for Bloom Bakery\n\n1. Kickoff call (1 day)\n2. Client sends copy and photos (5 days)\n3. Design every page (6 days)"} />}</Field>
        {error && <div className="mt-4"><Notice tone="error">{error}</Notice></div>}
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button type="submit" disabled={busy !== null}>{busy === "read" ? "Reading the proposal" : "Build the plan"}</Button>
          <Button kind="outline" onClick={() => show({ draft: { title: "", client: "", from: rememberedName(), startDate: start, daysOff: [], steps: [newStep()] } })}>Add steps by hand</Button>
          {!text && <Button kind="quiet" onClick={() => setText(SAMPLE_PROPOSAL)}>Fill in a sample</Button>}
        </div>
      </form>
      <p className="mt-6 max-w-[56ch] text-meta text-ink-soft">The proposal is read once and not kept. Only the lines behind each step are saved with the plan.</p>
    </div>
  );
}
