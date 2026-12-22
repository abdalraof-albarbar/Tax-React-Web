import { useEffect, useState } from "react";
import type { ApiRequest } from "../api";
import { listResource } from "../resourceApi";
import type { ResourceName } from "../resources";

type ResourcePage = Awaited<ReturnType<typeof listResource>>;
type LoadResult = { data: ResourcePage; error?: never } | { data?: never; error: string };
type LoadState = LoadResult & { request: ApiRequest; resource: ResourceName; page: number; attempt: number };

export function useOverviewResource(request: ApiRequest, resource: ResourceName | null, page = 1) {
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const current = loaded?.request === request && loaded.resource === resource && loaded.page === page
    && loaded.attempt === attempt ? loaded : null;

  useEffect(() => {
    if (!resource) return;
    const controller = new AbortController();
    const key = { request, resource, page, attempt };
    listResource(request, resource, page, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setLoaded({ ...key, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setLoaded({ ...key, error: error instanceof Error ? error.message : "تعذّر تحميل البيانات." });
        }
      },
    );
    return () => controller.abort();
  }, [request, resource, page, attempt]);

  return {
    data: current?.data,
    error: current?.error,
    loading: resource !== null && !current,
    reload: () => setAttempt((previous) => previous + 1),
  };
}
