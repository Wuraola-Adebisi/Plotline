import { count, dayDate, longDate } from "./dates.js";
import type { View } from "./schedule.js";
import type { Project } from "./types.js";

/** Drafts the update a freelancer sends with the link. Every date and count comes from the schedule. */
export function draftMessage(project: Project, view: View, link: string | null) {
  const lines: string[] = [`Hi ${project.client},`, ""];
  const days = (value: number) => count(value, "working day");
  if (view.finished) lines.push(`${project.title} is finished. Thank you for working on it with us.`);
  else if (view.moved > 0) {
    lines.push(`A quick update on ${project.title}. Delivery is now ${longDate(view.delivery)}, ${days(view.moved)} after the date we agreed.`, "");
    lines.push("What moved it:");
    for (const delay of view.delays.filter((item) => item.moved !== 0)) {
      const amount = `${days(Math.abs(delay.moved))} ${delay.moved > 0 ? "later" : "earlier"}`;
      lines.push(`- ${delay.title}: ${amount}${delay.reason ? ` (${delay.reason})` : ""}`);
    }
  } else lines.push(`A quick update on ${project.title}. We are on track to deliver on ${longDate(view.delivery)}.`);

  const waiting = view.steps.filter((item) => item.step.owner === "client" && !item.step.sentOn && (item.state === "now" || item.state === "late"));
  if (waiting.length) {
    lines.push("", "What is needed from you next:");
    for (const item of waiting) lines.push(`- ${item.step.title}, ${item.state === "late" ? `was due ${dayDate(item.due)}` : `by ${dayDate(item.due)}`}`);
  }
  if (link) lines.push("", waiting.length ? `You can see the plan, or pick a date that works for you, here: ${link}` : `The full plan is here: ${link}`);
  lines.push("", project.from);
  return lines.join("\n");
}
