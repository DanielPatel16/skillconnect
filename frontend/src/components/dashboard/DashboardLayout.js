import { NavLink, Outlet } from "react-router-dom";

// Shared frame for the customer, provider and admin dashboards.
// Phone / tablet: a row of tabs that scrolls sideways.
// Desktop (lg, 1024px and up): a side menu on the left.
function DashboardLayout({ label, links }) {
  const linkClasses = ({ isActive }) =>
    [
      "whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium",
      "transition-colors duration-200 lg:rounded-xl lg:py-2.5",
      isActive
        ? "border-brand-200 bg-brand-50 text-brand-700"
        : "border-line bg-surface text-ink-soft hover:bg-stone-100 hover:text-ink lg:border-transparent lg:bg-transparent",
    ].join(" ");

  return (
    <section className="mx-auto w-full max-w-page px-4 py-6 sm:px-8 sm:py-10">
      <div className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8">
        <aside className="mb-6 lg:sticky lg:top-24 lg:mb-0 lg:self-start">
          <p className="mb-3 hidden px-3 text-xs font-medium uppercase tracking-wider text-ink-muted lg:block">
            {label} dashboard
          </p>

          <nav
            aria-label={`${label} dashboard navigation`}
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0 lg:pb-0"
          >
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={linkClasses}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </section>
  );
}

export default DashboardLayout;