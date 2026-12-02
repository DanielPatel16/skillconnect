function Loader({ label = "Loading...", fullPage = false }) {
  const wrapper = fullPage
    ? "flex min-h-[60vh] items-center justify-center"
    : "flex items-center justify-center py-12";

  return (
    <div className={wrapper} role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3">
        <span
          className="h-8 w-8 animate-spin rounded-full border-[3px] border-line border-t-brand-600"
          aria-hidden="true"
        />
        <p className="text-sm text-ink-muted">{label}</p>
      </div>
    </div>
  );
}

export default Loader;