import type { Project, ReadMessage, ReadPlan, Step } from "../../shared/types.js";

export type Saved = { id: string; version: number; shareToken: string | null; project: Project };
export type PlanInput = Pick<Project, "title" | "client" | "from" | "startDate" | "daysOff"> & { steps: Pick<Step, "id" | "title" | "owner" | "days" | "after" | "source">[] };
export type StepInput = Partial<Pick<Step, "doneOn" | "expectedOn" | "reason">> & { sentOn?: null };

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function call<T>(method: "GET" | "POST" | "DELETE", path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      signal,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError("Plotline could not be reached. Check your connection and try again.", 0);
  }
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !data) throw new ApiError(data?.error ?? "Something went wrong. Try again in a moment.", response.status);
  return data;
}

export const api = {
  read: (proposal: string, today: string) => call<{ reader: string; plan: ReadPlan }>("POST", "read", { proposal, today }),
  projects: (signal?: AbortSignal) => call<{ projects: Saved[] }>("GET", "projects", undefined, signal),
  project: (id: string, signal?: AbortSignal) => call<Saved>("GET", `projects/${id}`, undefined, signal),
  create: (input: PlanInput & { read?: { reader: string; steps: ReadPlan["steps"] } }) => call<{ id: string }>("POST", "projects", input),
  editPlan: (id: string, input: PlanInput & { version: number; reason: string; today: string }) => call<Saved>("POST", `projects/${id}/plan`, input),
  agree: (id: string, today: string) => call<Saved>("POST", `projects/${id}/agree`, { today }),
  step: (id: string, step: string, input: StepInput & { today: string }) => call<Saved>("POST", `projects/${id}/steps/${step}`, input),
  message: (id: string, message: string, today: string) => call<{ found: ReadMessage }>("POST", `projects/${id}/message`, { message, today }),
  share: (id: string, on: boolean) => call<{ shareToken: string | null }>(on ? "POST" : "DELETE", `projects/${id}/share`, on ? {} : undefined),
  remove: (id: string) => call("DELETE", `projects/${id}`),
  shared: (token: string, signal?: AbortSignal) => call<{ project: Project }>("GET", `shares/${token}`, undefined, signal),
  sent: (token: string, step: string, today: string, undo = false) => call<{ project: Project }>("POST", `shares/${token}/sent`, { step, today, undo }),
  expect: (token: string, step: string, date: string, today: string) => call<{ project: Project }>("POST", `shares/${token}/expect`, { step, date, today }),
  workspace: () => call<{ key: string | null }>("GET", "workspace"),
  openWorkspace: (key: string) => call("POST", "workspace/open", { key }),
  joinTesters: (input: { email: string; role: string; website: string }) => call("POST", "testers", input),
};

export const messageFrom = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again in a moment.");
