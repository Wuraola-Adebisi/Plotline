import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { InValue, Row } from "@libsql/client";
import { addDays, isDate, localToday, workdaysBetween } from "../shared/dates.js";
import { ReaderError } from "../shared/read/types.js";
import { checkPlan, LIMITS, plannedDelivery } from "../shared/schedule.js";
import type { Project, Step } from "../shared/types.js";
import { db, StorageError } from "./db.js";
import { pickReader, readMessage, readProposal } from "./reader.js";

const COOKIE = "plotline_ws";
const MAX_PROJECTS = 100;
const MAX_BODY = 400_000;

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const now = () => new Date().toISOString();

async function run(sql: string, args: InValue[] = []) {
  return (await db()).execute({ sql, args });
}

function readCookie(request: Request) {
  return (request.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{20,})`))?.[1] ?? null;
}

function cookieFor(key: string, request: Request) {
  const secure = new URL(request.url).protocol === "https:" || Boolean(process.env.VERCEL);
  return `${COOKIE}=${key}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure ? "; Secure" : ""}`;
}

async function findWorkspace(key: string | null) {
  if (!key) return null;
  const { rows } = await run("SELECT id FROM workspaces WHERE key_hash = ?", [hash(key)]);
  return rows[0] ? String(rows[0].id) : null;
}

type Input = Record<string, unknown>;

async function body(request: Request): Promise<Input> {
  // Only JSON is accepted, which also stops other sites posting plain forms here.
  if (!request.headers.get("content-type")?.includes("application/json")) throw new HttpError(415, "Send JSON.");
  const text = await request.text();
  if (text.length > MAX_BODY) throw new HttpError(413, "This is too long to save.");
  try {
    const value: unknown = JSON.parse(text);
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Input;
  } catch {
    // Falls through to the error below.
  }
  throw new HttpError(400, "The request could not be read.");
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Uses the visitor's own date, as long as it is a date that exists somewhere right now. */
function todayFrom(value: unknown) {
  const here = localToday();
  return isDate(value) && value >= addDays(here, -1) && value <= addDays(here, 1) ? value : here;
}

/** Reads a plan from a request. Progress is never taken from here, so an edit cannot rewrite history. */
function planFrom(input: Input, old: Step[] = []): Pick<Project, "title" | "client" | "from" | "startDate" | "daysOff" | "steps"> {
  const title = text(input.title, 100);
  const client = text(input.client, 80);
  if (!title) throw new HttpError(422, "Give the project a name.");
  if (!client) throw new HttpError(422, "Add the client's name.");
  const from = text(input.from, 80);
  if (!from) throw new HttpError(422, "Add your name or studio, so the client knows who this is from.");
  if (!isDate(input.startDate)) throw new HttpError(422, "Choose a start date.");
  if (!Array.isArray(input.steps)) throw new HttpError(422, "Add at least one step.");
  const known = new Map(old.map((step) => [step.id, step]));
  const steps = input.steps.slice(0, LIMITS.steps + 1).map((value: unknown): Step => {
    const item = (value && typeof value === "object" ? value : {}) as Input;
    const id = text(item.id, 40) || randomUUID();
    const before = known.get(id);
    return {
      id,
      title: text(item.title, 100),
      owner: item.owner === "client" ? "client" : "you",
      days: Number(item.days),
      after: Array.isArray(item.after) ? [...new Set(item.after.filter((after): after is string => typeof after === "string"))] : [],
      source: before ? before.source : text(item.source, 400) || null,
      doneOn: before?.doneOn ?? null,
      expectedOn: before?.expectedOn ?? null,
      sentOn: before?.sentOn ?? null,
      reason: before?.reason ?? null,
    };
  });
  const daysOff = Array.isArray(input.daysOff) ? [...new Set(input.daysOff.filter(isDate))].sort().slice(0, 60) : [];
  const plan = { title, client, from, startDate: input.startDate, daysOff, steps };
  const problem = checkPlan(plan);
  if (problem) throw new HttpError(422, problem);
  return plan;
}

const dataOf = (row: Row) => JSON.parse(String(row.data)) as Project;
const payload = (row: Row) => ({ id: String(row.id), version: Number(row.version), shareToken: row.share_token === null ? null : String(row.share_token), project: dataOf(row) });

async function ownProject(workspace: string | null, id: string) {
  const { rows } = await run("SELECT * FROM projects WHERE id = ? AND workspace_id = ?", [id, workspace ?? ""]);
  if (!rows[0]) throw new HttpError(404, "This project is not in your workspace.");
  return rows[0];
}

/** Saves only when nothing else changed the project in the meantime. */
async function save(row: Row, project: Project) {
  const result = await run("UPDATE projects SET data = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?", [JSON.stringify(project), now(), String(row.id), Number(row.version)]);
  if (result.rowsAffected === 0) throw new HttpError(409, "This project changed in another tab or on the client's side. Reload to see it, then try again.");
  const { rows } = await run("SELECT * FROM projects WHERE id = ?", [String(row.id)]);
  return json(payload(rows[0]));
}

async function sharedProject(token: string) {
  const { rows } = await run("SELECT * FROM projects WHERE share_token = ?", [token]);
  if (!rows[0]) throw new HttpError(404, "This link is off or does not exist. Ask the person who sent it for a new one.");
  return rows[0];
}

/** What a client may see. Proposal quotes stay private. */
const forClient = (project: Project): Project => ({ ...project, steps: project.steps.map((step) => ({ ...step, source: null })) });

async function route(request: Request, path: string[]): Promise<Response> {
  const method = request.method;
  const [area, id, action, part] = path;
  const key = readCookie(request);

  if (area === "health" && method === "GET") {
    await db();
    return json({ ok: true });
  }

  // Works before anything is saved, so it needs no workspace.
  if (area === "read" && method === "POST") {
    const input = await body(request);
    const proposal = typeof input.proposal === "string" ? input.proposal : "";
    if (!proposal.trim()) throw new HttpError(422, "Paste a proposal or choose a file.");
    if (proposal.length > LIMITS.proposal) throw new HttpError(422, "This proposal is over 100,000 characters. Paste only the part with the timeline.");
    return json({ reader: pickReader().id, plan: await readProposal(proposal, todayFrom(input.today)) });
  }

  if (area === "shares" && id && method === "GET") return json({ project: forClient(dataOf(await sharedProject(id))) });

  if (area === "shares" && id && action === "sent" && method === "POST") {
    const input = await body(request);
    const row = await sharedProject(id);
    const project = dataOf(row);
    const step = project.steps.find((item) => item.id === input.step);
    if (!step || step.owner !== "client" || step.doneOn) throw new HttpError(422, "This step is not waiting on you.");
    step.sentOn = input.undo === true ? null : todayFrom(input.today);
    await save(row, project);
    return json({ project: forClient(project) });
  }

  if (area === "shares" && id && action === "expect" && method === "POST") {
    const input = await body(request);
    const row = await sharedProject(id);
    const project = dataOf(row);
    const step = project.steps.find((item) => item.id === input.step);
    const today = todayFrom(input.today);
    if (!step || step.owner !== "client" || step.doneOn) throw new HttpError(422, "This step is not waiting on you.");
    if (!isDate(input.date) || input.date < today || input.date > addDays(today, 365)) throw new HttpError(422, "Choose today or a later date.");
    step.expectedOn = input.date;
    step.sentOn = null;
    await save(row, project);
    return json({ project: forClient(project) });
  }

  if (area === "testers" && method === "POST") {
    const input = await body(request);
    if (text(input.website, 100)) return json({ ok: true });
    const email = text(input.email, 200).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(422, "Enter an email address like name@example.com.");
    await run("INSERT INTO testers (email, role, created_at) VALUES (?, ?, ?) ON CONFLICT (email) DO UPDATE SET role = excluded.role", [email, text(input.role, 60), now()]);
    return json({ ok: true }, 201);
  }

  if (area === "workspace" && id === "open" && method === "POST") {
    const next = text((await body(request)).key, 100);
    if (!(await findWorkspace(next))) throw new HttpError(404, "This private link does not match any saved projects.");
    return json({ ok: true }, 200, { "set-cookie": cookieFor(next, request) });
  }

  const workspace = await findWorkspace(key);
  if (area === "workspace" && !id && method === "GET") return json({ key: workspace ? key : null });
  if (area !== "projects") throw new HttpError(404, "Nothing lives at this address.");

  if (!id && method === "GET") {
    if (!workspace) return json({ projects: [] });
    const { rows } = await run("SELECT * FROM projects WHERE workspace_id = ? ORDER BY updated_at DESC", [workspace]);
    return json({ projects: rows.map(payload) });
  }

  if (!id && method === "POST") {
    const input = await body(request);
    const plan = planFrom(input);
    if (workspace) {
      const { rows } = await run("SELECT COUNT(*) AS total FROM projects WHERE workspace_id = ?", [workspace]);
      if (Number(rows[0].total) >= MAX_PROJECTS) throw new HttpError(422, `A workspace holds ${MAX_PROJECTS} projects. Delete one to add another.`);
    }
    const newKey = workspace ? null : randomBytes(24).toString("base64url");
    const owner = workspace ?? randomUUID();
    const projectId = randomUUID();
    const time = now();
    const project: Project = { ...plan, agreed: null, changes: [] };
    const statements: { sql: string; args: InValue[] }[] = [
      { sql: "INSERT INTO projects (id, workspace_id, data, version, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)", args: [projectId, owner, JSON.stringify(project), time, time] },
    ];
    if (newKey) statements.unshift({ sql: "INSERT INTO workspaces (id, key_hash, created_at) VALUES (?, ?, ?)", args: [owner, hash(newKey), time] });
    const read = input.read as { reader?: unknown; steps?: unknown } | undefined;
    if (read && Array.isArray(read.steps)) {
      // Counts only. It shows how much of each plan people had to fix, with no text from the proposal.
      const original = read.steps as Partial<Step>[];
      const saved = new Map(plan.steps.map((step) => [step.id, step]));
      const same = original.filter((step) => {
        const now = saved.get(String(step.id));
        return now && now.title === step.title && now.owner === step.owner && now.days === step.days && now.after.join() === (Array.isArray(step.after) ? step.after.join() : "");
      }).length;
      const present = original.filter((step) => saved.has(String(step.id))).length;
      statements.push({ sql: "INSERT INTO plan_reads (project_id, reader, read_steps, kept, edited, removed, added, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", args: [projectId, text(read.reader, 40), original.length, same, present - same, original.length - present, plan.steps.length - present, time] });
    }
    await (await db()).batch(statements, "write");
    return json({ id: projectId }, 201, newKey ? { "set-cookie": cookieFor(newKey, request) } : {});
  }

  if (!id) throw new HttpError(405, "That is not possible here.");
  const row = await ownProject(workspace, id);
  const project = dataOf(row);

  if (!action && method === "GET") return json(payload(row));

  if (!action && method === "DELETE") {
    await (await db()).batch([{ sql: "DELETE FROM plan_reads WHERE project_id = ?", args: [id] }, { sql: "DELETE FROM projects WHERE id = ?", args: [id] }], "write");
    return json({ ok: true });
  }

  if (action === "plan" && method === "POST") {
    const input = await body(request);
    if (input.version !== Number(row.version)) throw new HttpError(409, "This project changed while you were editing. Reload to see it, then try again.");
    const plan = planFrom(input, project.steps);
    const lost = project.steps.find((step) => step.doneOn && !plan.steps.some((item) => item.id === step.id));
    if (lost) throw new HttpError(422, `"${lost.title}" is already done. Reopen it before you remove it.`);
    const next: Project = { ...project, ...plan };
    if (project.agreed) {
      const days = workdaysBetween(plannedDelivery(project), plannedDelivery(plan), new Set(plan.daysOff));
      const reason = text(input.reason, 160);
      if (days !== 0 && !reason) throw new HttpError(422, `This moves the agreed plan by ${Math.abs(days)} working ${Math.abs(days) === 1 ? "day" : "days"}. Say why, because the client will see it.`);
      if (days !== 0) next.changes = [...project.changes, { on: todayFrom(input.today), reason, days }];
    }
    return save(row, next);
  }

  if (action === "agree" && method === "POST") {
    const input = await body(request);
    if (project.agreed) throw new HttpError(422, "The plan is already agreed.");
    project.agreed = { on: todayFrom(input.today), delivery: plannedDelivery(project) };
    return save(row, project);
  }

  if (action === "steps" && part && method === "POST") {
    const input = await body(request);
    const step = project.steps.find((item) => item.id === part);
    if (!step) throw new HttpError(404, "This step is no longer in the plan.");
    const today = todayFrom(input.today);
    if ("doneOn" in input) {
      const doneOn = isDate(input.doneOn) ? input.doneOn : null;
      if (input.doneOn !== null && (!doneOn || doneOn > today)) throw new HttpError(422, "Choose today or an earlier date.");
      step.doneOn = doneOn;
      step.expectedOn = null;
      if (input.doneOn === null) step.sentOn = null;
    }
    if ("expectedOn" in input) {
      const expectedOn = isDate(input.expectedOn) ? input.expectedOn : null;
      if (input.expectedOn !== null && (!expectedOn || expectedOn < today)) throw new HttpError(422, "Choose today or a later date.");
      if (step.doneOn) throw new HttpError(422, "This step is already done.");
      step.expectedOn = expectedOn;
    }
    // Sends the step back when what arrived was not complete.
    if (input.sentOn === null) step.sentOn = null;
    if ("reason" in input) step.reason = text(input.reason, 160) || null;
    return save(row, project);
  }

  if (action === "message" && method === "POST") {
    const input = await body(request);
    const message = text(input.message, 5000);
    if (!message) throw new HttpError(422, "Paste what the client wrote.");
    const open = project.steps.filter((step) => step.owner === "client" && !step.doneOn).map(({ id, title }) => ({ id, title }));
    const today = todayFrom(input.today);
    const found = open.length ? await readMessage(message, open, today) : null;
    return json({ found: found && found.date >= today ? found : null });
  }

  if (action === "share" && (method === "POST" || method === "DELETE")) {
    const token = method === "POST" ? (row.share_token === null ? randomBytes(18).toString("base64url") : String(row.share_token)) : null;
    await run("UPDATE projects SET share_token = ? WHERE id = ?", [token, id]);
    return json({ shareToken: token });
  }

  throw new HttpError(404, "Nothing lives at this address.");
}

/** One handler for every /api request. Vite calls it locally and api/index.ts calls it on Vercel. */
export async function handle(request: Request, pathname = new URL(request.url).pathname): Promise<Response> {
  const path = pathname.replace(/^\/?(?:api\/)?/, "").split("/").filter(Boolean);
  try {
    return await route(request, path);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    if (error instanceof StorageError) return json({ error: error.message }, 503);
    if (error instanceof ReaderError) {
      console.error("[reader]", error.message);
      return json({ error: "This could not be read. Nothing was saved. Try again, or add the steps by hand." }, 502);
    }
    console.error("[api]", error);
    return json({ error: "Something went wrong on our side. Try again in a moment." }, 500);
  }
}
