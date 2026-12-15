export interface GeoPoint {
  lat: number;
  lon: number;
  displayName: string;
}

export interface RawShop {
  id: string;
  name: string;
  lat: number;
  lon: number;
  distanceKm: number;
  website?: string;
  phone?: string;
  email?: string;
  instagram?: string;
  facebook?: string;
  imageUrl?: string;
  address?: string;
}

export interface EnrichedShop extends RawShop {
  artistCount: number | null;
  scraped: boolean;
}

/** Alias UI — même forme qu’un salon enrichi */
export type Shop = EnrichedShop;

export interface SearchResult {
  city: string;
  radiusKm: number;
  center: GeoPoint;
  shops: EnrichedShop[];
  cached: boolean;
  searchedAt: string;
}

export type FilterMode = "all" | "email" | "website";

export const ALLOWED_RADII = [5, 10, 15, 25] as const;
export type AllowedRadius = (typeof ALLOWED_RADII)[number];
