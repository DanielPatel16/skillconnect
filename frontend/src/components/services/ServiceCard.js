import { Link } from "react-router-dom";
import Avatar from "../providers/Avatar";
import VerifiedBadge from "../providers/VerifiedBadge";
import RatingBadge from "../common/RatingBadge";
import FavoriteButton from "./FavoriteButton";
import { formatPrice, formatLocation } from "../../utils/formatUtils";

// onFavoriteChange(isFavorite) is optional (the Favorites page uses it)
function ServiceCard({ service, onFavoriteChange }) {
  const provider = service.provider || {};
  const category = service.category || {};
  const location = formatLocation(provider.city, provider.state);

  return (
    <div className="relative h-full">
      <Link
        to={`/services/${service._id}`}
        className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift sm:p-6"
      >
        {category.name && (
          <span className="w-fit rounded-full bg-canvas px-3 py-1 text-xs font-medium text-ink-soft">
            {category.name}
          </span>
        )}

        <h3
          className={`mt-3 text-lg font-semibold leading-snug text-ink group-hover:text-brand-700 ${
            category.name ? "" : "pr-10"
          }`}
        >
          {service.title}
        </h3>

        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-muted">
          {service.description}
        </p>

        <p className="mt-4 text-base font-semibold text-ink">
          {formatPrice(service)}
        </p>

        {/* Provider summary pinned to the bottom of the card */}
        <div className="mt-auto flex items-center gap-3 border-t border-line pt-4">
          <Avatar
            name={provider.name}
            image={provider.profileImage}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="truncate text-sm font-medium text-ink">
                {provider.name}
              </span>
              {provider.isVerified && <VerifiedBadge />}
            </div>
            {location && (
              <p className="truncate text-xs text-ink-muted">{location}</p>
            )}
          </div>
          <RatingBadge
            rating={provider.averageRating}
            count={provider.totalReviews}
          />
        </div>
      </Link>

      {/* The heart is next to the link, not inside it (a button inside a link is not valid) */}
      <div className="absolute right-3 top-3 z-10">
        <FavoriteButton
          serviceId={service._id}
          onChange={onFavoriteChange}
        />
      </div>
    </div>
  );
}

export default ServiceCard;