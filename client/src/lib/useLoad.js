import { useCallback, useEffect, useState } from 'react';

/**
 * Loads data and keeps the last result on screen while it reloads.
 * `load` must be stable (useCallback); a new one cancels the request before it.
 */
export function useLoad(load) {
  const [state, setState] = useState({ data: null, error: null });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((data) => setState({ data, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setState((old) => ({ ...old, error }));
      });
    return () => controller.abort();
  }, [load, version]);

  return { ...state, reload };
}
