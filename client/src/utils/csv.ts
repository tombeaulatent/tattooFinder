import type { Shop } from "../types";

function escapeCell(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function shopsToCsv(shops: Shop[]): string {
  const headers = [
    "nom",
    "distance_km",
    "email",
    "telephone",
    "site",
    "instagram",
    "facebook",
    "tatoueurs",
    "adresse",
    "lat",
    "lon",
  ];

  const rows = shops.map((s) =>
    [
      s.name,
      String(s.distanceKm),
      s.email ?? "",
      s.phone ?? "",
      s.website ?? "",
      s.instagram ?? "",
      s.facebook ?? "",
      s.artistCount != null ? String(s.artistCount) : "",
      s.address ?? "",
      String(s.lat),
      String(s.lon),
    ]
      .map(escapeCell)
      .join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}

export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob(["\uFEFF" + content], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
