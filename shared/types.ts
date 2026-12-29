export type Owner = "you" | "client";

export type Step = {
  id: string;
  title: string;
  owner: Owner;
  /** Working days the step takes. */
  days: number;
  /** Steps that have to finish first. They always come earlier in the list. */
  after: string[];
  /** The line of the proposal this came from. Null when Plotline suggested it or it was added by hand. */
  source: string | null;
  doneOn: string | null;
  /** A date someone has promised for a step that is still open. */
  expectedOn: string | null;
  /** Set when the client says it is sent and it still needs a look. */
  sentOn: string | null;
  /** Shown to the client next to a delay. */
  reason: string | null;
};

/** A change to the plan after it was agreed, such as an extra page. */
export type PlanChange = { on: string; reason: string; days: number };

export type Project = {
  title: string;
  client: string;
  /** The freelancer or studio, as the client knows them. */
  from: string;
  startDate: string;
  daysOff: string[];
  steps: Step[];
  agreed: { on: string; delivery: string } | null;
  changes: PlanChange[];
};

export type ReadStep = Pick<Step, "id" | "title" | "owner" | "days" | "after" | "source"> & {
  /** Plain notes for the person checking the plan, such as "The proposal gives no length". */
  notes: string[];
};

export type ReadPlan = {
  title: string;
  client: string;
  startDate: string | null;
  /** A delivery date promised in the proposal, with the line it came from. */
  promised: { date: string; source: string } | null;
  steps: ReadStep[];
};

export type ReadMessage = { stepId: string; date: string; source: string } | null;
