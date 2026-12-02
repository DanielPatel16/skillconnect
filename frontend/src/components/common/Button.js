import { Link } from "react-router-dom";

const variants = {
  // Near-black button: the main action
  primary:
    "bg-ink text-white hover:bg-ink-soft disabled:bg-ink/40",
  // White button with a soft border
  secondary:
    "bg-surface text-ink border border-line hover:bg-stone-50 disabled:text-ink-muted",
  // Teal accent, used sparingly
  accent:
    "bg-brand-600 text-white hover:bg-brand-700 disabled:bg-brand-600/40",
  // No background, for small actions
  ghost: "bg-transparent text-ink-soft hover:bg-stone-100 hover:text-ink",
  // For delete / suspend style actions
  danger:
    "bg-danger-600 text-white hover:bg-red-700 disabled:bg-danger-600/40",
};

const sizes = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-6 text-sm",
  lg: "h-12 px-8 text-base",
};

function Button({
  children,
  variant = "primary",
  size = "md",
  to,
  loading = false,
  disabled = false,
  fullWidth = false,
  className = "",
  type = "button",
  ...rest
}) {
  const classes = [
    "inline-flex items-center justify-center gap-2 rounded-full font-medium",
    "transition-colors duration-200 disabled:cursor-not-allowed",
    variants[variant],
    sizes[size],
    fullWidth ? "w-full" : "",
    className,
  ].join(" ");

  // If "to" is given, the button is a link to another page
  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}

export default Button;