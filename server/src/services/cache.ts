import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CACHE_TTL_HOURS } from "../config.js";
import type { SearchResult } from "../types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.resolve(__dirname, "../../data");

function cacheKey(city: string, radiusKm: number): string {
  const slug = city
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "nice"}-${radiusKm}km.json`;
}

function ttlMs(): number {
  return CACHE_TTL_HOURS * 60 * 60 * 1000;
}

export async function readCache(
  city: string,
  radiusKm: number
): Promise<SearchResult | null> {
  const file = path.join(CACHE_DIR, cacheKey(city, radiusKm));
  try {
    const raw = await readFile(file, "utf8");
    const data = JSON.parse(raw) as SearchResult;
    const age = Date.now() - new Date(data.searchedAt).getTime();
    if (Number.isNaN(age) || age > ttlMs()) return null;
    return { ...data, cached: true };
  } catch {
    return null;
  }
}

export async function writeCache(result: SearchResult): Promise<void> {
  await mkdir(CACHE_DIR, { recursive: true });
  const file = path.join(CACHE_DIR, cacheKey(result.city, result.radiusKm));
  await writeFile(file, JSON.stringify(result, null, 2), "utf8");
}
