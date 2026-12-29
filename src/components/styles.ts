import { cn } from "../lib/cn.js";

export type ButtonKind = "primary" | "outline" | "quiet" | "orange";

const kinds: Record<ButtonKind, string> = {
  primary: "bg-ink text-paper hover:bg-ink-soft",
  orange: "bg-orange text-ink hover:bg-ink hover:text-paper",
  outline: "bg-paper text-ink ring-[1.5px] ring-ink ring-inset hover:bg-mist",
  quiet: "px-0 underline decoration-[1.5px] underline-offset-4 hover:decoration-orange hover:decoration-[3px]",
};

export const button = (kind: ButtonKind = "primary") =>
  cn("inline-flex min-h-12 items-center justify-center gap-2 rounded-pill px-6 whitespace-nowrap text-body font-semibold transition-colors duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45", kinds[kind]);

export const field = "block w-full rounded-control border-[1.5px] border-ink-soft bg-paper px-4 py-2.5 text-body transition-colors placeholder:text-ink-soft hover:border-ink";
