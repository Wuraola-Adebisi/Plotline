import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, expect, it } from "vitest";
import { addDays, localToday, workdayFrom } from "../shared/dates.js";
import { SAMPLE_PROPOSAL } from "../shared/sample.js";
import type { ReadStep, Step } from "../shared/types.js";

let handle: typeof import("../server/app.js").handle;
beforeAll(async () => {
  process.env.TURSO_DATABASE_URL = `file:${join(mkdtempSync(join(tmpdir(), "plotline-")), "test.db").replaceAll("\\", "/")}`;
  ({ handle } = await import("../server/app.js"));
});

async function call(method: string, path: string, options: { body?: unknown; cookie?: string } = {}) {
  const response = await handle(
    new Request(`http://localhost/api/${path}`, {
      method,
      headers: { ...(options.body === undefined ? {} : { "content-type": "application/json" }), ...(options.cookie ? { cookie: options.cookie } : {}) },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
  );
  return { status: response.status, body: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] };
}

const today = localToday();
async function create(cookie?: string) {
  const { reader, plan } = (await call("POST", "read", { body: { proposal: SAMPLE_PROPOSAL, today } })).body;
  const made = await call("POST", "projects", { cookie, body: { title: plan.title, client: plan.client, from: "Fold Studio", startDate: workdayFrom(today, new Set()), daysOff: [], steps: plan.steps, read: { reader, steps: plan.steps } } });
  expect(made.status).toBe(201);
  return { id: made.body.id as string, cookie: made.cookie ?? cookie!, steps: plan.steps as ReadStep[] };
}

it("runs a project from proposal to client link", async () => {
  const { id, cookie, steps } = await create();
  const project = (path = "", body?: unknown) => call(body === undefined ? "GET" : "POST", `projects/${id}${path}`, { cookie, body });

  const agreed = await project("/agree", { today });
  expect(agreed.body.project.agreed.on).toBe(today);
  expect((await project("/agree", { today })).status).toBe(422);

  expect((await project("/steps/s1", { doneOn: addDays(today, 2), today })).status).toBe(422);
  const done = await project("/steps/s1", { doneOn: today, today });
  expect(done.body.project.steps[0].doneOn).toBe(today);

  // A change that moves the agreed date needs a reason, and progress survives the edit.
  const longer = steps.map((step) => (step.id === "s6" ? { ...step, days: 13 } : step));
  const edit = { title: "Website redesign", client: "Bloom Bakery", from: "Fold Studio", startDate: done.body.project.startDate, daysOff: [], steps: longer, version: done.body.version, today };
  expect((await project("/plan", edit)).body.error).toMatch(/Say why/);
  const changed = await project("/plan", { ...edit, reason: "Added a blog" });
  expect(changed.body.project).toMatchObject({ changes: [{ reason: "Added a blog", days: 3 }], agreed: agreed.body.project.agreed });
  expect(changed.body.project.steps[0].doneOn).toBe(today);
  expect((await project("/plan", { ...edit, reason: "Stale" })).status).toBe(409);
  expect((await project("/plan", { ...edit, steps: longer.slice(1).map((step) => ({ ...step, after: [] })), version: changed.body.version, reason: "x" })).body.error).toMatch(/already done/);

  const token = (await project("/share", {})).body.shareToken as string;
  const seen = await call("GET", `shares/${token}`);
  expect(seen.body.project.steps.every((step: Step) => step.source === null)).toBe(true);
  expect((await call("POST", `shares/${token}/sent`, { body: { step: "s3", today } })).status).toBe(422);
  expect((await call("POST", `shares/${token}/sent`, { body: { step: "s2", today } })).body.project.steps[1].sentOn).toBe(today);
  expect((await project()).body.project.steps[1].sentOn).toBe(today);

  const promise = await call("POST", `shares/${token}/expect`, { body: { step: "s5", date: addDays(today, 20), today } });
  expect(promise.body.project.steps.find((step: Step) => step.id === "s5").expectedOn).toBe(addDays(today, 20));
  expect((await call("POST", `shares/${token}/expect`, { body: { step: "s5", date: addDays(today, -1), today } })).status).toBe(422);

  expect((await project("/message", { message: "We will approve the design in two weeks", today })).body.found).toMatchObject({ date: addDays(today, 14) });
  await call("DELETE", `projects/${id}/share`, { cookie });
  expect((await call("GET", `shares/${token}`)).status).toBe(404);
  await call("DELETE", `projects/${id}`, { cookie });
  expect((await project()).status).toBe(404);
});

it("keeps workspaces apart and opens one on another device", async () => {
  const mine = await create();
  const theirs = await create();
  expect((await call("GET", `projects/${mine.id}`, { cookie: theirs.cookie })).status).toBe(404);
  expect((await call("DELETE", `projects/${mine.id}`)).status).toBe(404);
  const { key } = (await call("GET", "workspace", { cookie: mine.cookie })).body;
  const moved = await call("POST", "workspace/open", { body: { key } });
  expect((await call("GET", "projects", { cookie: moved.cookie })).body.projects[0].id).toBe(mine.id);
  expect((await call("POST", "workspace/open", { body: { key: "not-a-real-key-at-all-1234" } })).status).toBe(404);
});

it("explains bad input", async () => {
  expect((await call("POST", "read", { body: { proposal: " " } })).status).toBe(422);
  expect((await call("POST", "projects", { body: { title: "A", client: "B", from: "C", startDate: today, steps: [{ id: "a", title: "", days: 2, after: [] }] } })).body.error).toBe("Give step 1 a name.");
  expect((await call("POST", "testers", { body: { email: "nope" } })).status).toBe(422);
  expect((await call("POST", "testers", { body: { email: "a@b.co", role: "Freelancer" } })).status).toBe(201);
});

it("reports a failed read", async () => {
  process.env.PLOTLINE_FAIL_READS = "1";
  const failed = await call("POST", "read", { body: { proposal: SAMPLE_PROPOSAL, today } });
  delete process.env.PLOTLINE_FAIL_READS;
  expect(failed.status).toBe(502);
});
