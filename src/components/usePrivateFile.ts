import { useEffect, useState } from "react";
import type { ApiRequest } from "../api";

const extensions = new Map([
  ["application/pdf", "pdf"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
]);

type FileResult = {
  request: ApiRequest;
  path: string;
  attempt: number;
} & ({ url: string; extension: string } | { error: string });

// Laravel gives a private file only to a request that has the token, so an <img> cannot load it by its address.
// This reads the file first, then makes a local address for it.
export function usePrivateFile(request: ApiRequest, path: string) {
  const [attempt, setAttempt] = useState(1);
  const [result, setResult] = useState<FileResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";

    request<Blob>(path, { responseType: "blob", signal: controller.signal }).then((file) => {
      if (controller.signal.aborted) return;
      if (!file.size) throw new Error("أعاد الخادم ملفًا فارغًا.");
      const extension = extensions.get(file.type.split(";", 1)[0]);
      if (!extension) throw new Error("صيغة هذا المرفق غير مدعومة.");

      objectUrl = URL.createObjectURL(file);
      setResult({ request, path, attempt, url: objectUrl, extension });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setResult({ request, path, attempt, error: error instanceof Error ? error.message : "تعذّر تحميل المرفق." });
      }
    });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attempt, path, request]);

  const isCurrent = result?.request === request && result.path === path && result.attempt === attempt;
  return {
    file: isCurrent && "url" in result ? result : undefined,
    error: isCurrent && "error" in result ? result.error : undefined,
    retry: () => setAttempt((previous) => previous + 1),
  };
}
