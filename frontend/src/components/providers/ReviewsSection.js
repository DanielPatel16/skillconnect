import { useEffect, useState } from "react";
import { getProviderReviews } from "../../services/publicService";
import { getErrorMessage } from "../../services/api";
import Loader from "../common/Loader";
import ErrorState from "../common/ErrorState";
import ProfileSection from "./ProfileSection";
import { formatMonthYear } from "../../utils/formatUtils";

const PAGE_SIZE = 5;

function Stars({ value }) {
  const filled = Math.round(value);
  return (
    <span className="inline-flex gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg
          key={n}
          viewBox="0 0 20 20"
          className={`h-4 w-4 ${n <= filled ? "text-amber-500" : "text-line"}`}
          fill="currentColor"
        >
          <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.8 4.8 17.6l1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
        </svg>
      ))}
    </span>
  );
}

function ReviewsSection({ providerId }) {
  const [summary, setSummary] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    getProviderReviews(providerId, { page: 1, limit: PAGE_SIZE })
      .then((data) => {
        if (cancelled) return;
        setSummary(data.summary);
        setReviews(data.reviews);
        setPagination(data.pagination);
        setStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(getErrorMessage(error));
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [providerId, reloadKey]);

  const loadMore = async () => {
    setLoadingMore(true);
    setMoreError("");
    try {
      const data = await getProviderReviews(providerId, {
        page: pagination.page + 1,
        limit: PAGE_SIZE,
      });
      setReviews((previous) => {
        const known = new Set(previous.map((review) => review.id));
        return [...previous, ...data.reviews.filter((r) => !known.has(r.id))];
      });
      setPagination(data.pagination);
      setSummary(data.summary);
    } catch (error) {
      setMoreError(getErrorMessage(error));
    } finally {
      setLoadingMore(false);
    }
  };

  let content = null;

  if (status === "loading") {
    content = <Loader label="Loading reviews..." />;
  } else if (status === "error") {
    content = (
      <ErrorState
        title="Could not load reviews"
        message={errorMessage}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  } else if (!summary || summary.totalReviews === 0) {
    content = (
      <p className="text-sm text-ink-muted">
        No reviews yet. Reviews appear here after customers complete a booking.
      </p>
    );
  } else {
    const hasMore = pagination && pagination.page < pagination.totalPages;

    content = (
      <>
        {/* Summary: stacked on phone, side by side from tablet */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-10">
          <div className="text-center sm:text-left">
            <p className="text-4xl font-extrabold text-ink">
              {Number(summary.averageRating).toFixed(1)}
            </p>
            <div className="mt-1 flex justify-center sm:justify-start">
              <Stars value={summary.averageRating} />
            </div>
            <p className="mt-1 text-sm text-ink-muted">
              {summary.totalReviews}{" "}
              {summary.totalReviews === 1 ? "review" : "reviews"}
            </p>
          </div>

          <ul className="w-full flex-1 space-y-1.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = summary.breakdown[star] || 0;
              const percent = summary.totalReviews
                ? (count / summary.totalReviews) * 100
                : 0;
              return (
                <li key={star} className="flex items-center gap-3 text-xs">
                  <span className="w-10 shrink-0 text-ink-soft">
                    {star} star
                  </span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-canvas">
                    <span
                      className="block h-full rounded-full bg-brand-500"
                      style={{ width: `${percent}%` }}
                    />
                  </span>
                  <span className="w-6 shrink-0 text-right text-ink-muted">
                    {count}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <ul className="mt-6 divide-y divide-line border-t border-line">
          {reviews.map((review) => (
            <li key={review.id} className="py-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">
                  {review.customerName}
                </p>
                <p className="text-xs text-ink-muted">
                  {formatMonthYear(review.createdAt)}
                </p>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Stars value={review.rating} />
                <span className="sr-only">{review.rating} out of 5 stars</span>
                {review.serviceTitle && (
                  <span className="text-xs text-ink-muted">
                    for {review.serviceTitle}
                  </span>
                )}
              </div>
              {review.comment && (
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                  {review.comment}
                </p>
              )}
            </li>
          ))}
        </ul>

        {moreError && (
          <p className="mt-2 text-center text-sm text-danger-600">
            {moreError}
          </p>
        )}

        {hasMore && (
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink transition hover:border-ink-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loadingMore ? "Loading..." : "Show more reviews"}
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <ProfileSection
      id="reviews"
      title="Reviews"
      subtitle="From customers who completed a booking."
    >
      {content}
    </ProfileSection>
  );
}

export default ReviewsSection;