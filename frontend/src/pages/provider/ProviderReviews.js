import { useState } from "react";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import useAsync from "../../hooks/useAsync";
import { getErrorMessage } from "../../services/api";
import { getReceivedReviews } from "../../services/providerReviewService";
import { formatMonthYear } from "../../utils/formatUtils";

const PAGE_SIZE = 10;

// Loading function lives outside the component so it stays the same
// between renders (useAsync needs that).
const fetchFirstPage = () => getReceivedReviews({ page: 1, limit: PAGE_SIZE });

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

function ReviewsView({ initial }) {
  const [summary, setSummary] = useState(initial.summary);
  const [reviews, setReviews] = useState(initial.reviews);
  const [pagination, setPagination] = useState(initial.pagination);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");

  const hasMore = pagination.page < pagination.totalPages;

  const loadMore = async () => {
    setLoadingMore(true);
    setMoreError("");
    try {
      const data = await getReceivedReviews({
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

  if (reviews.length === 0) {
    return (
      <EmptyState
        title="No reviews yet"
        message="After you complete a booking, the customer can rate your work. Reviews will show up here."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary */}
      <Card>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-10">
          <div className="text-center sm:text-left">
            <p className="text-4xl font-extrabold text-ink">
              {Number(summary.averageRating || 0).toFixed(1)}
            </p>
            <div className="mt-1 flex justify-center sm:justify-start">
              <Stars value={summary.averageRating || 0} />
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
      </Card>

      {/* Reviews */}
      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">
          What customers said
        </h2>
        <ul className="mt-2 divide-y divide-line">
          {reviews.map((review) => (
            <li key={review.id} className="py-5 first:pt-3 last:pb-0">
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
          <p className="mt-3 text-center text-sm text-danger-600" role="alert">
            {moreError}
          </p>
        )}

        {hasMore && (
          <div className="mt-5 flex justify-center">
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
      </Card>
    </div>
  );
}

function ProviderReviews() {
  const result = useAsync(fetchFirstPage);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Reviews
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Ratings from customers who completed a booking with you. Customer
          names are shortened for privacy.
        </p>
      </div>

      {result.status === "loading" && <Loader label="Loading reviews..." />}

      {result.status === "error" && (
        <ErrorState
          title="Could not load your reviews"
          message={result.error}
          onRetry={result.reload}
        />
      )}

      {result.status === "ready" && <ReviewsView initial={result.data} />}
    </div>
  );
}

export default ProviderReviews;