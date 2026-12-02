import { Link } from "react-router-dom";
import BookingStatusBadge from "./BookingStatusBadge";
import { formatTime } from "../../utils/formatUtils";
import { formatBookingDate, formatAgreedPrice } from "../../utils/bookingUtils";

// One booking as a row for the provider.
// If "to" is given the row is a link, otherwise it is a plain box.
function ProviderBookingListItem({ booking, to }) {
  const customerName = booking.customer && booking.customer.name;

  const classes =
    "flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between" +
    (to ? " transition-colors duration-200 hover:bg-stone-50" : "");

  const content = (
    <>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink">
          {booking.service.title}
        </p>
        {customerName && (
          <p className="mt-0.5 truncate text-xs text-ink-muted">
            Customer: {customerName}
          </p>
        )}
        <p className="mt-1.5 text-sm text-ink-soft">
          {formatBookingDate(booking.date)} · {formatTime(booking.startTime)} –{" "}
          {formatTime(booking.endTime)}
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:justify-center sm:gap-1.5">
        <BookingStatusBadge status={booking.status} />
        <span className="text-xs text-ink-muted">
          {formatAgreedPrice(booking.agreedPrice)}
        </span>
      </div>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes}>
        {content}
      </Link>
    );
  }

  return <div className={classes}>{content}</div>;
}

export default ProviderBookingListItem;