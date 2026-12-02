import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import BookingStatusBadge from "../../components/dashboard/BookingStatusBadge";
import useAsync from "../../hooks/useAsync";
import { getAdminBookingById } from "../../services/adminService";
import { formatAdminDate, formatAdminDateTime } from "../../utils/adminUtils";
import { formatTime } from "../../utils/formatUtils";
import {
  formatAgreedPrice,
  formatBookingDate,
} from "../../utils/bookingUtils";

const PAYMENT_METHOD_LABELS = {
  not_decided: "Not decided",
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank transfer",
  other: "Other",
};

const PAYMENT_STATUS_LABELS = {
  not_recorded: "Not recorded",
  pending: "Pending",
  paid: "Paid",
  disputed: "Disputed",
};

function InfoRow({ label, children }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <dt className="shrink-0 text-sm text-ink-soft">{label}</dt>
      <dd className="break-words text-sm font-medium text-ink sm:text-right">
        {children || "-"}
      </dd>
    </div>
  );
}

function AdminBookingDetails() {
  const { id } = useParams();

  const fetchBooking = useCallback(() => getAdminBookingById(id), [id]);
  const detail = useAsync(fetchBooking);

  const booking = detail.data;
  const location = booking?.location || {};
  const payment = booking?.payment || {};
  const cancellation = booking?.cancellation || {};

  const addressLine = [
    location.address,
    location.city,
    location.state,
    location.postalCode,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/bookings"
          className="text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          &larr; Back to bookings
        </Link>
      </div>

      {detail.status === "loading" && <Loader label="Loading booking..." />}

      {detail.status === "error" && (
        <ErrorState
          title="Could not load this booking"
          message={detail.error}
          onRetry={detail.reload}
        />
      )}

      {detail.status === "ready" && booking && (
        <>
          <div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {booking.service?.title || "Booking"}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <BookingStatusBadge status={booking.status} />
              <span className="text-sm text-ink-muted">
                Requested {formatAdminDate(booking.createdAt)}
              </span>
            </div>
            <p className="mt-3 text-sm text-ink-soft">
              Admins can look at bookings but cannot change them.
            </p>
          </div>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Booking
            </h2>
            <dl className="mt-2 divide-y divide-line">
              <InfoRow label="Date">{formatBookingDate(booking.date)}</InfoRow>
              <InfoRow label="Time">
                {formatTime(booking.startTime)} to {formatTime(booking.endTime)}
              </InfoRow>
              <InfoRow label="Price">
                {formatAgreedPrice(booking.agreedPrice)}
              </InfoRow>
              <InfoRow label="Address">{addressLine}</InfoRow>
            </dl>
          </Card>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              People
            </h2>
            <dl className="mt-2 divide-y divide-line">
              <InfoRow label="Customer">{booking.customer?.name}</InfoRow>
              <InfoRow label="Provider">
                {booking.provider?.name
                  ? `${booking.provider.name}${
                      booking.provider.city ? `, ${booking.provider.city}` : ""
                    }`
                  : ""}
              </InfoRow>
            </dl>
            {booking.customer?.id ? (
              <div className="mt-4">
                <Link
                  to={`/admin/users/${booking.customer.id}`}
                  className="text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  View the customer&apos;s account &rarr;
                </Link>
              </div>
            ) : null}
          </Card>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Message from the customer
            </h2>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-soft">
              {booking.details || "The customer did not write a message."}
            </p>
          </Card>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Payment note
            </h2>
            <p className="mt-2 text-sm text-ink-soft">
              Payment is arranged directly between the two people. SkillConnect
              does not handle money.
            </p>
            <dl className="mt-2 divide-y divide-line">
              <InfoRow label="Method">
                {PAYMENT_METHOD_LABELS[payment.method] || payment.method}
              </InfoRow>
              <InfoRow label="Status">
                {PAYMENT_STATUS_LABELS[payment.status] || payment.status}
              </InfoRow>
              <InfoRow label="Note">{payment.note}</InfoRow>
            </dl>
          </Card>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Progress
            </h2>
            <dl className="mt-2 divide-y divide-line">
              <InfoRow label="Requested">
                {formatAdminDateTime(booking.createdAt)}
              </InfoRow>
              <InfoRow label="Provider answered">
                {booking.respondedAt
                  ? formatAdminDateTime(booking.respondedAt)
                  : ""}
              </InfoRow>
              <InfoRow label="Completed">
                {booking.completedAt
                  ? formatAdminDateTime(booking.completedAt)
                  : ""}
              </InfoRow>
              {booking.status === "rejected" && (
                <InfoRow label="Reason for rejecting">
                  {booking.rejectionReason}
                </InfoRow>
              )}
              {booking.status === "cancelled" && (
                <>
                  <InfoRow label="Cancelled by">
                    {cancellation.cancelledByRole === "customer"
                      ? "The customer"
                      : cancellation.cancelledByRole === "provider"
                        ? "The provider"
                        : ""}
                  </InfoRow>
                  <InfoRow label="Cancelled on">
                    {cancellation.cancelledAt
                      ? formatAdminDateTime(cancellation.cancelledAt)
                      : ""}
                  </InfoRow>
                  <InfoRow label="Reason">{cancellation.reason}</InfoRow>
                </>
              )}
            </dl>
          </Card>
        </>
      )}
    </div>
  );
}

export default AdminBookingDetails;