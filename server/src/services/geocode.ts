import { USER_AGENT } from "../config.js";
import { logError, logWarn } from "../logger.js";
import type { GeoPoint, RawShop } from "../types.js";

const NOMINATIM = "https://nominatim.openstreetmap.org";

async function nominatimFetch(url: URL): Promise<Response> {
  return fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
  });
}

export async function geocodeCity(city: string): Promise<GeoPoint> {
  const query = city.trim() || "Nice";
  const url = new URL(`${NOMINATIM}/search`);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");
  url.searchParams.set("addressdetails", "0");

  const res = await nominatimFetch(url);
  if (!res.ok) {
    const msg = `Géocodage impossible (${res.status}) pour « ${query} »`;
    logError("geocode", msg);
    throw new Error(msg);
  }

  const data = (await res.json()) as Array<{
    lat: string;
    lon: string;
    display_name: string;
  }>;

  const first = data[0];
  if (!first) {
    const msg = `Ville introuvable : « ${query} »`;
    logError("geocode", msg);
    throw new Error(msg);
  }

  return {
    lat: Number(first.lat),
    lon: Number(first.lon),
    displayName: first.display_name,
  };
}

function toOsmLookupId(shopId: string): string | null {
  const m = shopId.match(/^(node|way|relation)\/(\d+)$/i);
  if (!m) return null;
  const prefix = m[1]!.charAt(0).toUpperCase();
  return `${prefix}${m[2]}`;
}

function formatNominatimAddress(item: {
  display_name?: string;
  address?: Record<string, string>;
}): string | undefined {
  const a = item.address;
  if (a) {
    const street = [a.house_number, a.road || a.pedestrian || a.footway]
      .filter(Boolean)
      .join(" ");
    const city = a.city || a.town || a.village || a.municipality;
    const parts = [street, a.postcode, city].filter(Boolean);
    if (parts.length >= 2) return parts.join(", ");
    if (parts.length === 1) return parts[0];
  }
  // Fallback : début du display_name (sans le pays)
  if (item.display_name) {
    return item.display_name.split(",").slice(0, 4).join(",").trim();
  }
  return undefined;
}

async function reverseOne(lat: number, lon: number): Promise<string | undefined> {
  const url = new URL(`${NOMINATIM}/reverse`);
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lon));
  url.searchParams.set("format", "json");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("zoom", "18");

  const res = await nominatimFetch(url);
  if (!res.ok) return undefined;
  const data = (await res.json()) as {
    display_name?: string;
    address?: Record<string, string>;
  };
  return formatNominatimAddress(data);
}

/**
 * Complète les adresses manquantes via Nominatim lookup (IDs OSM)
 * puis reverse géocode en secours. Respecte ~1 req/s.
 */
export async function fillMissingAddresses<T extends RawShop>(
  shops: T[]
): Promise<T[]> {
  const missing = shops.filter((s) => !s.address);
  if (missing.length === 0) return shops;

  const addressById = new Map<string, string>();
  const osmIds = missing
    .map((s) => ({ shopId: s.id, osm: toOsmLookupId(s.id) }))
    .filter((x): x is { shopId: string; osm: string } => Boolean(x.osm));

  // Lookup par lots (Nominatim accepte plusieurs osm_ids)
  const CHUNK = 40;
  for (let i = 0; i < osmIds.length; i += CHUNK) {
    if (i > 0) await new Promise((r) => setTimeout(r, 1100));
    const chunk = osmIds.slice(i, i + CHUNK);
    const url = new URL(`${NOMINATIM}/lookup`);
    url.searchParams.set("osm_ids", chunk.map((c) => c.osm).join(","));
    url.searchParams.set("format", "json");
    url.searchParams.set("addressdetails", "1");

    try {
      const res = await nominatimFetch(url);
      if (!res.ok) continue;
      const data = (await res.json()) as Array<{
        osm_type?: string;
        osm_id?: number;
        display_name?: string;
        address?: Record<string, string>;
      }>;

      for (const item of data) {
        if (!item.osm_type || item.osm_id == null) continue;
        const id = `${item.osm_type}/${item.osm_id}`;
        const addr = formatNominatimAddress(item);
        if (addr) addressById.set(id, addr);
      }
    } catch (err) {
      logWarn("geocode", "Échec Nominatim lookup (lot d’adresses)", err);
    }
  }

  // Reverse pour ceux encore sans adresse
  const stillMissing = missing.filter((s) => !addressById.has(s.id));
  for (let i = 0; i < stillMissing.length; i++) {
    const shop = stillMissing[i]!;
    if (i > 0 || osmIds.length > 0) {
      await new Promise((r) => setTimeout(r, 1100));
    }
    try {
      const addr = await reverseOne(shop.lat, shop.lon);
      if (addr) addressById.set(shop.id, addr);
    } catch (err) {
      logWarn("geocode", `Échec reverse pour ${shop.name} (${shop.id})`, err);
    }
  }

  return shops.map((shop) => {
    if (shop.address) return shop;
    const filled = addressById.get(shop.id);
    return filled ? { ...shop, address: filled } : shop;
  });
}
