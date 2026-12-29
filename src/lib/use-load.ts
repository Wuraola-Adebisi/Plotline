import { useCallback, useEffect, useState } from "react";
import { messageFrom } from "./api.js";

type State<T> = { key: string; data?: T; error?: string };

/** Loads data for a key, cancels when the key changes, and keeps the old data on screen during a reload. */
export function useLoad<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<State<T>>({ key });
  const [round, setRound] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => !controller.signal.aborted && setState({ key, data }),
      (error: unknown) => !controller.signal.aborted && setState({ key, error: messageFrom(error) }),
    );
    return () => controller.abort();
    // The key names everything that load depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, round]);

  const reload = useCallback(() => setRound((value) => value + 1), []);
  const patch = useCallback((change: (data: T) => T) => setState((current) => (current.data ? { ...current, data: change(current.data) } : current)), []);
  const fresh = state.key === key;
  return { data: fresh ? state.data : undefined, error: fresh ? state.error : undefined, reload, patch };
}
