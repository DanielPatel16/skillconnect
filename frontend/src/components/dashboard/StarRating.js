import { useRef } from "react";

function Star({ filled, className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path
        strokeLinejoin="round"
        d="M11.48 3.5a.56.56 0 0 1 1.04 0l2.13 5.11a.56.56 0 0 0 .48.35l5.52.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 0 0-.18.56l1.29 5.38a.56.56 0 0 1-.84.61l-4.73-2.89a.56.56 0 0 0-.58 0l-4.73 2.89a.56.56 0 0 1-.84-.61l1.29-5.38a.56.56 0 0 0-.18-.56l-4.2-3.6a.56.56 0 0 1 .32-.99l5.52-.44a.56.56 0 0 0 .48-.35l2.13-5.11Z"
      />
    </svg>
  );
}

// Read-only stars
export function StarDisplay({ rating }) {
  return (
    <span
      role="img"
      aria-label={`${rating} out of 5 stars`}
      className="inline-flex gap-0.5 text-amber-500"
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} filled={n <= rating} className="h-4 w-4" />
      ))}
    </span>
  );
}

// Star picker. Works with touch, mouse and the keyboard (arrow keys).
function StarRating({ value, onChange, disabled = false }) {
  const refs = useRef([]);

  const choose = (rating) => {
    onChange(rating);
    const button = refs.current[rating - 1];
    if (button) button.focus();
  };

  const handleKeyDown = (event) => {
    if (disabled) return;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      choose(Math.min(5, (value || 0) + 1));
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      choose(Math.max(1, (value || 2) - 1));
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label="Star rating"
      className="inline-flex gap-1 text-amber-500"
      onKeyDown={handleKeyDown}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          ref={(element) => {
            refs.current[n - 1] = element;
          }}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
          tabIndex={value === n || (!value && n === 1) ? 0 : -1}
          disabled={disabled}
          onClick={() => onChange(n)}
          className="flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-200 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Star filled={n <= value} className="h-7 w-7" />
        </button>
      ))}
    </div>
  );
}

export default StarRating;