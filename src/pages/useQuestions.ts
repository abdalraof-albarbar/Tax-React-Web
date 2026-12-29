import { useEffect, useState } from "react";
import type { ApiRequest } from "../api";
import { listQuestions } from "../questionApi";
import type { Question } from "../questionApi";

type Loaded = { activityTypeId: string; attempt: number; data?: Question[]; error?: string };

export function useQuestions(request: ApiRequest, activityTypeId: string) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!activityTypeId) return;
    const controller = new AbortController();
    const key = { activityTypeId, attempt };
    listQuestions(request, activityTypeId, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setLoaded({ ...key, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setLoaded({ ...key, error: error instanceof Error ? error.message : "تعذّر تحميل الأسئلة." });
      },
    );
    return () => controller.abort();
  }, [request, activityTypeId, attempt]);

  // The questions of the type chosen before are never shown under the new one.
  const current = loaded?.activityTypeId === activityTypeId && loaded.attempt === attempt ? loaded : null;
  return {
    data: current?.data,
    error: current?.error,
    loading: activityTypeId !== "" && !current,
    reload: () => setAttempt((previous) => previous + 1),
  };
}
