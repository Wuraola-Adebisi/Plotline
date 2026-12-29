import { addWorkdays, workdayFrom } from "./dates.js";
import type { Project, Step } from "./types.js";

export const SAMPLE_PROPOSAL = `Website redesign for Bloom Bakery

Thank you for the call. This covers a five-page site with online cake orders.

Timeline
1. Kickoff call (1 day)
2. Client sends copy and photos (5 days)
3. Wireframes for all pages, while you gather the copy (4 days)
4. Design every page (6 days)
5. Client approves the design (3 days)
6. Build the site and the order form (10 days)
7. Client checks the finished site (2 days)
8. Launch (1 day)

Pricing
50% deposit, 50% on launch.`;

const step = (id: string, title: string, owner: Step["owner"], days: number, after: string[]): Step => ({ id, title, owner, days, after, source: null, doneOn: null, expectedOn: null, sentOn: null, reason: null });

const plan = () => [
  step("kickoff", "Kickoff call", "you", 1, []),
  step("copy", "Send copy and photos", "client", 5, ["kickoff"]),
  step("wire", "Wireframes", "you", 4, ["kickoff"]),
  step("wire-ok", "Approve wireframes", "client", 2, ["wire"]),
  step("design", "Design every page", "you", 6, ["copy", "wire-ok"]),
  step("design-ok", "Approve the design", "client", 3, ["design"]),
  step("build", "Build the site", "you", 10, ["design-ok"]),
  step("check", "Check the finished site", "client", 2, ["build"]),
  step("launch", "Launch", "you", 1, ["check"]),
];

/** The homepage demo: a plan where only the copy arrives late. */
export function lateCopy(startDate: string, late: number): Project {
  const project: Project = { title: "Website redesign", client: "Bloom Bakery", from: "Fold Studio", startDate, daysOff: [], steps: plan(), agreed: null, changes: [] };
  const due = addWorkdays(startDate, 5, new Set());
  project.steps[1].doneOn = addWorkdays(due, late, new Set());
  return project;
}

/** A project part-way through, placed around today so the sample always looks live. */
export function sampleProject(today: string): Project {
  const none = new Set<string>();
  let start = workdayFrom(today, none);
  for (let left = 24; left > 0; left -= 1) {
    start = new Date(Date.parse(`${start}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    if ([0, 6].includes(new Date(`${start}T00:00:00Z`).getUTCDay())) left += 1;
  }
  const on = (days: number) => addWorkdays(start, days, none);
  const steps = plan();
  const done: [string, number, string?][] = [["kickoff", 0], ["wire", 4], ["wire-ok", 6], ["copy", 11, "Photos had to be retaken"], ["design", 18, "One extra day on the order form"]];
  for (const [id, day, reason] of done) Object.assign(steps.find((item) => item.id === id)!, { doneOn: on(day), reason: reason ?? null });
  return { title: "Website redesign", client: "Bloom Bakery", from: "Fold Studio", startDate: start, daysOff: [], steps, agreed: { on: start, delivery: on(28) }, changes: [] };
}
