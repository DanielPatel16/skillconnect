import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getServiceById } from "../../services/publicService";
import { getErrorMessage } from "../../services/api";
import Button from "../../components/common/Button";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import RatingBadge from "../../components/common/RatingBadge";
import Avatar from "../../components/providers/Avatar";
import VerifiedBadge from "../../components/providers/VerifiedBadge";
import ProfileSection from "../../components/providers/ProfileSection";
import AvailabilitySchedule from "../../components/providers/AvailabilitySchedule";
import PortfolioGallery from "../../components/providers/PortfolioGallery";
import ReviewsSection from "../../components/providers/ReviewsSection";
import FavoriteButton from "../../components/services/FavoriteButton";
import {
  formatPrice,
  formatLocation,
  formatArea,
} from "../../utils/formatUtils";

function Chip({ children }) {
  return (
    <li className="rounded-full bg-canvas px-3 py-1 text-xs text-ink-soft">
      {children}
    </li>
  );
}

function ServiceDetail() {
  const { id } = useParams();
  const { user, loading: authLoading } = useAuth();

  const [service, setService] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | notfound | error
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    getServiceById(id)
      .then((data) => {
        if (cancelled) return;
        setService(data);
        setStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        const code = error.response && error.response.status;
        if (code === 404 || code === 400) {
          setStatus("notfound");
        } else {
          setErrorMessage(getErrorMessage(error));
          setStatus("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  if (status === "loading") {
    return (
      <section className="mx-auto max-w-page px-4 py-16 sm:px-8">
        <Loader label="Loading service..." />
      </section>
    );
  }

  if (status === "notfound") {
    return (
      <section className="mx-auto max-w-page px-4 py-16 sm:px-8">
        <EmptyState
          title="Service not found"
          message="This service may have been removed or is no longer available."
          actionLabel="Browse services"
          actionTo="/services"
        />
      </section>
    );
  }

  if (status === "error") {
    return (
      <section className="mx-auto max-w-page px-4 py-16 sm:px-8">
        <ErrorState
          title="Could not load this service"
          message={errorMessage}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </section>
    );
  }

  const provider = service.provider;
  const category = service.category || {};
  const location = formatLocation(
    provider.location && provider.location.city,
    provider.location && provider.location.state
  );
  const serviceAreas = (service.serviceAreas || [])
    .map(formatArea)
    .filter(Boolean);
  const providerAreas = (provider.serviceAreas || [])
    .map(formatArea)
    .filter(Boolean);
  const years = provider.experienceYears;

  // The booking page is customer only. A logged-out visitor who opens it is
  // sent to the login page and brought back here after logging in.
  const bookPath = `/services/${service._id}/book`;

  // What the visitor can do, depending on who they are
  let action = null;
  if (!authLoading) {
    if (!user) {
      action = (
        <div className="space-y-2">
          <Button to={bookPath} fullWidth>
            Log in to book
          </Button>
          <Button to="/register" variant="secondary" fullWidth>
            Create an account
          </Button>
        </div>
      );
    } else if (user.role === "customer") {
      action = (
        <div className="space-y-2">
          {provider.isAvailable && (
            <Button to={bookPath} fullWidth>
              Request a booking
            </Button>
          )}
          <FavoriteButton serviceId={service._id} showLabel />
        </div>
      );
    } else {
      action = (
        <p className="rounded-xl bg-canvas p-3 text-sm text-ink-soft">
          Log in with a customer account to request a booking.
        </p>
      );
    }
  }

  return (
    <section className="mx-auto max-w-page px-4 py-8 sm:px-8 sm:py-12">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex flex-wrap items-center gap-2 text-sm text-ink-muted"
      >
        <Link to="/services" className="hover:text-brand-700">
          All services
        </Link>
        {category.slug && (
          <>
            <span aria-hidden="true">/</span>
            <Link
              to={`/services?category=${encodeURIComponent(category.slug)}`}
              className="hover:text-brand-700"
            >
              {category.name}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-8">
        {/* Price and booking box: first on phone, right column from lg */}
        <aside className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-soft sm:p-6 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-24">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
              Price
            </p>
            <p className="mt-1 text-3xl font-extrabold text-ink">
              {formatPrice(service)}
            </p>
          </div>

          {!provider.isAvailable && (
            <p className="rounded-xl bg-canvas p-3 text-sm text-ink-soft">
              This provider is not accepting new requests right now.
            </p>
          )}

          {action}

          <p className="text-xs leading-relaxed text-ink-muted">
            Payment is arranged directly with the provider. SkillConnect does
            not process payments.
          </p>

          <div className="flex items-center gap-3 border-t border-line pt-4">
            <Avatar name={provider.name} image={provider.profileImage} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">
                {provider.name}
              </p>
              <RatingBadge
                rating={provider.averageRating}
                count={provider.totalReviews}
              />
            </div>
          </div>
        </aside>

        {/* Main column */}
        <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-1">
          <div>
            {category.name && (
              <span className="rounded-full bg-canvas px-3 py-1 text-xs font-medium text-ink-soft">
                {category.name}
              </span>
            )}
            <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">
              {service.title}
            </h1>
          </div>

          <ProfileSection title="About this service">
            <p className="whitespace-pre-line text-sm leading-relaxed text-ink-soft sm:text-base">
              {service.description}
            </p>

            {serviceAreas.length > 0 && (
              <div className="mt-5">
                <p className="text-sm font-medium text-ink">Available in</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {serviceAreas.map((area) => (
                    <Chip key={area}>{area}</Chip>
                  ))}
                </ul>
              </div>
            )}
          </ProfileSection>

          <ProfileSection title="About the provider">
            <div className="flex items-start gap-4">
              <Avatar
                name={provider.name}
                image={provider.profileImage}
                size="lg"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold text-ink">
                    {provider.name}
                  </h3>
                  {provider.isVerified && <VerifiedBadge />}
                </div>
                <div className="mt-1">
                  <RatingBadge
                    rating={provider.averageRating}
                    count={provider.totalReviews}
                  />
                </div>
                <ul className="mt-2 space-y-0.5 text-sm text-ink-muted">
                  {location && <li>{location}</li>}
                  {typeof years === "number" && years > 0 && (
                    <li>
                      {years} {years === 1 ? "year" : "years"} of experience
                    </li>
                  )}
                </ul>
              </div>
            </div>

            {provider.bio ? (
              <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                {provider.bio}
              </p>
            ) : (
              <p className="mt-5 text-sm text-ink-muted">
                This provider has not added a bio yet.
              </p>
            )}

            {provider.skills && provider.skills.length > 0 && (
              <div className="mt-5">
                <p className="text-sm font-medium text-ink">Skills</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {provider.skills.map((skill) => (
                    <Chip key={skill}>{skill}</Chip>
                  ))}
                </ul>
              </div>
            )}

            {providerAreas.length > 0 && (
              <div className="mt-5">
                <p className="text-sm font-medium text-ink">
                  Areas the provider works in
                </p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {providerAreas.map((area) => (
                    <Chip key={area}>{area}</Chip>
                  ))}
                </ul>
              </div>
            )}
          </ProfileSection>

          <PortfolioGallery providerId={provider._id} />
          <AvailabilitySchedule providerId={provider._id} />
          <ReviewsSection providerId={provider._id} />
        </div>
      </div>
    </section>
  );
}

export default ServiceDetail;