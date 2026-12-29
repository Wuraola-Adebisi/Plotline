import { addDays, isDate, weekday } from "../dates.js";
import type { ReadPlan, ReadStep, Step } from "../types.js";
import type { Reader } from "./types.js";

/**
 * The stand-in for the language model. It reads the real proposal with fixed
 * rules, so testers get a plan for their own project. It works best on lists
 * with one step per line, and it misses steps buried in long paragraphs.
 */

const NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const NUMBER = "\\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten";
const DURATION = new RegExp(`(?:^|[^\\w-])(?:(?:about|around|up to|roughly|within|allow)\\s+)?(${NUMBER})(?:\\s*(?:-|–|to)\\s*(${NUMBER}))?[\\s-]*(?:working|business)?[\\s-]*(day|week)s?\\b(?!\\s+(?:notice|late|of support))`, "i");
const WEEKS = /^\s*weeks?\s+(\d{1,2})(?:\s*(?:-|–|to|and|&)\s*(\d{1,2}))?\s*[:.)–-]?\s*/i;
const BULLET = /^\s*(?:[-*•‣·○▪]|\(?\d{1,2}[.)]|step\s+\d+\s*[:.)-]?|phase\s+\d+\s*[:.)-]?)\s*/i;
const SKIP = /\b(price|pricing|fee|fees|invoice|payment|deposit|total cost|usd|terms|copyright|ownership|refund|vat|tax|hosting costs?|valid for|about (?:me|us)|not included|excluded)\b|[$£€₦]\s?\d/i;
const SECTION_OUT = /^(?:pricing|price|payment|investment|cost|terms|fees|about|not included|exclusions|deliverables|scope|what you get|assumptions)\b/i;
const SECTION_IN = /^(?:timeline|schedule|process|plan|steps|phases|how (?:it|we)|project plan|milestones)\b/i;
const ACTION = /\b(kick-?off|call|meeting|workshop|research|discover|audit|brief|wireframe|site ?map|structure|moodboard|concept|sketch|design|draft|write|copy|content|photo|logo|brand|shoot|film|edit|storyboard|script|record|build|develop|code|set ?up|integrat|migrat|test|qa|fix|revis|review|feedback|approv|sign[ -]?off|launch|deliver|hand ?over|publish|train|export|print|send|provide|supply|share|choose|pick|access|assets)/i;

const CLIENT_DOES = /\b(?:client|you|your team|customer)\b(?:\s+(?:will|to|must|should|then|can))*\s+(?:send|sends|provide|provides|supply|supplies|share|shares|approve|approves|review|reviews|sign|signs|confirm|confirms|give|gives|choose|chooses|pick|picks|return|returns|deliver|delivers|check|checks|upload|uploads|write|writes|comment)\b/i;
const CLIENT_THING = /\b(?:client|your|customer)(?:'s)?\s+(?:feedback|review|approval|sign[ -]?off|content|copy|photos|assets|comments|input|decision)\b|^(?:feedback|approval|sign[ -]?off|review)\s+(?:from|by)\s+(?:the\s+)?(?:client|you|your)\b/i;
const YOU_DO = /^(?:then\s+)?(?:i|we)(?:'ll|\s+will)?\b|\b(?:sent|delivered|presented|shared)\s+(?:to|with)\s+(?:you|the client)\b/i;

const LENGTHS: [RegExp, number][] = [
  [/kick-?off|\bcall\b|meeting|launch|publish|go live|hand ?over/i, 1],
  [/review|feedback|approv|sign[ -]?off/i, 3],
  [/content|copy|photo|assets|access/i, 5],
  [/build|develop|code/i, 10],
  [/test|\bqa\b|fix|revis/i, 3],
  [/design|draft|write|edit|shoot|film/i, 5],
];

const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** Finds one date. A date with no year means the next time it comes round. */
export function findDate(text: string, today: string): string | null {
  const build = (year: string | undefined, month: number, day: number) => {
    const make = (value: number) => `${value}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (year) return isDate(make(Number(year))) ? make(Number(year)) : null;
    const thisYear = make(Number(today.slice(0, 4)));
    const next = thisYear < addDays(today, -30) ? make(Number(today.slice(0, 4)) + 1) : thisYear;
    return isDate(next) ? next : null;
  };
  const month = (name: string) => "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(name.slice(0, 3).toLowerCase()) / 3 + 1;
  const exact = text.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/);
  if (exact) return build(exact[1], Number(exact[2]), Number(exact[3]));
  const dayFirst = text.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTHS})\\b,?\\s*(20\\d\\d)?`, "i"));
  if (dayFirst) return build(dayFirst[3], month(dayFirst[2]), Number(dayFirst[1]));
  const monthFirst = text.match(new RegExp(`\\b(${MONTHS})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b,?\\s*(20\\d\\d)?`, "i"));
  if (monthFirst) return build(monthFirst[3], month(monthFirst[1]), Number(monthFirst[2]));
  if (/\btomorrow\b/i.test(text)) return addDays(today, 1);
  if (/\b(?:today|tonight|this evening)\b/i.test(text)) return today;
  const span = text.match(new RegExp(`\\bin\\s+(?:about\\s+)?(${NUMBER})\\s+(day|week)s?\\b`, "i"));
  if (span) return addDays(today, (NUMBERS[span[1].toLowerCase()] ?? Number(span[1])) * (span[2].toLowerCase() === "week" ? 7 : 1));
  const named = text.match(new RegExp(`\\b(next\\s+)?(${DAYS.join("|")})\\b(\\s+next week)?`, "i"));
  if (named) {
    const target = DAYS.indexOf(named[2].toLowerCase());
    // "Next Tuesday" means the one in the week after this one.
    if (named[1] || named[3]) return addDays(today, ((8 - weekday(today)) % 7 || 7) + ((target + 6) % 7));
    return addDays(today, (target - weekday(today) + 7) % 7 || 7);
  }
  if (/\bend of (?:the |this )?week\b/i.test(text)) return addDays(today, (5 - weekday(today) + 7) % 7);
  if (/\bnext week\b/i.test(text)) return addDays(today, ((8 - weekday(today)) % 7 || 7) + 4);
  return null;
}

function readLength(line: string) {
  const weeks = line.match(WEEKS);
  if (weeks) return (weeks[2] ? Number(weeks[2]) - Number(weeks[1]) + 1 : 1) * 5;
  const match = line.match(DURATION);
  if (!match) return null;
  const amount = NUMBERS[(match[2] ?? match[1]).toLowerCase()] ?? Number(match[2] ?? match[1]);
  return amount * (match[3].toLowerCase() === "week" ? 5 : 1) || null;
}

function cleanTitle(line: string) {
  const title = line
    .replace(WEEKS, "")
    .replace(/\((?:[^)]*\b(?:day|week)s?\b[^)]*)\)/gi, "")
    .replace(/[,:–-]?\s*(?:\b(?:about|around|up to|roughly|within|allow|takes?|over|for|in|lasts?)\b\s*)*\b(?:\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s*(?:-|–|to)\s*\w+)?[\s-]*(?:working|business)?[\s-]*(?:day|week)s?\b/gi, "")
    .replace(/^(?:then\s+)?(?:(?:the\s+)?client|you|your team|we|i)(?:'ll|\s+will|\s+to|\s+then)?\s+(?=[a-z])/i, "")
    .replace(/^your\s+/i, "")
    .replace(/\s*\b(?:while|at the same time as|in parallel with|meanwhile)\b.*$/i, "")
    .replace(/^(sends|provides|supplies|shares|approves|reviews|signs|confirms|gives|chooses|picks|returns|delivers|checks|uploads|writes)\b/i, (verb) => verb.replace(/ies$/i, "y").replace(/s$/i, ""))
    .replace(/^[\s,;:.–-]+|[\s,;:.–-]+$/g, "")
    .replace(/\s+/g, " ");
  const short = title.length > 72 ? `${title.slice(0, 72).replace(/\s+\S*$/, "")}` : title;
  return short.charAt(0).toUpperCase() + short.slice(1);
}

export function readProposalWithRules(text: string, today: string): ReadPlan {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map((line) => line.trim()).filter(Boolean);
  const heading = (line: string) => line.length < 48 && !/[.!?]$/.test(line) && !BULLET.test(line) && !WEEKS.test(line) && !DURATION.test(line);

  let section: "in" | "out" | null = null;
  const inside: string[] = [];
  const loose: string[] = [];
  for (const line of lines) {
    const bare = line.replace(/^#+\s*/, "").replace(/[:*]+$/, "").replace(/^\*+/, "");
    if (heading(line) && SECTION_IN.test(bare)) section = "in";
    else if (heading(line) && (SECTION_OUT.test(bare) || line.startsWith("#"))) section = "out";
    else if (section === "in") inside.push(line);
    else if (section === null) loose.push(line);
  }
  const listed = (from: string[]) => from.filter((line) => BULLET.test(line) || WEEKS.test(line));
  let candidates = listed(inside).length >= 2 ? listed(inside) : inside.length ? inside : listed(loose).length >= 2 ? listed(loose) : lines;
  // Paragraphs: fall back to one step per sentence.
  if (candidates.filter((line) => BULLET.test(line) || WEEKS.test(line)).length < 2) candidates = candidates.filter((line) => line !== lines[0] || lines.length === 1).flatMap((line) => line.match(/[^.;!?]+/g) ?? []).map((line) => line.trim());

  const steps: ReadStep[] = [];
  let group: string[] = [];
  let previousGroup: string[] = [];
  for (const line of candidates) {
    const bare = line.replace(BULLET, "").trim();
    const length = readLength(bare);
    if (SKIP.test(bare) || (!length && !ACTION.test(bare)) || bare.length < 4) continue;
    const title = cleanTitle(bare);
    if (title.length < 3 || /^(?:project|client|title|prepared|date)\b.*:/i.test(bare)) continue;
    const owner = YOU_DO.test(bare) ? "you" : CLIENT_DOES.test(bare) || CLIENT_THING.test(bare) ? "client" : "you";
    const together = /\b(?:while|meanwhile|at the same time|in parallel)\b/i.test(bare) && group.length > 0;
    if (!together) {
      previousGroup = group;
      group = [];
    }
    const id = `s${steps.length + 1}`;
    const notes = length ? [] : ["The proposal gives no length, so this one is a guess."];
    steps.push({ id, title, owner, days: length ?? LENGTHS.find(([pattern]) => pattern.test(title))?.[1] ?? 3, after: [...previousGroup], source: bare, notes });
    group.push(id);
  }

  // Proposals often skip the client's turn. Missing approvals are where dates slip, so suggest them.
  const full: ReadStep[] = [];
  const renamed = new Map<string, string>();
  for (const [index, step] of steps.entries()) {
    const after = step.after.map((id) => renamed.get(id) ?? id);
    full.push({ ...step, after });
    const next = steps[index + 1];
    const makes = step.owner === "you" && /\b(?:design|draft|wireframe|concept|mock-?up|storyboard|first cut|edit)\w*/i.test(step.title) && !/\bfix|revis/i.test(step.title);
    const parallel = next && step.after.join() === next.after.join();
    if (makes && next && !parallel && next.owner === "you") {
      const id = `r${step.id}`;
      full.push({ id, title: `Approve${/^(?:design|draft|write|edit|create|make|refine|prepare|present)\s+(?!and\b)/i.test(step.title) ? ":" : ""} ${step.title.charAt(0).toLowerCase()}${step.title.slice(1)}`, owner: "client", days: 3, after: [step.id], source: null, notes: ["Suggested. The proposal does not say when the client approves this."] });
      renamed.set(step.id, id);
    }
  }

  const labelled = (name: string) => lines.map((line) => line.match(new RegExp(`^(?:${name})\\s*:\\s*(.+)$`, "i"))?.[1]).find(Boolean);
  const top = (lines[0] ?? "").replace(/^#+\s*/, "").replace(/^(?:project\s+)?proposal\s*(?::|for|-)?\s*/i, "");
  const split = top.match(/^(.{3,60}?)\s+for\s+(.{2,50})$/i);
  const startLine = lines.find((line) => /\b(?:start|starts|starting|begin|begins|kick-?off)\b/i.test(line) && findDate(line, today) && /\d/.test(line));
  const promiseLine = lines.flatMap((line) => line.match(/[^.;!?]+[.;!?]?/g) ?? []).find((line) => /\b(?:deliver|launch|live|finish|complete|ready|deadline)\w*/i.test(line) && /\b(?:by|on|before|:)\b|:/i.test(line) && /\d/.test(line) && findDate(line, today) && line !== startLine);
  const date = promiseLine ? findDate(promiseLine, today) : null;
  return {
    title: (labelled("project|title") ?? split?.[1] ?? (top.length <= 60 ? top : "")).trim(),
    client: (labelled("client|prepared for|for") ?? split?.[2] ?? "").replace(/[.,]$/, "").trim(),
    startDate: startLine ? findDate(startLine, today) : null,
    promised: promiseLine && date ? { date, source: promiseLine.trim() } : null,
    steps: full,
  };
}

const STOP = new Set("the a an and or for to of in on with your our you we i will send approve review provide share client".split(" "));
const words = (value: string) => (value.toLowerCase().match(/[\p{L}]{3,}/gu) ?? []).filter((word) => !STOP.has(word)).map((word) => word.replace(/(?:ies|es|s)$/, ""));

export function readMessageWithRules(text: string, open: Pick<Step, "id" | "title">[], today: string) {
  const sentences = text.match(/[^.!?\n]+[.!?]?/g)?.map((item) => item.trim()).filter(Boolean) ?? [];
  const everything = new Set(words(text));
  const ranked = open.map((step) => ({ step, hits: words(step.title).filter((word) => everything.has(word)).length })).sort((a, b) => b.hits - a.hits);
  const best = ranked[0];
  if (!best || (best.hits === 0 && open.length > 1)) return null;
  const topic = new Set(words(best.step.title));
  const dated = sentences.filter((sentence) => findDate(sentence, today));
  const sentence = dated.find((item) => words(item).some((word) => topic.has(word))) ?? dated[0];
  return sentence ? { stepId: best.step.id, date: findDate(sentence, today), source: sentence } : null;
}

export const rulesReader: Reader = {
  id: "test-rules-1",
  readProposal: async (text, today) => readProposalWithRules(text, today),
  readMessage: async (text, open, today) => readMessageWithRules(text, open, today),
};
