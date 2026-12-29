const KEY = "plotline-name";

/** Remembers the freelancer's own name, so it is typed once. */
export function rememberedName() {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function rememberName(name: string) {
  try {
    localStorage.setItem(KEY, name);
  } catch {
    // Only a convenience, so a blocked store changes nothing.
  }
}
