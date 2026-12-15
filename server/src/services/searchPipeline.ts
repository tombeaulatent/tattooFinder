import { logError, logInfo, logWarn } from "../logger.js";
import type { SearchResult } from "../types.js";
import { readCache, writeCache } from "./cache.js";
import { fillMissingAddresses, geocodeCity } from "./geocode.js";
import { findTattooShops } from "./overpass.js";
import { enrichShops } from "./scrape.js";

export type SearchLogLevel = "info" | "warn" | "error";

export type SearchEmit = (level: SearchLogLevel, message: string) => void;

function dual(
  emit: SearchEmit | undefined,
  level: SearchLogLevel,
  message: string,
  err?: unknown
): void {
  emit?.(level, message);
  if (level === "info") logInfo("search", message);
  else if (level === "warn") logWarn("search", message, err);
  else logError("search", message, err);
}

export async function performSearch(options: {
  city: string;
  radiusKm: number;
  force: boolean;
  emit?: SearchEmit;
}): Promise<SearchResult> {
  const { city, radiusKm, force, emit } = options;

  dual(
    emit,
    "info",
    `Requête city="${city}" radius=${radiusKm}km refresh=${force}`
  );

  if (!force) {
    const cached = await readCache(city, radiusKm);
    if (cached) {
      const needAddr = cached.shops.some((s) => !s.address);
      if (!needAddr) {
        dual(
          emit,
          "info",
          `Cache hit → ${cached.shops.length} salons (${city}, ${radiusKm}km)`
        );
        return cached;
      }
      dual(
        emit,
        "warn",
        "Cache incomplet (adresses manquantes) → complément Nominatim"
      );
      try {
        dual(emit, "info", "Complément d’adresses (cache)…");
        const withAddr = await fillMissingAddresses(cached.shops);
        const updated: SearchResult = {
          ...cached,
          shops: withAddr,
          cached: false,
          searchedAt: new Date().toISOString(),
        };
        await writeCache(updated);
        dual(emit, "info", `Adresses complétées → ${withAddr.length} salons`);
        return updated;
      } catch (err) {
        dual(emit, "error", "Échec complément d’adresses — cache partiel renvoyé", err);
        return cached;
      }
    }
  }

  dual(emit, "info", "Géocodage Nominatim…");
  const center = await geocodeCity(city);
  dual(
    emit,
    "info",
    `Centre: ${center.displayName} (${center.lat.toFixed(4)}, ${center.lon.toFixed(4)})`
  );

  dual(emit, "info", "Requête Overpass (salons tattoo)…");
  const rawShops = await findTattooShops(center, radiusKm);
  dual(emit, "info", `Overpass → ${rawShops.length} salon(s)`);

  dual(emit, "info", "Complément adresses Nominatim…");
  const withAddresses = await fillMissingAddresses(rawShops);
  const withAddrCount = withAddresses.filter((s) => s.address).length;
  dual(emit, "info", `Adresses → ${withAddrCount}/${withAddresses.length}`);

  dual(emit, "info", "Scraping des sites (emails / réseaux)…");
  const shops = await enrichShops(withAddresses);
  const emails = shops.filter((s) => s.email).length;
  const scraped = shops.filter((s) => s.scraped).length;
  dual(emit, "info", `Scraping → ${scraped} site(s), ${emails} email(s)`);

  const result: SearchResult = {
    city,
    radiusKm,
    center,
    shops,
    cached: false,
    searchedAt: new Date().toISOString(),
  };

  await writeCache(result);
  dual(emit, "info", `OK → ${shops.length} salons enregistrés en cache`);
  return result;
}
