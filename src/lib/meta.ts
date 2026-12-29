import { useEffect } from "react";

/** Keeps the tab title and search tags right after moving between pages. First-load tags come from scripts/prerender.mjs. */
export function useMeta(title: string, options: { description?: string; index?: boolean } = {}) {
  const { description, index = false } = options;
  useEffect(() => {
    document.title = title;
    const set = (selector: string, value: string) => document.head.querySelector(selector)?.setAttribute("content", value);
    set('meta[name="robots"]', index ? "index, follow, max-image-preview:large" : "noindex, nofollow");
    set('meta[property="og:title"]', title);
    if (description) {
      set('meta[name="description"]', description);
      set('meta[property="og:description"]', description);
    }
    const url = `${(import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, "")}${window.location.pathname}`;
    document.head.querySelector('link[rel="canonical"]')?.setAttribute("href", url);
    set('meta[property="og:url"]', url);
  }, [title, description, index]);
}
