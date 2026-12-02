import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import BookingStatusBadge from "../../components/dashboard/BookingStatusBadge";
import { getBookingById, cancelBooking } from "../../services/bookingService";
import { getErrorMessage } from "../../services/api";
import { formatTime } from "../../utils/formatUtils";
import { formatBookingDate, formatAgreedPrice } from "../../utils/bookingUtils";

const PAYMENT_METHOD_LABELS = {
  not_decided: "Not decided yet",
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank transfer",
  other: "Other",
};

// Only shown once the provider has recorded something
const PAYMENT_STATUS_LABELS = {
  pending: "Payment pending",
  paid: "Marked as paid by the provider",
  disputed: "Payment disputed",
};

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Row({ label, children }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-ink">{children}</dd>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <Card>
      <h2 className="font-heading text-lg font-bold text-ink">{title}</h2>
      <dl className="mt-2 divide-y divide-line">{children}</dl>
    </Card>
  );
}

function BookingDetails() {
  const { id } = useParams();

  const [booking, setBooking] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | notfound | error
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Cancel panel
  const [showCancel, setShowCancel] = useState(false);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    getBookingById(id)
      .then((data) => {
        if (cancelled) return;
        setBooking(data);
        setStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.response && error.response.status === 404) {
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

  const handleCancel = async () => {
    setCancelError("");
    setCancelling(true);
    try {
      const updated = await cancelBooking(id, reason.trim());
      setBooking(updated);
      setShowCancel(false);
      setReason("");
      setNotice("Your booking has been cancelled.");
    } catch (error) {
      // For example: accepted bookings need at least 24 hours notice
      setCancelError(getErrorMessage(error));
    } finally {
      setCancelling(false);
    }
  };

  if (status === "loading") {
    return <Loader label="Loading booking..." />;
  }

  if (status === "notfound") {
    return (
      <EmptyState
        title="Booking not found"
        message="This booking does not exist or is not yours."
        actionLabel="Back to my bookings"
        actionTo="/customer/bookings"
      />
    );
  }

  if (status === "error") {
    return (
      <ErrorState
        title="Could not load this booking"
        message={errorMessage}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  }

  const location = booking.location;
  const place = [location.city, location.state, location.postalCode]
    .filter(Boolean)
    .join(", ");
  const canCancel = booking.status === "pending" || booking.status === "accepted";
  const paymentStatusText = PAYMENT_STATUS_LABELS[booking.payment.status];

  return (
    <div className="space-y-6">
      <Link
        to="/customer/bookings"
        className="inline-block text-sm text-ink-muted hover:text-brand-700"
      >
        ← Back to my bookings
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {booking.service.title}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            with {booking.provider.name}
          </p>
        </div>
        <div className="flex-none">
          <BookingStatusBadge status={booking.status} />
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl bg-success-50 p-3 text-sm text-success-600"
        >
          {notice}
        </div>
      )}

      {booking.status === "pending" && (
        <p className="rounded-xl bg-canvas p-3 text-sm text-ink-soft">
          Waiting for the provider to accept or reject your request.
        </p>
      )}

      {booking.status === "rejected" && (
        <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600">
          <p className="font-medium">The provider rejected this request.</p>
          {booking.rejectionReason && (
            <p className="mt-1">Reason: {booking.rejectionReason}</p>
          )}
        </div>
      )}

      <Section title="When and where">
        <Row label="Date">{formatBookingDate(booking.date)}</Row>
        <Row label="Time">
          {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
        </Row>
        <Row label="Address">
          {location.address}
          {place && <span className="block text-ink-soft">{place}</span>}
        </Row>
      </Section>

      <Section title="Provider and price">
        <Row label="Provider">
          {booking.provider.name}
          {booking.provider.city && (
            <span className="block text-ink-soft">{booking.provider.city}</span>
          )}
        </Row>
        <Row label="Price">{formatAgreedPrice(booking.agreedPrice)}</Row>
        <Row label="How you plan to pay">
          {PAYMENT_METHOD_LABELS[booking.payment.method] || booking.payment.method}
          {booking.payment.note && (
            <span className="block text-ink-soft">{booking.payment.note}</span>
          )}
        </Row>
        {paymentStatusText && <Row label="Payment status">{paymentStatusText}</Row>}
        <Row label="Note">
          <span className="text-ink-muted">
            Payment is arranged directly with the provider. SkillConnect does
            not process payments.
          </span>
        </Row>
      </Section>

      {booking.details && (
        <Section title="Your message to the provider">
          <Row label="Details">
            <span className="whitespace-pre-line">{booking.details}</span>
          </Row>
        </Section>
      )}

      <Section title="Progress">
        <Row label="Requested on">{formatDate(booking.createdAt)}</Row>
        {booking.respondedAt && (
          <Row label="Provider replied">{formatDate(booking.respondedAt)}</Row>
        )}
        {booking.completedAt && (
          <Row label="Completed on">{formatDate(booking.completedAt)}</Row>
        )}
        {booking.status === "cancelled" && (
          <>
            <Row label="Cancelled on">
              {formatDate(booking.cancellation.cancelledAt)}
            </Row>
            <Row label="Cancelled by">
              {booking.cancellation.cancelledByRole === "customer"
                ? "You"
                : "The provider"}
            </Row>
            {booking.cancellation.reason && (
              <Row label="Reason">{booking.cancellation.reason}</Row>
            )}
          </>
        )}
      </Section>

      {booking.status === "completed" && (
        <Card>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-soft">
              How was the service? Your rating helps other customers.
            </p>
            <Button
              to={`/customer/reviews?booking=${booking.id}`}
              variant="secondary"
            >
              Rate this service
            </Button>
          </div>
        </Card>
      )}

      {canCancel && (
        <Card>
          {!showCancel ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-ink-soft">
                {booking.status === "accepted"
                  ? "Accepted bookings can be cancelled at least 24 hours before they start."
                  : "You can cancel a pending request at any time."}
              </p>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowCancel(true);
                  setNotice("");
                }}
              >
                Cancel booking
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <h2 className="font-heading text-lg font-bold text-ink">
                Cancel this booking?
              </h2>

              {cancelError && (
                <div
                  role="alert"
                  className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600"
                >
                  {cancelError}
                </div>
              )}

              <Input
                label="Reason (optional)"
                name="cancelReason"
                as="textarea"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
              />

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  variant="danger"
                  loading={cancelling}
                  onClick={handleCancel}
                >
                  Yes, cancel booking
                </Button>
                <Button
                  variant="secondary"
                  disabled={cancelling}
                  onClick={() => {
                    setShowCancel(false);
                    setCancelError("");
                  }}
                >
                  Keep booking
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export default BookingDetails;