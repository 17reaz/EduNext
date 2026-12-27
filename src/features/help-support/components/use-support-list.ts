import { useCallback, useEffect, useRef, useState } from "react";
import { PAGE_SIZE } from "../api/support-api";

/** Loads a growing list, ignoring responses that arrive after a newer request. */
export function useSupportList<T>(fetcher: (limit: number) => Promise<T[]>) {
  const [items, setItems] = useState<T[]>([]);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const request = useRef(0);

  const reload = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    setError("");
    try {
      const data = await fetcher(limit);
      if (id === request.current) setItems(data);
    } catch (cause) {
      if (id === request.current) setError(cause instanceof Error ? cause.message : "Unable to load.");
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [fetcher, limit]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- reload performs the asynchronous request.
  useEffect(() => { void reload(); }, [reload]);

  return { items, loading, error, reload, hasMore: items.length === limit, loadMore: () => setLimit((value) => value + PAGE_SIZE) };
}
