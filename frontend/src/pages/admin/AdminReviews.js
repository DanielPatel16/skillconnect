import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import FilterPills from "../../components/admin/FilterPills";
import { ReviewStatusBadge } from "../../components/admin/ModerationBadges";
import useAsync from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/api";
import {
  getAdminReviews,
  moderateAdminReview,
} from "../../services/adminService";
import {
  REVIEW_STATUS_LABELS,
  formatAdminDate,
  starsText,
} from "../../utils/adminUtils";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "hidden", label: "Hidden" },
];
const VALID_STATUSES = FILTERS.map((filter) => filter.value);
const DEFAULT_STATUS = "all";
const PAGE_SIZE = 10;

// The buttons an admin can press. A review never goes back to "pending".
const ACTIONS = [
  { status: "approved", label: "Approve", variant: "primary" },
  { status: "rejected", label: "Reject", variant: "secondary" },
  { status: "hidden", label: "Hide", variant: "secondary" },
];

function AdminReviews() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawStatus = searchParams.get("status") || DEFAULT_STATUS;
  const status = VALID_STATUSES.includes(rawStatus) ? rawStatus : DEFAULT_STATUS;
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const fetchReviews = useCallback(
    () => getAdminReviews({ status, page, limit: PAGE_SIZE }),
    [status, page]
  );
  const reviews = useAsync(fetchReviews);

  // Changes made on this page, by review id. The list from the server is not
  // reloaded, so a row keeps its place and only its badge changes.
  const [overrides, setOverrides] = useState({});
  const [busy, setBusy] = useState(null); // { id, status }
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    setOverrides({});
  }, [reviews.data]);

  const changeStatus = (value) => {
    setNotice("");
    setActionError("");
    setSearchParams(value === DEFAULT_STATUS ? {} : { status: value });
  };

  const changePage = (nextPage) => {
    const params = {};
    if (status !== DEFAULT_STATUS) params.status = status;
    if (nextPage > 1) params.page = String(nextPage);
    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const moderate = async (review, nextStatus) => {
    setBusy({ id: review.id, status: nextStatus });
    setNotice("");
    setActionError("");

    try {
      const saved = await moderateAdminReview(review.id, nextStatus);
      setOverrides((previous) => ({
        ...previous,
        [review.id]: {
          moderationStatus: saved.moderationStatus,
          moderatedAt: saved.moderatedAt,
          moderatedBy: user?.name || null,
        },
      }));
      setNotice(
        `The review is now ${REVIEW_STATUS_LABELS[
          saved.moderationStatus
        ].toLowerCase()}.`
      );
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const activeLabel = FILTERS.find((filter) => filter.value === status).label;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Reviews
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Only approved reviews are public and count toward a provider&apos;s
          rating. You can change a decision later, but a review can never go
          back to pending.
        </p>
      </div>

      <FilterPills
        label="Filter reviews by status"
        options={FILTERS}
        value={status}
        onChange={changeStatus}
      />

      {notice && (
        <p
          role="status"
          className="rounded-xl border border-success-600/20 bg-success-50 p-3 text-sm text-success-600"
        >
          {notice}
        </p>
      )}

      {actionError && (
        <p
          role="alert"
          className="rounded-xl border border-danger-600/20 bg-danger-50 p-3 text-sm text-danger-600"
        >
          {actionError}
        </p>
      )}

      {reviews.status === "loading" && <Loader label="Loading reviews..." />}

      {reviews.status === "error" && (
        <ErrorState
          title="Could not load reviews"
          message={reviews.error}
          onRetry={reviews.reload}
        />
      )}

      {reviews.status === "ready" && reviews.data.reviews.length === 0 && (
        <EmptyState
          title={
            status === "all" ? "No reviews yet" : `No "${activeLabel}" reviews`
          }
          message={
            status === "all"
              ? "Reviews written by customers will show up here."
              : "Try another filter to see the other reviews."
          }
        />
      )}

      {reviews.status === "ready" && reviews.data.reviews.length > 0 && (
        <>
          <div className="space-y-3">
            {reviews.data.reviews.map((original) => {
              const review = overrides[original.id]
                ? { ...original, ...overrides[original.id] }
                : original;
              const rowBusy = busy && busy.id === review.id;

              return (
                <Card key={review.id}>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p
                        className="text-lg tracking-wider text-brand-600"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {starsText(review.rating)}
                      </p>
                      <p className="mt-1 text-sm text-ink">
                        <span className="font-medium">
                          {review.customer?.name || "Unknown customer"}
                        </span>{" "}
                        <span className="text-ink-soft">reviewed</span>{" "}
                        <span className="font-medium">
                          {review.provider?.name || "a provider"}
                        </span>
                      </p>
                      {review.serviceTitle ? (
                        <p className="text-xs text-ink-muted">
                          Service: {review.serviceTitle}
                        </p>
                      ) : null}
                    </div>
                    <ReviewStatusBadge status={review.moderationStatus} />
                  </div>

                  <p className="mt-3 whitespace-pre-wrap break-words text-sm text-ink-soft">
                    {review.comment || "No comment was written."}
                  </p>

                  <p className="mt-3 text-xs text-ink-muted">
                    Written {formatAdminDate(review.createdAt)}
                    {review.moderatedBy
                      ? ` · Last decision by ${review.moderatedBy} on ${formatAdminDate(
                          review.moderatedAt
                        )}`
                      : ""}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {ACTIONS.filter(
                      (action) => action.status !== review.moderationStatus
                    ).map((action) => (
                      <Button
                        key={action.status}
                        size="sm"
                        variant={action.variant}
                        loading={rowBusy && busy.status === action.status}
                        disabled={Boolean(rowBusy)}
                        onClick={() => moderate(review, action.status)}
                      >
                        {action.label}
                      </Button>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>

          {reviews.data.pagination.totalPages > 1 && (
            <Pagination
              page={reviews.data.pagination.page}
              totalPages={reviews.data.pagination.totalPages}
              onChange={changePage}
            />
          )}
        </>
      )}
    </div>
  );
}

export default AdminReviews;