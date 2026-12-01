import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { toApiError, type ApiError } from "../api";

export interface AsyncState<T> {
  /**
   * The most recently loaded value. While another key is loading (or after it
   * failed) this is still the previous value, so a list can stay on screen
   * instead of flashing a skeleton on every keystroke of a search.
   */
  data: T | undefined;
  /** Why the current request failed, if it did. */
  error: ApiError | null;
  /** True until the request for the current key has settled. */
  loading: boolean;
  /** Runs the current request again. */
  reload: () => void;
}

/**
 * Loads data for `key` and reloads when the key changes. The previous request
 * is aborted through the signal, and its late answer is ignored.
 */
export function useAsync<T>(key: string, load: (signal: AbortSignal) => Promise<T>): AsyncState<T> {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<T>();
  const [settled, setSettled] = useState<{ request: string; error: ApiError | null } | null>(null);
  const request = `${attempt}:${key}`;
  const run = useEffectEvent(load);

  useEffect(() => {
    const controller = new AbortController();
    run(controller.signal).then(
      (value) => {
        if (controller.signal.aborted) return;
        setData(value);
        setSettled({ request, error: null });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setSettled({ request, error: toApiError(error) });
      },
    );
    return () => controller.abort();
  }, [request]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const current = settled?.request === request ? settled : null;

  return { data, error: current?.error ?? null, loading: current === null, reload };
}
