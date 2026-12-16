import { useState } from "react";
import { Loader } from "./components/Loader";
import { SearchBar } from "./components/SearchBar";
import { SearchVerbose } from "./components/SearchVerbose";
import { ShopList } from "./components/ShopList";
import { ShopMap } from "./components/ShopMap";
import { useSearch } from "./hooks/useSearch";
import type { FilterMode } from "./types";
import { downloadCsv, shopsToCsv } from "./utils/csv";
import { filterShops } from "./utils/filters";
import "./styles/App.css";

const FILTERS: ReadonlyArray<[FilterMode, string]> = [
  ["all", "Tous"],
  ["email", "Avec email"],
  ["website", "Avec lien"],
];

export default function App() {
  const [city, setCity] = useState("Nice");
  const [radiusKm, setRadiusKm] = useState(15);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [listFocus, setListFocus] = useState<{ id: string; token: number } | null>(
    null
  );

  const {
    loading,
    error,
    result,
    selectedId,
    setSelectedId,
    runSearch,
    logs,
  } = useSearch(city, radiusKm);

  const filtered = filterShops(result?.shops ?? [], filter);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Tattoo Finder</h1>
        <p className="subtitle">
          Trouve les salons existants en saisissant une ville et un rayon. 
          <br/><br/>
          <i className="subtitle-muted">
          (Attention, certains salons peuvent ne pas être encore repertoriés. 
          Les ressources sont récupérés via OpenStreetMap et les sites des salons.)
          </i>
        </p>
      </header>

      <SearchBar
        city={city}
        radiusKm={radiusKm}
        loading={loading}
        onCityChange={setCity}
        onRadiusChange={setRadiusKm}
        onSearch={runSearch}
      />

      {error && <p className="banner banner--error">{error}</p>}

      {loading && (
        <div className="loader-banner">
          <Loader size={26} label="Recherche en cours" />
          <div className="loader-banner__body">
            <p className="loader-banner__text">
              Recherche en cours… cela peut prendre jusqu&apos;à 1 minute.
            </p>
            <SearchVerbose logs={logs} />
          </div>
        </div>
      )}

      {result && !loading && (
        <>
          <div className="toolbar">
            <p className="toolbar-meta">
              <strong>{result.shops.length}</strong> salon
              {result.shops.length > 1 ? "s" : ""} près de{" "}
              <em>{result.center.displayName.split(",")[0]}</em>
            </p>

            <div className="toolbar-actions">
              <div className="filters" role="group" aria-label="Filtres">
                {FILTERS.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`filter-btn${filter === id ? " is-active" : ""}`}
                    onClick={() => setFilter(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn-ghost"
                onClick={() =>
                  downloadCsv(
                    `salons-tattoo-${result.city}-${result.radiusKm}km.csv`,
                    shopsToCsv(filtered)
                  )
                }
                disabled={filtered.length === 0}
              >
                Exporter CSV
              </button>
            </div>
          </div>

          <div className="layout">
            <section className="layout-list" aria-label="Liste des salons">
              <ShopList
                shops={filtered}
                selectedId={selectedId}
                focusRequest={listFocus}
                onSelect={setSelectedId}
              />
            </section>
            <section className="layout-map" aria-label="Carte">
              <ShopMap
                center={result.center}
                shops={filtered}
                selectedId={selectedId}
                onSelect={(id) => {
                  setSelectedId(id);
                  setListFocus((prev) => ({
                    id,
                    token: (prev?.token ?? 0) + 1,
                  }));
                }}
              />
            </section>
          </div>
        </>
      )}

      {!result && !loading && !error && (
        <p className="hint">
          Appuie sur 'Rechercher' pour commencer.
        </p>
      )}
    </div>
  );
}
