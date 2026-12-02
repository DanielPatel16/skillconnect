import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import ReviewForm from "../../components/dashboard/ReviewForm";
import { StarDisplay } from "../../components/dashboard/StarRating";
import useAsync from "../../hooks/useAsync";
import {
  getAllCompletedBookings,
  getAllMyReviews,
  createReview,
  updateReview,
} from "../../services/reviewService";
import { formatTime } from "../../utils/formatUtils";
import { formatBookingDate } from "../../utils/bookingUtils";

// Defined outside the component so it stays the same between renders
const loadReviewData = async () => {
  const [completed, reviews] = await Promise.all([
    getAllCompletedBookings(),
    getAllMyReviews(),
  ]);
  return { completed, reviews };
};

const STATUS_INFO = {
  approved: { label: "Published", className: "bg-success-50 text-success-600" },
  pending: {
    label: "Awaiting approval",
    className: "bg-amber-50 text-amber-700",
  },
  hidden: { label: "Hidden by admin", className: "bg-stone-100 text-ink-soft" },
  rejected: { label: "Rejected", className: "bg-danger-50 text-danger-600" },
};

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ReviewsContent({ initial }) {
  const [searchParams] = useSearchParams();

  const completed = initial.completed;
  const [reviews, setReviews] = useState(initial.reviews);
  // A link such as /customer/reviews?booking=<id> opens that form at once
  const [openBookingId, setOpenBookingId] = useState(
    searchParams.get("booking") || ""
  );
  const [editingId, setEditingId] = useState("");
  const [notice, setNotice] = useState("");

  const reviewedIds = new Set(reviews.map((review) => String(review.bookingId)));
  const waiting = completed.filter(
    (booking) => !reviewedIds.has(String(booking.id))
  );

  const handleCreate = async (booking, values) => {
    const created = await createReview({
      bookingId: booking.id,
      rating: values.rating,
      comment: values.comment,
    });
    setReviews((previous) => [
      { ...created, provider: booking.provider },
      ...previous,
    ]);
    setOpenBookingId("");
    setNotice("Thank you! Your review has been published.");
  };

  const handleUpdate = async (review, values) => {
    const updated = await updateReview(review.id, {
      rating: values.rating,
      comment: values.comment,
    });
    setReviews((previous) =>
      previous.map((item) =>
        item.id === review.id ? { ...item, ...updated } : item
      )
    );
    setEditingId("");
    setNotice("Your review has been updated.");
  };

  if (completed.length === 0 && reviews.length === 0) {
    return (
      <EmptyState
        title="Nothing to review yet"
        message="Once a provider marks one of your bookings as completed, you can rate it here."
        actionLabel="View my bookings"
        actionTo="/customer/bookings"
      />
    );
  }

  return (
    <div className="space-y-8">
      {notice && (
        <div
          role="status"
          className="rounded-xl bg-success-50 p-3 text-sm text-success-600"
        >
          {notice}
        </div>
      )}

      {/* Completed bookings without a review */}
      {waiting.length > 0 && (
        <section aria-labelledby="waiting-reviews">
          <h2
            id="waiting-reviews"
            className="font-heading text-lg font-bold text-ink"
          >
            Waiting for your review
            <span className="ml-2 text-sm font-normal text-ink-muted">
              ({waiting.length})
            </span>
          </h2>

          <div className="mt-4 space-y-4">
            {waiting.map((booking) => {
              const open = openBookingId === String(booking.id);
              return (
                <Card key={booking.id}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {booking.service.title}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {booking.provider.name}
                        {booking.provider.city
                          ? ` · ${booking.provider.city}`
                          : ""}
                      </p>
                      <p className="mt-1.5 text-sm text-ink-soft">
                        {formatBookingDate(booking.date)} ·{" "}
                        {formatTime(booking.startTime)} –{" "}
                        {formatTime(booking.endTime)}
                      </p>
                    </div>
                    {!open && (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setOpenBookingId(String(booking.id));
                          setNotice("");
                        }}
                      >
                        Write a review
                      </Button>
                    )}
                  </div>

                  {open && (
                    <div className="mt-5 border-t border-line pt-5">
                      <ReviewForm
                        idPrefix={String(booking.id)}
                        submitLabel="Submit review"
                        onSubmit={(values) => handleCreate(booking, values)}
                        onCancel={() => setOpenBookingId("")}
                      />
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Reviews already written */}
      <section aria-labelledby="my-reviews">
        <h2 id="my-reviews" className="font-heading text-lg font-bold text-ink">
          Your reviews
          {reviews.length > 0 && (
            <span className="ml-2 text-sm font-normal text-ink-muted">
              ({reviews.length})
            </span>
          )}
        </h2>

        <div className="mt-4 space-y-4">
          {reviews.length === 0 ? (
            <p className="rounded-xl bg-canvas p-4 text-sm text-ink-soft">
              You have not written any reviews yet.
            </p>
          ) : (
            reviews.map((review) => {
              const info = STATUS_INFO[review.moderationStatus] || {
                label: review.moderationStatus,
                className: "bg-stone-100 text-ink-soft",
              };
              const editable =
                review.moderationStatus === "approved" ||
                review.moderationStatus === "pending";
              const editing = editingId === review.id;

              return (
                <Card key={review.id}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {review.serviceTitle || "Service"}
                      </p>
                      {review.provider && review.provider.name && (
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {review.provider.name}
                        </p>
                      )}
                    </div>
                    <span
                      className={`inline-flex w-fit flex-none rounded-full px-3 py-1 text-xs font-medium ${info.className}`}
                    >
                      {info.label}
                    </span>
                  </div>

                  {!editing && (
                    <>
                      <div className="mt-3 flex items-center gap-2">
                        <StarDisplay rating={review.rating} />
                        <span className="text-xs text-ink-muted">
                          {formatDate(review.createdAt)}
                        </span>
                      </div>

                      {review.comment ? (
                        <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">
                          {review.comment}
                        </p>
                      ) : (
                        <p className="mt-3 text-sm text-ink-muted">
                          No comment.
                        </p>
                      )}

                      {review.moderationStatus === "hidden" && (
                        <p className="mt-3 text-xs text-ink-muted">
                          This review is hidden from the public and cannot be
                          edited.
                        </p>
                      )}
                      {review.moderationStatus === "rejected" && (
                        <p className="mt-3 text-xs text-ink-muted">
                          This review was rejected and cannot be edited.
                        </p>
                      )}

                      {editable && (
                        <div className="mt-4">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setEditingId(review.id);
                              setNotice("");
                            }}
                          >
                            Edit review
                          </Button>
                        </div>
                      )}
                    </>
                  )}

                  {editing && (
                    <div className="mt-5 border-t border-line pt-5">
                      <ReviewForm
                        idPrefix={String(review.id)}
                        initialRating={review.rating}
                        initialComment={review.comment || ""}
                        submitLabel="Save changes"
                        onSubmit={(values) => handleUpdate(review, values)}
                        onCancel={() => setEditingId("")}
                      />
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

function CustomerReviews() {
  const data = useAsync(loadReviewData);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          My reviews
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Rate completed bookings and edit the reviews you have written.
        </p>
      </div>

      {data.status === "loading" && <Loader label="Loading your reviews..." />}

      {data.status === "error" && (
        <ErrorState
          title="Could not load your reviews"
          message={data.error}
          onRetry={data.reload}
        />
      )}

      {data.status === "ready" && <ReviewsContent initial={data.data} />}
    </div>
  );
}

export default CustomerReviews;