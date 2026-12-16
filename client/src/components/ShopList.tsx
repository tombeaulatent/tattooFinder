import { useEffect, useRef, useState } from "react";
import type { Shop } from "../types";
import "../styles/ShopList.css";

interface Props {
  shops: Shop[];
  selectedId: string | null;
  /** Nouveau clic sur la carte : id du salon à amener dans la liste. */
  focusRequest: { id: string; token: number } | null;
  onSelect: (id: string) => void;
}

function scrollRowIntoList(el: HTMLElement) {
  const container = el.closest(".layout-list");
  if (
    container instanceof HTMLElement &&
    container.scrollHeight > container.clientHeight + 1
  ) {
    const cRect = container.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    const delta = eRect.top - cRect.top - (cRect.height - eRect.height) / 2;
    container.scrollTo({
      top: container.scrollTop + delta,
      behavior: "smooth",
    });
    return;
  }

  el.scrollIntoView({ behavior: "smooth", block: "center" });
}

function ShopThumb({ src, name }: { src?: string; name: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return <div className="shop-thumb shop-thumb--empty" aria-hidden />;
  }
  return (
    <img
      className="shop-thumb"
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      title={name}
    />
  );
}

export function ShopList({ shops, selectedId, focusRequest, onSelect }: Props) {
  const rows = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (!focusRequest) return;
    const el = rows.current.get(focusRequest.id);
    if (el) scrollRowIntoList(el);
  }, [focusRequest]);

  if (shops.length === 0) {
    return (
      <p className="shop-empty">
        Aucun salon trouvé avec ces critères. Élargis le rayon ou change de
        ville.
      </p>
    );
  }

  return (
    <ul className="shop-list">
      {shops.map((shop) => (
        <li key={shop.id}>
          <button
            type="button"
            ref={(node) => {
              if (node) rows.current.set(shop.id, node);
              else rows.current.delete(shop.id);
            }}
            className={`shop-row${selectedId === shop.id ? " is-selected" : ""}`}
            onClick={() => onSelect(shop.id)}
          >
            <ShopThumb src={shop.imageUrl} name={shop.name} />

            <div className="shop-body">
              <div className="shop-title-row">
                <h2>{shop.name}</h2>
                <span className="shop-distance">{shop.distanceKm} km</span>
              </div>

              {shop.address && (
                <p className="shop-meta">{shop.address}</p>
              )}

              <p className="shop-meta shop-email">
                {shop.email ? (
                  <a
                    href={`mailto:${shop.email}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {shop.email}
                  </a>
                ) : (
                  <span className="na">Aucun mail trouvé</span>
                )}
              </p>

              <div className="shop-links">
                {shop.website && (
                  <a
                    href={shop.website}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Site
                  </a>
                )}
                {shop.instagram && (
                  <a
                    href={shop.instagram}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Instagram
                  </a>
                )}
                {shop.facebook && (
                  <a
                    href={shop.facebook}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Facebook
                  </a>
                )}
                {shop.phone && (
                  <a
                    href={`tel:${shop.phone}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {shop.phone}
                  </a>
                )}
                {!shop.website &&
                  !shop.instagram &&
                  !shop.facebook &&
                  !shop.phone && (
                    <span className="na">pas de lien</span>
                  )}
              </div>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
