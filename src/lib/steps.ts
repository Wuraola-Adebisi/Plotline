import type { Step } from "../../shared/types.js";

export const newStep = (after: string[] = []): Step => ({ id: crypto.randomUUID(), title: "", owner: "you", days: 3, after, source: null, doneOn: null, expectedOn: null, sentOn: null, reason: null });
