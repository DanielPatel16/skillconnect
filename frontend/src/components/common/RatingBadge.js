function RatingBadge({ rating, count, className = "" }) {
  // A provider with no approved reviews yet
  if (!count) {
    return (
      <span className={`text-xs font-medium text-ink-muted ${className}`}>
        New
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium text-ink ${className}`}
    >
      <svg
        viewBox="0 0 20 20"
        className="h-4 w-4 text-amber-500"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.8 4.8 17.6l1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
      </svg>
      <span>{Number(rating).toFixed(1)}</span>
      <span className="font-normal text-ink-muted">({count})</span>
    </span>
  );
}

export default RatingBadge;