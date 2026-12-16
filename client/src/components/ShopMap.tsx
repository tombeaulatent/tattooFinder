import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { useEffect } from "react";
import type { GeoPoint, Shop } from "../types";
import "leaflet/dist/leaflet.css";
import "../styles/ShopMap.css";

/** Marqueur local — pas de CDN / pas de clé API */
const markerIcon = L.divIcon({
  className: "shop-marker",
  html: '<span class="shop-marker__dot"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  popupAnchor: [0, -10],
});

/** Tuiles gratuites sans clé — jamais Carto / Google */
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

interface Props {
  center: GeoPoint;
  shops: Shop[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function MapFocus({
  center,
  selected,
}: {
  center: GeoPoint;
  selected: Shop | undefined;
}) {
  const map = useMap();

  useEffect(() => {
    if (selected) {
      map.flyTo([selected.lat, selected.lon], 14, { duration: 0.6 });
    } else {
      map.setView([center.lat, center.lon], 11);
    }
  }, [center, selected, map]);

  return null;
}

export function ShopMap({ center, shops, selectedId, onSelect }: Props) {
  const selected = shops.find((s) => s.id === selectedId);

  return (
    <div className="shop-map">
      <MapContainer
        key={`osm-tiles-${center.lat.toFixed(3)}-${center.lon.toFixed(3)}`}
        center={[center.lat, center.lon]}
        zoom={11}
        scrollWheelZoom
        className="shop-map__inner"
      >
        <TileLayer attribution={TILE_ATTR} url={TILE_URL} maxZoom={19} />
        <MapFocus center={center} selected={selected} />
        {shops.map((shop) => (
          <Marker
            key={shop.id}
            position={[shop.lat, shop.lon]}
            icon={markerIcon}
            eventHandlers={{
              click: () => onSelect(shop.id),
            }}
          >
            <Popup>
              <strong>{shop.name}</strong>
              <br />
              {shop.distanceKm} km
              {shop.address ? (
                <>
                  <br />
                  {shop.address}
                </>
              ) : null}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
