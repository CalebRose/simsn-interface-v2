import { useEffect, useRef, useState } from "react";
import { ApiError } from "../_helper/fetchHelper";

export interface KeyedLoad<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  /** True when the server does not have the endpoint yet (a 404). */
  missing: boolean;
}

export interface KeyedLoadMessages {
  /** Names the load in the log: "Baseball stats: club batting". */
  what: string;
  /** What the user is told when it fails. */
  failed: string;
  /** What the user is told when the server does not have the endpoint yet. */
  notLive?: string;
}

/**
 * Loads one thing and loads it again when `key` changes. A null key waits.
 * The loader may be rebuilt on every render: only a new key starts a load.
 */
export const useKeyedLoad = <T,>(
  key: string | null,
  load: () => Promise<T>,
  messages: KeyedLoadMessages,
): KeyedLoad<T> => {
  const [state, setState] = useState<KeyedLoad<T>>({
    data: null,
    loading: key !== null,
    error: null,
    missing: false,
  });
  const loader = useRef(load);
  const told = useRef(messages);
  useEffect(() => {
    loader.current = load;
    told.current = messages;
  });

  useEffect(() => {
    if (key === null) {
      setState({ data: null, loading: false, error: null, missing: false });
      return;
    }
    let current = true;
    setState((before) => ({ ...before, loading: true, error: null }));
    loader
      .current()
      .then((data) => {
        if (current) setState({ data, loading: false, error: null, missing: false });
      })
      .catch((cause: unknown) => {
        const { what, failed, notLive } = told.current;
        console.error(`${what} (${key}) failed`, cause);
        if (!current) return;
        const missing = cause instanceof ApiError && cause.status === 404;
        setState({
          data: null,
          loading: false,
          error: missing && notLive ? notLive : failed,
          missing,
        });
      });
    return () => {
      current = false;
    };
  }, [key]);

  return state;
};
