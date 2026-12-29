import type { Step } from "../types.js";

/** Reads messy text into a plan. The test reader uses rules. Amazon Bedrock takes this slot later. */
export type Reader = {
  id: string;
  readProposal(text: string, today: string): Promise<unknown>;
  readMessage(text: string, open: Pick<Step, "id" | "title">[], today: string): Promise<unknown>;
};

export class ReaderError extends Error {}
