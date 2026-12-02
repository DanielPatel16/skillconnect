function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;

  const buttonClass =
    "rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink transition hover:border-ink-muted disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line";

  return (
    <nav
      className="mt-10 flex items-center justify-center gap-3 sm:gap-4"
      aria-label="Pagination"
    >
      <button
        type="button"
        className={buttonClass}
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
      >
        Previous
      </button>

      <span className="text-sm text-ink-soft">
        Page {page} of {totalPages}
      </span>

      <button
        type="button"
        className={buttonClass}
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
      >
        Next
      </button>
    </nav>
  );
}

export default Pagination;