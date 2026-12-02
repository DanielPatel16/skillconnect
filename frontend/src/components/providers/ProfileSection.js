// A white titled box used for every section of the service/provider page
function ProfileSection({ id, title, subtitle, children }) {
  return (
    <section
      id={id}
      className="rounded-2xl border border-line bg-surface p-5 shadow-soft sm:p-6"
    >
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default ProfileSection;