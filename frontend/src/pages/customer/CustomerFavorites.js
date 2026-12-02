import { useState } from "react";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import RatingBadge from "../../components/common/RatingBadge";
import Button from "../../components/common/Button";
import Avatar from "../../components/providers/Avatar";
import VerifiedBadge from "../../components/providers/VerifiedBadge";
import ServiceCard from "../../components/services/ServiceCard";
import useAsync from "../../hooks/useAsync";
import {
  getFavorites,
  removeFavoriteProvider,
} from "../../services/favoriteService";
import { getErrorMessage } from "../../services/api";
import { formatLocation } from "../../utils/formatUtils";

// Providers that were saved earlier (the site has no public provider page,
// so they can only be removed here).
function SavedProviderRow({ provider, onRemoved }) {
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");

  const handleRemove = async () => {
    setRemoving(true);
    setError("");
    try {
      await removeFavoriteProvider(provider.id);
      onRemoved(provider.id);
    } catch (err) {
      if (err.response && err.response.status === 404) {
        onRemoved(provider.id); // already gone
      } else {
        setError(getErrorMessage(err));
        setRemoving(false);
      }
    }
  };

  const location = formatLocation(provider.city, provider.state);

  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <Avatar name={provider.name} image={provider.profileImage} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-ink">
              {provider.name}
            </p>
            {provider.isVerified && <VerifiedBadge />}
          </div>
          {location && (
            <p className="truncate text-xs text-ink-muted">{location}</p>
          )}
          <div className="mt-1">
            <RatingBadge
              rating={provider.averageRating}
              count={provider.totalReviews}
            />
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          loading={removing}
          onClick={handleRemove}
        >
          Remove
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}

function CustomerFavorites() {
  const favorites = useAsync(getFavorites);
  const [removedServices, setRemovedServices] = useState([]);
  const [removedProviders, setRemovedProviders] = useState([]);

  const services = favorites.data
    ? favorites.data.services.filter(
        (item) => !removedServices.includes(item.id)
      )
    : [];
  const providers = favorites.data
    ? favorites.data.providers.filter(
        (item) => !removedProviders.includes(item.id)
      )
    : [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          My favorites
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Services you saved to look at again later. Tap the heart on a card to
          remove it.
        </p>
      </div>

      {favorites.status === "loading" && (
        <Loader label="Loading your favorites..." />
      )}

      {favorites.status === "error" && (
        <ErrorState
          title="Could not load your favorites"
          message={favorites.error}
          onRetry={favorites.reload}
        />
      )}

      {favorites.status === "ready" && (
        <>
          <section aria-labelledby="saved-services">
            <h2
              id="saved-services"
              className="font-heading text-lg font-bold text-ink"
            >
              Saved services
              {services.length > 0 && (
                <span className="ml-2 text-sm font-normal text-ink-muted">
                  ({services.length})
                </span>
              )}
            </h2>

            <div className="mt-4">
              {services.length === 0 ? (
                <EmptyState
                  title="No favorite services yet"
                  message="Tap the heart on any service to save it here."
                  actionLabel="Browse services"
                  actionTo="/services"
                />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {services.map((item) => (
                    <ServiceCard
                      key={item.id}
                      // The favorites list uses "id"; the card expects "_id"
                      service={{ ...item, _id: item.id }}
                      onFavoriteChange={(isFavorite) => {
                        if (!isFavorite) {
                          setRemovedServices((previous) => [
                            ...previous,
                            item.id,
                          ]);
                        }
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          {providers.length > 0 && (
            <section aria-labelledby="saved-providers">
              <h2
                id="saved-providers"
                className="font-heading text-lg font-bold text-ink"
              >
                Saved providers
              </h2>
              <div className="mt-4 space-y-3">
                {providers.map((item) => (
                  <SavedProviderRow
                    key={item.id}
                    provider={item}
                    onRemoved={(id) =>
                      setRemovedProviders((previous) => [...previous, id])
                    }
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default CustomerFavorites;