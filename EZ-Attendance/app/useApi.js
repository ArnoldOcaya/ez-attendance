import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { api } from './api';

/** Loads a path when it changes, and again each time the screen is shown. Pass null to load nothing. */
export function useApi(path) {
  const [state, setState] = useState({ path: null, data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!path) return undefined;
    let current = true;
    api(path).then(
      (data) => current && setState({ path, data, error: null }),
      (error) => current && setState({ path, data: null, error: error.message })
    );
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `attempt` is what makes reload() load again
  }, [path, attempt]));

  // Keeps showing the current data while the new data loads.
  const reload = useCallback(() => {
    setState((s) => (s.error ? { path: null, data: null, error: null } : s));
    setAttempt((n) => n + 1);
  }, []);

  // Never show the previous path's data while the next one loads.
  const fresh = state.path === path;
  return { data: fresh ? state.data : null, error: fresh ? state.error : null, reload };
}
