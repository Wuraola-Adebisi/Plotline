import { isDate } from "../dates.js";
import { LIMITS } from "../schedule.js";
import type { ReadMessage, ReadPlan, ReadStep } from "../types.js";
import { ReaderError } from "./types.js";

const record = (value: unknown): Record<string, unknown> | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
const string = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const flatten = (value: string) => value.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();

/**
 * The gate between any reader and the product. A step that claims to come from
 * the proposal has to quote it. If the quote is not there, the step stays but is
 * marked as a suggestion, so nobody mistakes a guess for something agreed.
 */
export function checkPlanRead(raw: unknown, proposal: string): ReadPlan {
  const source = record(raw);
  if (!source || !Array.isArray(source.steps)) throw new ReaderError("The plan came back in the wrong format.");
  const text = flatten(proposal);
  const quoted = (value: unknown) => {
    const line = string(value, 400);
    return line && text.includes(flatten(line)) ? line : null;
  };
  const steps: ReadStep[] = [];
  const ids = new Set<string>();
  for (const value of source.steps.slice(0, LIMITS.steps)) {
    const item = record(value);
    const id = string(item?.id, 40);
    const title = string(item?.title, 100);
    if (!item || !id || ids.has(id) || !title) continue;
    const days = Math.round(Number(item.days));
    const line = quoted(item.source);
    const notes = Array.isArray(item.notes) ? item.notes.flatMap((note) => string(note, 160) || []).slice(0, 3) : [];
    if (!line && notes.length === 0) notes.push("Suggested. The proposal does not mention it.");
    steps.push({
      id,
      title,
      owner: item.owner === "client" ? "client" : "you",
      days: Number.isFinite(days) ? Math.min(LIMITS.days, Math.max(1, days)) : 3,
      after: Array.isArray(item.after) ? [...new Set(item.after.filter((before): before is string => typeof before === "string" && ids.has(before)))] : [],
      source: line,
      notes,
    });
    ids.add(id);
  }
  const promised = record(source.promised);
  const promise = quoted(promised?.source);
  return {
    title: string(source.title, 100),
    client: string(source.client, 80),
    startDate: isDate(source.startDate) ? source.startDate : null,
    promised: promise && isDate(promised?.date) ? { date: promised.date, source: promise } : null,
    steps,
  };
}

export function checkMessageRead(raw: unknown, message: string, open: { id: string }[]): ReadMessage {
  const item = record(raw);
  const line = string(item?.source, 400);
  if (!item || !line || !flatten(message).includes(flatten(line)) || !isDate(item.date) || !open.some((step) => step.id === item.stepId)) return null;
  return { stepId: String(item.stepId), date: item.date, source: line };
}
