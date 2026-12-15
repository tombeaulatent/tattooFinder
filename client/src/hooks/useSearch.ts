import { useCallback, useState } from "react";
import type { SearchResult } from "../types";

export interface SearchLogLine {
  level: "info" | "warn" | "error";
  message: string;
  at: string;
}

export function useSearch(city: string, radiusKm: number) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [logs, setLogs] = useState<SearchLogLine[]>([]);

  const runSearch = useCallback(
    async (refresh = false) => {
      setLoading(true);
      setError(null);
      setSelectedId(null);
      setLogs([]);

      try {
        const params = new URLSearchParams({
          city: city.trim() || "Nice",
          radiusKm: String(radiusKm),
          stream: "1",
        });
        if (refresh) params.set("refresh", "1");

        console.log(`[search] → /api/search?${params.toString()}`);
        const res = await fetch(`/api/search?${params}`);

        if (!res.ok || !res.body) {
          const text = await res.text();
          let msg = `Erreur ${res.status}`;
          try {
            const parsed = JSON.parse(text) as { error?: string };
            if (parsed.error) msg = parsed.error;
          } catch {
            if (text.trim()) msg = text.slice(0, 200);
          }
          throw new Error(msg);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let gotResult: SearchResult | null = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;

            let event: {
              type: string;
              level?: SearchLogLine["level"];
              message?: string;
              at?: string;
              data?: SearchResult;
            };
            try {
              event = JSON.parse(trimmed) as typeof event;
            } catch (parseErr) {
              console.error("[search] ✖ ligne NDJSON invalide", parseErr, trimmed);
              continue;
            }

            if (event.type === "log" && event.message) {
              const entry: SearchLogLine = {
                level: event.level ?? "info",
                message: event.message,
                at: event.at ?? new Date().toISOString(),
              };
              setLogs((prev) => [...prev, entry]);
              console.log(`[search] ${entry.level} ${entry.message}`);
            } else if (event.type === "result" && event.data) {
              gotResult = event.data;
            } else if (event.type === "error") {
              throw new Error(event.message ?? "Erreur serveur");
            }
          }
        }

        if (buffer.trim()) {
          try {
            const event = JSON.parse(buffer.trim()) as {
              type: string;
              data?: SearchResult;
              message?: string;
              level?: SearchLogLine["level"];
              at?: string;
            };
            if (event.type === "log" && event.message) {
              setLogs((prev) => [
                ...prev,
                {
                  level: event.level ?? "info",
                  message: event.message!,
                  at: event.at ?? new Date().toISOString(),
                },
              ]);
            } else if (event.type === "result" && event.data) {
              gotResult = event.data;
            } else if (event.type === "error") {
              throw new Error(event.message ?? "Erreur serveur");
            }
          } catch (err) {
            if (err instanceof SyntaxError) {
              console.warn("[search] buffer final ignoré", buffer.slice(0, 120));
            } else {
              throw err;
            }
          }
        }

        if (!gotResult) {
          throw new Error(
            "Réponse incomplète (stream coupé). Réessaie — le cache accélère souvent le 2ᵉ essai."
          );
        }

        console.log(
          `[search] ✓ ${gotResult.shops.length} salons (cache=${gotResult.cached})`
        );
        setResult(gotResult);
      } catch (err) {
        console.error("[search] ✖", err);
        setResult(null);
        setError(err instanceof Error ? err.message : "Erreur inconnue");
      } finally {
        setLoading(false);
      }
    },
    [city, radiusKm]
  );

  return {
    loading,
    error,
    result,
    selectedId,
    setSelectedId,
    runSearch,
    logs,
  };
}
