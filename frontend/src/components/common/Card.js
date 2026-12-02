function Card({ children, className = "", hover = false, padding = true }) {
  const classes = [
    "rounded-2xl border border-line bg-surface shadow-soft",
    hover
      ? "transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift"
      : "",
    padding ? "p-5 sm:p-6" : "",
    className,
  ].join(" ");

  return <div className={classes}>{children}</div>;
}

export default Card;