import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "../lib/cn.js";
import { button, type ButtonKind } from "./styles.js";

export function Button({ kind = "primary", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: ButtonKind }) {
  return <button type="button" {...props} className={cn(button(kind), className)} />;
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode }) {
  const id = useId();
  const note = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
      {hint && !error && <p id={`${id}-hint`} className="mb-2 text-meta text-ink-soft">{hint}</p>}
      {children({ id, "aria-describedby": note, "aria-invalid": error ? true : undefined })}
      {error && <p id={`${id}-error`} role="alert" className="mt-2 border-l-4 border-orange pl-3 font-semibold">{error}</p>}
    </div>
  );
}

export function Dialog({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const node = ref.current;
    if (open && !node?.open) node?.showModal();
    if (!open && node?.open) node.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} className="w-[min(34rem,calc(100vw-2rem))] rounded-panel bg-paper p-6 text-ink sm:p-8">
      <h2 id={id} className="font-display text-h3 font-bold">{title}</h2>
      {open && <div className="mt-3">{children}</div>}
    </dialog>
  );
}

export function Notice({ tone, children }: { tone: "error" | "good" | "plain"; children: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-control px-4 py-3", tone === "error" ? "bg-orange-soft font-semibold" : tone === "good" ? "bg-ink text-paper" : "bg-mist")}>
      {children}
    </div>
  );
}
