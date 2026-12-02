// A row of filter buttons. On a phone the row scrolls sideways.
// options: [{ value, label }]
function FilterPills({ options, value, onChange, label }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={[
              "whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200",
              active
                ? "border-brand-200 bg-brand-50 text-brand-700"
                : "border-line bg-surface text-ink-soft hover:bg-stone-100",
            ].join(" ")}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default FilterPills;