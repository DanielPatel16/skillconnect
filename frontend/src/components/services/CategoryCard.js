import { Link } from "react-router-dom";

function CategoryCard({ category }) {
  return (
    <Link
      to={`/services?category=${encodeURIComponent(category.slug)}`}
      className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift sm:p-6"
    >
      <span
        aria-hidden="true"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-lg font-semibold text-brand-700"
      >
        {category.name.charAt(0).toUpperCase()}
      </span>

      <h3 className="mt-4 text-base font-semibold text-ink group-hover:text-brand-700">
        {category.name}
      </h3>

      {category.description && (
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">
          {category.description}
        </p>
      )}
    </Link>
  );
}

export default CategoryCard;