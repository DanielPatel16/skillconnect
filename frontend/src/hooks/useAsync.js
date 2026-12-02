import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "../services/api";

// Runs one loading function and tracks loading / ready / error.
// IMPORTANT: asyncFn must be a stable function (defined outside the component).
// reload() runs it again (used by the "Retry" buttons).
function useAsync(asyncFn) {
  const [state, setState] = useState({
    status: "loading", // loading | ready | error
    data: null,
    error: "",
  });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState((previous) => ({ ...previous, status: "loading" }));

    asyncFn()
      .then((data) => {
        if (!cancelled) setState({ status: "ready", data, error: "" });
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ status: "error", data: null, error: getErrorMessage(error) });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [asyncFn, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { ...state, reload };
}

export default useAsync;