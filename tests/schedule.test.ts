import { describe, expect, it } from "vitest";
import { addWorkdays, workdayFrom, workdaysBetween } from "../shared/dates.js";
import { draftMessage } from "../shared/message.js";
import { checkPlan, deliveryIf, describeDelay, plannedDelivery, viewProject } from "../shared/schedule.js";
import { lateCopy, sampleProject } from "../shared/sample.js";
import type { Project } from "../shared/types.js";

const MONDAY = "2027-01-04";
const off = new Set<string>();

describe("dates", () => {
  it("skips weekends and days off", () => {
    expect(addWorkdays("2027-01-08", 1, off)).toBe("2027-01-11");
    expect(addWorkdays("2027-01-08", 1, new Set(["2027-01-11"]))).toBe("2027-01-12");
    expect(workdayFrom("2027-01-09", off)).toBe("2027-01-11");
    expect(workdaysBetween("2027-01-08", "2027-01-12", off)).toBe(2);
    expect(workdaysBetween("2027-01-12", "2027-01-08", off)).toBe(-2);
  });
});

describe("schedule", () => {
  it("absorbs lateness while another step is still running", () => {
    const view = viewProject(lateCopy(MONDAY, 1), MONDAY);
    expect(view.moved).toBe(0);
    expect(describeDelay(view.delays[0])).toBe("Finished 1 working day late. This did not move delivery.");
  });

  it("moves only the steps that wait on the late one", () => {
    const onTime = viewProject(lateCopy(MONDAY, 0), MONDAY);
    const late = viewProject(lateCopy(MONDAY, 6), MONDAY);
    const finish = (view: typeof late, id: string) => view.steps.find((item) => item.step.id === id)!.finish;
    expect(finish(late, "wire-ok")).toBe(finish(onTime, "wire-ok"));
    expect(finish(late, "design")).toBe(addWorkdays(finish(onTime, "design"), 5, off));
    expect(late).toMatchObject({ moved: 5, movedBy: { client: 5, you: 0, scope: 0 } });
  });

  it("counts an open step as late only once its date has passed", () => {
    const project = lateCopy(MONDAY, 0);
    project.steps[0].doneOn = MONDAY;
    project.steps[1].doneOn = null;
    expect(viewProject(project, "2027-01-08").steps[1]).toMatchObject({ late: 0, state: "now" });
    expect(viewProject(project, "2027-01-13").steps[1]).toMatchObject({ late: 2, state: "late" });
  });

  it("stops the client's clock when they mark work as sent", () => {
    const project = lateCopy(MONDAY, 0);
    project.steps[0].doneOn = MONDAY;
    Object.assign(project.steps[1], { doneOn: null, sentOn: "2027-01-11" });
    const view = viewProject(project, "2027-01-11");
    expect(viewProject(project, "2027-01-20").steps[1].late).toBe(0);
    expect(draftMessage(project, view, null)).not.toContain("What is needed from you next");
  });

  it("tells the client what a date would do before they choose it", () => {
    const project = lateCopy(MONDAY, 0);
    project.steps[0].doneOn = MONDAY;
    project.steps[1].doneOn = null;
    expect(deliveryIf(project, MONDAY, "copy", "2027-01-12")).toBe(viewProject(project, MONDAY).delivery);
    expect(deliveryIf(project, MONDAY, "copy", "2027-01-19")).toBe("2027-02-18");
  });

  it("gives credit for early work", () => {
    const project = lateCopy(MONDAY, 0);
    project.steps[1].doneOn = "2027-01-06";
    project.steps[2].doneOn = "2027-01-06";
    expect(viewProject(project, "2027-01-06").movedBy.you).toBeLessThan(0);
  });

  it("splits any project into parts that add up to the whole", () => {
    let seed = 7;
    const random = (limit: number) => (seed = (seed * 48271) % 2147483647) % limit;
    for (let round = 0; round < 300; round += 1) {
      const project: Project = lateCopy(MONDAY, 0);
      const daysOff = random(2) ? [addWorkdays(MONDAY, random(20), off)] : [];
      Object.assign(project, { daysOff, agreed: null });
      const calendar = new Set(daysOff);
      const done = random(project.steps.length + 1);
      project.steps.forEach((step, index) => {
        step.doneOn = null;
        if (index < done) {
          const spot = viewProject(project, MONDAY).steps[index];
          step.doneOn = addWorkdays(spot.start, random(step.days + 6), calendar);
        }
      });
      const view = viewProject(project, addWorkdays(MONDAY, random(50), calendar));
      expect(view.movedBy.you + view.movedBy.client + view.movedBy.scope).toBe(view.moved);
    }
  });

  it("keeps the sample believable on any day", () => {
    for (let day = 0; day < 14; day += 1) {
      const today = new Date(Date.parse("2026-12-20T00:00:00Z") + day * 86_400_000).toISOString().slice(0, 10);
      const project = sampleProject(today);
      expect(project.agreed!.delivery).toBe(plannedDelivery(project));
      const view = viewProject(project, today);
      expect(view.movedBy.client).toBeGreaterThan(0);
      expect(view.steps.some((item) => item.step.owner === "client" && item.state !== "done")).toBe(true);
    }
  });

  it("refuses a plan that waits on itself", () => {
    const project = lateCopy(MONDAY, 0);
    project.steps[0].after = ["launch"];
    expect(checkPlan(project)).toMatch(/waits on a step that comes after it/);
  });

  it("writes an update from the numbers", () => {
    const project = lateCopy(MONDAY, 6);
    project.steps[1].reason = "Photos had to be retaken";
    const text = draftMessage(project, viewProject(project, MONDAY), "https://x.co/p/1");
    expect(text).toContain("Delivery is now Thursday, February 18, 2027, 5 working days after the date we agreed.");
    expect(text).toContain("- Send copy and photos: 5 working days later (Photos had to be retaken)");
    expect(text).toContain("https://x.co/p/1");
  });
});
