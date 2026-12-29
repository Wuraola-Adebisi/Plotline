import { checkMessageRead, checkPlanRead } from "../shared/read/check.js";
import { rulesReader } from "../shared/read/rules.js";
import { ReaderError, type Reader } from "../shared/read/types.js";
import type { Step } from "../shared/types.js";
import { bedrockReader } from "./bedrock.js";

const readers: Record<string, Reader> = { test: rulesReader, bedrock: bedrockReader };

export function pickReader(name = process.env.PLOTLINE_READER || "test"): Reader {
  const reader = readers[name];
  if (!reader) throw new ReaderError(`PLOTLINE_READER is set to "${name}". Use "test" or "bedrock".`);
  return reader;
}

function failOnPurpose() {
  if (process.env.PLOTLINE_FAIL_READS === "1") throw new ReaderError("Reading failed on purpose, because PLOTLINE_FAIL_READS is on.");
}

/** The only ways the server reads text. Every reader goes through the same quote check. */
export async function readProposal(text: string, today: string, reader = pickReader()) {
  failOnPurpose();
  return checkPlanRead(await reader.readProposal(text, today), text);
}

export async function readMessage(text: string, open: Pick<Step, "id" | "title">[], today: string, reader = pickReader()) {
  failOnPurpose();
  return checkMessageRead(await reader.readMessage(text, open, today), text, open);
}
