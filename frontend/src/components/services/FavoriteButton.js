import { useEffect, useState } from "react";
import { useFavorites } from "../../context/FavoritesContext";

function Heart({ filled }) {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
      />
    </svg>
  );
}

// Heart button for saving a service. Shown to customers only.
// showLabel: wide button with text (service page). Without it: a round icon (cards).
// onChange(isFavorite): called after the server accepted the change.
function FavoriteButton({ serviceId, showLabel = false, onChange }) {
  const { isCustomer, loaded, isServiceFavorite, setServiceFavorite } =
    useFavorites();
  const [error, setError] = useState("");

  // The error message disappears by itself
  useEffect(() => {
    if (!error) return undefined;
    const timer = setTimeout(() => setError(""), 4000);
    return () => clearTimeout(timer);
  }, [error]);

  if (!isCustomer || !loaded) return null;

  const active = isServiceFavorite(serviceId);

  const handleClick = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    setError("");

    const next = !active;
    const result = await setServiceFavorite(serviceId, next);

    if (!result.ok) {
      if (result.message) setError(result.message);
      return;
    }
    if (onChange) onChange(next);
  };

  if (showLabel) {
    return (
      <div>
        <button
          type="button"
          onClick={handleClick}
          aria-pressed={active}
          className={[
            "inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border px-6 text-sm font-medium transition-colors duration-200",
            active
              ? "border-brand-200 bg-brand-50 text-brand-700"
              : "border-line bg-surface text-ink hover:bg-stone-50",
          ].join(" ")}
        >
          <Heart filled={active} />
          {active ? "Saved to favorites" : "Save to favorites"}
        </button>
        {error && (
          <p role="alert" className="mt-2 text-xs text-danger-600">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={active}
        aria-label={active ? "Remove from favorites" : "Add to favorites"}
        className={[
          "flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface shadow-soft transition-colors duration-200",
          active ? "text-brand-600" : "text-ink-muted hover:text-brand-700",
        ].join(" ")}
      >
        <Heart filled={active} />
      </button>
      {error && (
        <p
          role="alert"
          className="absolute right-0 top-full z-20 mt-2 w-56 rounded-xl border border-line bg-danger-50 p-3 text-xs text-danger-600 shadow-lift"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export default FavoriteButton;