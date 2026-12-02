function Input({
  label,
  name,
  error,
  hint,
  as = "input",
  className = "",
  ...rest
}) {
  const Tag = as;
  const id = name;

  // text-base (16px) on phones stops iPhones zooming in when a field is
  // tapped. From tablets up (sm) the smaller text-sm is used.
  const fieldClasses = [
    "w-full rounded-xl border bg-surface px-4 text-base text-ink sm:text-sm",
    "placeholder:text-ink-muted transition-colors duration-200",
    "focus:border-brand-500 focus:outline-none",
    as === "textarea" ? "py-3 min-h-[120px] resize-y" : "h-11",
    error ? "border-danger-600" : "border-line",
    className,
  ].join(" ");

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-sm font-medium text-ink"
        >
          {label}
        </label>
      )}

      <Tag
        id={id}
        name={name}
        className={fieldClasses}
        aria-invalid={error ? "true" : "false"}
        aria-describedby={error ? `${id}-error` : undefined}
        {...rest}
      />

      {hint && !error && (
        <p className="mt-1.5 text-xs text-ink-muted">{hint}</p>
      )}

      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default Input;