import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({
  extend: { theme: { text: ["meta", "body", "lead", "h3", "h2", "h1", "poster"], radius: ["control", "panel", "pill"] } },
});

export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs));
}
