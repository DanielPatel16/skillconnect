const BASE =
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium";

// Green "Active" / grey "Inactive" label. Also used by later admin pages.
function ActiveBadge({
  active,
  activeLabel = "Active",
  inactiveLabel = "Inactive",
}) {
  return (
    <span
      className={`${BASE} ${
        active
          ? "border-success-600/20 bg-success-50 text-success-600"
          : "border-line bg-stone-100 text-ink-soft"
      }`}
    >
      {active ? activeLabel : inactiveLabel}
    </span>
  );
}

export default ActiveBadge;