import { describe, expect, it } from "vitest";
import { messagePrompt, parseAnswer, proposalPrompt } from "../server/bedrock.js";
import { pickReader, readMessage, readProposal } from "../server/reader.js";
import { checkMessageRead, checkPlanRead } from "../shared/read/check.js";
import { findDate } from "../shared/read/rules.js";
import { SAMPLE_PROPOSAL } from "../shared/sample.js";

const TODAY = "2026-12-29"; // a Tuesday
const steps = async (text: string) => (await readProposal(text, TODAY)).steps.map((step) => [step.owner, step.days, step.title]);

describe("proposals", () => {
  it("reads the sample and suggests the approval it forgot", async () => {
    const plan = await readProposal(SAMPLE_PROPOSAL, TODAY);
    expect(plan).toMatchObject({ title: "Website redesign", client: "Bloom Bakery" });
    expect(plan.steps.map((step) => [step.owner, step.days, step.title])).toEqual([
      ["you", 1, "Kickoff call"],
      ["client", 5, "Send copy and photos"],
      ["you", 4, "Wireframes for all pages"],
      ["client", 3, "Approve wireframes for all pages"],
      ["you", 6, "Design every page"],
      ["client", 3, "Approve the design"],
      ["you", 10, "Build the site and the order form"],
      ["client", 2, "Check the finished site"],
      ["you", 1, "Launch"],
    ]);
    expect(plan.steps[2].after).toEqual(["s1"]);
    expect(plan.steps[4].after).toEqual(["s2", "rs3"]);
    expect(plan.steps[3].source).toBeNull();
  });

  it("reads weeks, labels, a start date and a promised date", async () => {
    const plan = await readProposal("# Brand film proposal\nClient: Adeyemi Foods\nWe start on 11 January.\n\n## Process\n- Week 1: Discovery and script\n- Weeks 2-3: Shoot and first cut\n- You send feedback within 3 days\n- We send you the finished film\n\nThe film will be delivered by February 19.\n\n## Investment\n- $4,000 in two payments", TODAY);
    expect(plan).toMatchObject({ client: "Adeyemi Foods", startDate: "2027-01-11", promised: { date: "2027-02-19" } });
    expect(plan.steps.map((step) => [step.owner, step.days])).toEqual([["you", 5], ["you", 10], ["client", 3], ["you", 5]]);
  });

  it("falls back to sentences and leaves the price out", async () => {
    expect(await steps("Logo design for Kora\nWe will begin with a short workshop. Then we design three concepts over two weeks. You choose one. The fee is $900.")).toEqual([
      ["you", 3, "Begin with a short workshop"],
      ["you", 10, "Design three concepts"],
      ["client", 3, "Choose one"],
    ]);
  });
});

describe("messages", () => {
  const open = [{ id: "copy", title: "Send copy and photos" }, { id: "ok", title: "Approve the design" }];
  it("finds the step and the date", async () => {
    expect(await readMessage("Sorry! The photos are taking longer, we will send them next Tuesday.", open, TODAY)).toMatchObject({ stepId: "copy", date: "2027-01-05" });
    expect(await readMessage("Design is with my partner. We can approve by Jan 8.", open, TODAY)).toMatchObject({ stepId: "ok", date: "2027-01-08" });
  });
  it("says nothing when there is nothing to find", async () => {
    expect(await readMessage("Hello, how are you?", open, TODAY)).toBeNull();
  });
  it("reads the ways people write dates", () => {
    const cases = { tomorrow: "2026-12-30", "on Friday": "2027-01-01", "in two weeks": "2027-01-12", "3rd of February": "2027-02-03", "Jan 8, 2028": "2028-01-08", "end of the week": "2027-01-01", "next week": "2027-01-08", "February 30": null };
    for (const [text, date] of Object.entries(cases)) expect([text, findDate(text, TODAY)]).toEqual([text, date]);
  });
});

describe("quote check", () => {
  const step = (source: string | null) => ({ steps: [{ id: "a", title: "Design", owner: "you", days: 4, after: ["ghost"], source, notes: [] }] });
  it("marks a step as suggested when its line is not in the proposal", () => {
    const [made] = checkPlanRead(step("Design everything twice"), "Design, 4 days").steps;
    expect(made).toMatchObject({ source: null, after: [], notes: ["Suggested. The proposal does not mention it."] });
    expect(checkPlanRead(step("Design, 4 days"), "Design,  4 days").steps[0].source).toBe("Design, 4 days");
  });
  it("drops a date whose sentence the client never wrote", () => {
    expect(checkMessageRead({ stepId: "a", date: "2027-01-08", source: "By Friday" }, "Soon", [{ id: "a" }])).toBeNull();
  });
  it("rejects an answer with no steps", () => {
    expect(() => checkPlanRead({}, "x")).toThrow(/wrong format/);
  });
});

describe("Bedrock slot", () => {
  it("has prompts ready and says it is not connected", async () => {
    expect(proposalPrompt("Design", TODAY).user).toContain("<proposal>\nDesign");
    expect(messagePrompt("Soon", [{ id: "a", title: "Copy" }], TODAY).user).toContain("Copy");
    expect(parseAnswer('Sure:\n{"steps": []}')).toEqual({ steps: [] });
    await expect(readProposal("Design", TODAY, pickReader("bedrock"))).rejects.toThrow(/not connected/);
  });
});
