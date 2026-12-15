import type { FilterMode, Shop } from "../types";

export function filterShops(shops: Shop[], filter: FilterMode): Shop[] {
  if (filter === "email") return shops.filter((s) => Boolean(s.email));
  if (filter === "website") {
    return shops.filter((s) => Boolean(s.website || s.instagram));
  }
  return shops;
}
