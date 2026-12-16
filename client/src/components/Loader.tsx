import "../styles/Loader.css";

interface Props {
  size?: number;
  label?: string;
}

export function Loader({ size = 28, label = "Chargement" }: Props) {
  return (
    <span className="loader" role="status" aria-live="polite" aria-label={label}>
      <svg
        className="loader__svg"
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden
      >
        <circle
          className="loader__track"
          cx="24"
          cy="24"
          r="18"
          stroke="currentColor"
          strokeWidth="3"
          opacity="0.2"
        />
        <path
          className="loader__arc"
          d="M42 24a18 18 0 0 0-18-18"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
