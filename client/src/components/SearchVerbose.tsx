import { useState } from "react";
import type { SearchLogLine } from "../hooks/useSearch";
import "../styles/SearchVerbose.css";

interface Props {
  logs: SearchLogLine[];
}

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10.4 10.4 0 0 1 12 5c5 0 9.3 3.1 11 7.5a11.6 11.6 0 0 1-3.1 4.4M6.1 6.1A11.7 11.7 0 0 0 1 12.5C2.7 16.9 7 20 12 20c1.6 0 3.1-.3 4.5-.9"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M1 12.5C2.7 8.1 7 5 12 5s9.3 3.1 11 7.5C21.3 16.9 17 20 12 20S2.7 16.9 1 12.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12.5" r="3" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function SearchVerbose({ logs }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="search-verbose">
      <button
        type="button"
        className={`search-verbose__toggle${open ? " is-open" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={open ? "Masquer le détail" : "Afficher le détail (--verbose)"}
      >
        <EyeIcon open={open} />
        <span>{open ? "Masquer le détail" : "Détail de la recherche"}</span>
        <span className="search-verbose__count">{logs.length}</span>
      </button>

      {open && (
        <pre className="search-verbose__panel" aria-live="polite">
          {logs.length === 0
            ? "En attente des logs…"
            : logs
                .map((l) => {
                  const t = l.at.slice(11, 19);
                  const mark =
                    l.level === "error" ? "✖" : l.level === "warn" ? "⚠" : "·";
                  return `[${t}] ${mark} ${l.message}`;
                })
                .join("\n")}
        </pre>
      )}
    </div>
  );
}
