import { Link } from "react-router-dom";
import BookingStatusBadge from "./BookingStatusBadge";
import { formatTime } from "../../utils/formatUtils";
import { formatBookingDate, formatAgreedPrice } from "../../utils/bookingUtils";

// One booking as a row. Used on the overview and the My Bookings page.
function BookingListItem({ booking }) {
  const providerLine = [booking.provider.name, booking.provider.city]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      to={`/customer/bookings/${booking.id}`}
      className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 transition-colors duration-200 hover:bg-stone-50 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink">
          {booking.service.title}
        </p>
        {providerLine && (
          <p className="mt-0.5 truncate text-xs text-ink-muted">
            {providerLine}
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
    </Link>
  );
}

export default BookingListItem;