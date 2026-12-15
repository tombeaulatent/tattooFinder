import { USER_AGENT } from "../config.js";
import { logError, logWarn } from "../logger.js";
import type { GeoPoint, RawShop } from "../types.js";

/** Miroirs publics — kumi exclus (renvoie souvent du HTML/XML en 200). */
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://overpass.openstreetmap.ru/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeUrl(value?: string): string | undefined {
  if (!value?.trim()) return undefined;
  const v = value.trim();
  if (v.startsWith("http://") || v.startsWith("https://")) return v;
  return `https://${v}`;
}

function extractSocial(
  tags: Record<string, string>
): { instagram?: string; facebook?: string; website?: string; email?: string } {
  const website =
    normalizeUrl(tags.website) ??
    normalizeUrl(tags["contact:website"]) ??
    normalizeUrl(tags.url);

  let instagram =
    tags["contact:instagram"] ??
    tags.instagram ??
    undefined;
  if (instagram && !instagram.includes("http")) {
    instagram = `https://instagram.com/${instagram.replace(/^@/, "")}`;
  }

  let facebook = tags["contact:facebook"] ?? tags.facebook ?? undefined;
  if (facebook && !facebook.includes("http")) {
    facebook = `https://facebook.com/${facebook}`;
  }

  const email = tags.email ?? tags["contact:email"] ?? undefined;

  return { website, instagram, facebook, email };
}

function formatAddress(tags: Record<string, string>): string | undefined {
  const parts = [
    tags["addr:housenumber"],
    tags["addr:street"],
    tags["addr:postcode"],
    tags["addr:city"],
  ].filter(Boolean);
  return parts.length ? parts.join(" ") : undefined;
}

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function explainNonJson(status: number, body: string, endpoint: string): string {
  const host = endpoint.replace(/^https?:\/\//, "").split("/")[0] ?? endpoint;
  const lower = body.toLowerCase();

  if (/rate.?limit|too many requests|bandwidth/i.test(body)) {
    return `Overpass saturé (${host}) — réessaie dans quelques secondes`;
  }
  if (/timeout|timed out/i.test(body)) {
    return `Overpass timeout (${host})`;
  }
  if (/dispatcher|busy|load_target/i.test(lower)) {
    return `Overpass occupé (${host})`;
  }
  if (status === 429 || status === 504 || status === 502) {
    return `Overpass ${host} → HTTP ${status}`;
  }
  return `Overpass ${host} → ${status} (réponse non JSON)`;
}

function buildQuery(center: GeoPoint, radiusM: number): string {
  // node/way/relation explicites : plus compatible que `nwr` sur certains miroirs
  const filters = [
    `["shop"="tattoo"]`,
    `["craft"="tattoo"]`,
    `["shop"="tattoo_artist"]`,
  ];
  const parts: string[] = [];
  for (const f of filters) {
    parts.push(
      `  node${f}(around:${radiusM},${center.lat},${center.lon});`,
      `  way${f}(around:${radiusM},${center.lat},${center.lon});`,
      `  relation${f}(around:${radiusM},${center.lat},${center.lon});`
    );
  }

  return `
[out:json][timeout:75];
(
${parts.join("\n")}
);
out center tags;
`.trim();
}

async function fetchOverpassOnce(
  endpoint: string,
  query: string
): Promise<OverpassElement[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 95_000);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "User-Agent": USER_AGENT,
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        Accept: "application/json",
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });

    const text = await res.text();
    const trimmed = text.trim();

    if (
      !res.ok ||
      !trimmed ||
      trimmed.startsWith("<") ||
      trimmed.startsWith("<!")
    ) {
      throw new Error(explainNonJson(res.status, text, endpoint));
    }

    let data: { elements?: OverpassElement[]; remark?: string };
    try {
      data = JSON.parse(text) as {
        elements?: OverpassElement[];
        remark?: string;
      };
    } catch {
      throw new Error(explainNonJson(res.status, text, endpoint));
    }

    if (data.remark && /error|timeout|runtime error/i.test(data.remark)) {
      throw new Error(data.remark);
    }

    return data.elements ?? [];
  } finally {
    clearTimeout(timer);
  }
}

async function queryOverpass(query: string): Promise<OverpassElement[]> {
  const errors: string[] = [];

  // Round-robin + 1 retry court sur chaque miroir
  for (const endpoint of OVERPASS_URLS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (attempt > 0) await sleep(1500 + attempt * 500);
        return await fetchOverpassOnce(endpoint, query);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(msg);
        logWarn(
          "overpass",
          `Échec ${endpoint} (essai ${attempt + 1}/2): ${msg}`
        );
        // Abort / réseau : passer au miroir suivant sans 2e tentative inutile
        if (/abort/i.test(msg) && attempt === 0) break;
      }
    }
  }

  const unique = [...new Set(errors)];
  const finalMsg =
    unique.slice(-3).join(" · ") ||
    "Aucun miroir Overpass disponible. Réessaie dans une minute.";
  logError("overpass", `Tous les miroirs ont échoué: ${finalMsg}`);
  throw new Error(finalMsg);
}

export async function findTattooShops(
  center: GeoPoint,
  radiusKm: number
): Promise<RawShop[]> {
  const radiusM = Math.round(radiusKm * 1000);
  const query = buildQuery(center, radiusM);
  const elements = await queryOverpass(query);
  const seen = new Set<string>();
  const shops: RawShop[] = [];

  for (const el of elements) {
    const tags = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat == null || lon == null) continue;

    const name = tags.name?.trim() || "Salon sans nom";
    const key = `${name.toLowerCase()}|${lat.toFixed(5)}|${lon.toFixed(5)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const social = extractSocial(tags);
    const distanceKm = haversineKm(center.lat, center.lon, lat, lon);
    if (distanceKm > radiusKm + 0.05) continue;

    const shop: RawShop = {
      id: `${el.type}/${el.id}`,
      name,
      lat,
      lon,
      distanceKm: Math.round(distanceKm * 100) / 100,
      address: formatAddress(tags),
      phone: tags.phone ?? tags["contact:phone"],
      imageUrl: tags.image ?? tags["image:0"],
    };

    if (social.website) shop.website = social.website;
    if (social.instagram) shop.instagram = social.instagram;
    if (social.facebook) shop.facebook = social.facebook;
    if (social.email) shop.email = social.email;

    shops.push(shop);
  }

  shops.sort((a, b) => a.distanceKm - b.distanceKm);
  return shops;
}
