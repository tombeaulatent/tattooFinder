import {
  ALLOWED_RADII,
  type AllowedRadius,
} from "../../shared/types.js";

export const USER_AGENT =
  process.env.USER_AGENT ??
  "TattooApprenticeshipFinder/1.0 (contact: local-dev)";

export const PORT = Number(process.env.PORT ?? 3001);

export const SCRAPE_DELAY_MS = Number(process.env.SCRAPE_DELAY_MS ?? 400);
export const SCRAPE_TIMEOUT_MS = Number(process.env.SCRAPE_TIMEOUT_MS ?? 6000);
export const SCRAPE_CONCURRENCY = Number(process.env.SCRAPE_CONCURRENCY ?? 3);
export const SCRAPE_BUDGET_MS = Number(process.env.SCRAPE_BUDGET_MS ?? 35_000);

export const CACHE_TTL_HOURS = Number(process.env.CACHE_TTL_HOURS ?? 36);

export { ALLOWED_RADII };
export type { AllowedRadius };

export function parseRadiusKm(
  raw: unknown,
  fallback: AllowedRadius = 15
): AllowedRadius {
  const n = Number(raw ?? fallback);
  return (ALLOWED_RADII as readonly number[]).includes(n)
    ? (n as AllowedRadius)
    : fallback;
}
