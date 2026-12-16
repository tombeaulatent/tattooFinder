import { ALLOWED_RADII } from "../types";
import { Loader } from "./Loader";
import "../styles/SearchBar.css";

interface Props {
  city: string;
  radiusKm: number;
  loading: boolean;
  onCityChange: (v: string) => void;
  onRadiusChange: (v: number) => void;
  onSearch: (refresh?: boolean) => void;
}

export function SearchBar({
  city,
  radiusKm,
  loading,
  onCityChange,
  onRadiusChange,
  onSearch,
}: Props) {
  return (
    <form
      className="search-bar"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(false);
      }}
    >
      <label className="search-field">
        <span>Ville</span>
        <input
          type="text"
          value={city}
          onChange={(e) => onCityChange(e.target.value)}
          placeholder="Nice"
          autoComplete="address-level2"
          disabled={loading}
        />
      </label>

      <label className="search-field">
        <span>Rayon</span>
        <select
          value={radiusKm}
          onChange={(e) => onRadiusChange(Number(e.target.value))}
          disabled={loading}
        >
          {ALLOWED_RADII.map((r) => (
            <option key={r} value={r}>
              {r} km
            </option>
          ))}
        </select>
      </label>

      <div className="search-actions">
        <button type="submit" className="btn-primary" disabled={loading}>
          <span className="btn-primary-text">
            {loading ? (
              <>
                <Loader size={16} label="Recherche" />
                Recherche…
              </>
            ) : (
              "Rechercher"
            )}
          </span>
        </button>
        <button
          type="button"
          className="btn-ghost"
          disabled={loading}
          onClick={() => onSearch(true)}
          title="Ignorer le cache et rescraper"
        >
          Actualiser
        </button>
      </div>
    </form>
  );
}
