import { Router } from "express";
import { parseRadiusKm } from "../config.js";
import { logError } from "../logger.js";
import { performSearch } from "../services/searchPipeline.js";

export const searchRouter = Router();

searchRouter.get("/search", async (req, res) => {
  const city =
    typeof req.query.city === "string" && req.query.city.trim()
      ? req.query.city.trim()
      : "Nice";
  const radiusKm = parseRadiusKm(req.query.radiusKm);
  const force = req.query.refresh === "1" || req.query.refresh === "true";
  const stream =
    req.query.stream === "1" ||
    req.query.stream === "true" ||
    req.query.verbose === "1";

  if (!stream) {
    try {
      const result = await performSearch({ city, radiusKm, force });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur serveur";
      logError("search", `Échec recherche "${city}" ${radiusKm}km: ${message}`, err);
      res.status(500).json({ error: message });
    }
    return;
  }

  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const write = (payload: unknown) => {
    if (!res.writableEnded) {
      res.write(`${JSON.stringify(payload)}\n`);
    }
  };

  try {
    const result = await performSearch({
      city,
      radiusKm,
      force,
      emit: (level, message) => {
        write({ type: "log", level, message, at: new Date().toISOString() });
      },
    });
    write({ type: "result", data: result });
    res.end();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur serveur";
    logError("search", `Échec recherche "${city}" ${radiusKm}km: ${message}`, err);
    write({ type: "error", message });
    res.end();
  }
});
