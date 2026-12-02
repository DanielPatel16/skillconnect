// Shared frame for the Login and Register pages.
// Phone/tablet: one centered card. Desktop (lg and up): card + benefits panel.

const benefits = [
  "Find trusted local skill providers",
  "Send booking requests in a few taps",
  "Pay directly, with no hidden fees",
];

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <section className="mx-auto w-full max-w-page px-4 py-8 sm:px-8 sm:py-12 lg:py-16">
      <div className="mx-auto grid max-w-5xl items-center gap-8 lg:grid-cols-2 lg:gap-14">
        {/* Benefits panel: desktop only */}
        <aside className="hidden lg:block">
          <p className="text-sm font-medium uppercase tracking-wide text-brand-600">
            SkillConnect
          </p>
          <h2 className="mt-3 font-heading text-4xl font-extrabold leading-tight tracking-tight text-ink">
            Skills and people, connected.
          </h2>
          <p className="mt-4 max-w-md text-ink-soft">
            One simple place to offer your skills or to find someone who has
            the skill you need.
          </p>
          <ul className="mt-8 space-y-4">
            {benefits.map((item) => (
              <li key={item} className="flex items-start gap-3 text-ink-soft">
                <span
                  className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-brand-50 text-brand-600"
                  aria-hidden="true"
                >
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="3"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </aside>

        {/* Form card */}
        <div className="mx-auto w-full max-w-md lg:max-w-none">
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-soft sm:p-8">
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2 text-sm text-ink-soft">{subtitle}</p>
            )}

            <div className="mt-6">{children}</div>
          </div>

          {footer && (
            <p className="mt-6 text-center text-sm text-ink-soft">{footer}</p>
          )}
        </div>
      </div>
    </section>
  );
}

export default AuthLayout;