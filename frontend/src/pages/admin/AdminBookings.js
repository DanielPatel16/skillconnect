import { useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import FilterPills from "../../components/admin/FilterPills";
import BookingStatusBadge from "../../components/dashboard/BookingStatusBadge";
import useAsync from "../../hooks/useAsync";
import { getAdminBookings } from "../../services/adminService";
import { formatTime } from "../../utils/formatUtils";
import {
  formatAgreedPrice,
  formatBookingDate,
} from "../../utils/bookingUtils";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "completed", label: "Completed" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];
const VALID_STATUSES = FILTERS.map((filter) => filter.value);
const DEFAULT_STATUS = "all";
const PAGE_SIZE = 10;

// The web address holds the filter and page number (?status=accepted&page=2).
function AdminBookings() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawStatus = searchParams.get("status") || DEFAULT_STATUS;
  const status = VALID_STATUSES.includes(rawStatus) ? rawStatus : DEFAULT_STATUS;
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const fetchBookings = useCallback(
    () => getAdminBookings({ status, page, limit: PAGE_SIZE }),
    [status, page]
  );
  const bookings = useAsync(fetchBookings);

  const changeStatus = (value) => {
    setSearchParams(value === DEFAULT_STATUS ? {} : { status: value });
  };

  const changePage = (nextPage) => {
    const params = {};
    if (status !== DEFAULT_STATUS) params.status = status;
    if (nextPage > 1) params.page = String(nextPage);
    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const activeLabel = FILTERS.find((filter) => filter.value === status).label;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Bookings
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Every booking on the platform, newest first. Admins can look but not
          change bookings.
        </p>
      </div>

      <FilterPills
        label="Filter bookings by status"
        options={FILTERS}
        value={status}
        onChange={changeStatus}
      />

      {bookings.status === "loading" && <Loader label="Loading bookings..." />}

      {bookings.status === "error" && (
        <ErrorState
          title="Could not load bookings"
          message={bookings.error}
          onRetry={bookings.reload}
        />
      )}

      {bookings.status === "ready" && bookings.data.bookings.length === 0 && (
        <EmptyState
          title={
            status === "all" ? "No bookings yet" : `No "${activeLabel}" bookings`
          }
          message={
            status === "all"
              ? "Bookings will show up here once customers start requesting them."
              : "Try another filter to see the other bookings."
          }
        />
      )}

      {bookings.status === "ready" && bookings.data.bookings.length > 0 && (
        <>
          <p className="text-sm text-ink-soft">
            {bookings.data.pagination.total}{" "}
            {bookings.data.pagination.total === 1 ? "booking" : "bookings"}
          </p>

          <div className="space-y-3">
            {bookings.data.bookings.map((booking) => (
              <Link
                key={booking.id}
                to={`/admin/bookings/${booking.id}`}
                className="block"
              >
                <Card hover>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">
                        {booking.service?.title || "Service"}
                      </p>
                      <p className="mt-1 truncate text-sm text-ink-soft">
                        {booking.customer?.name || "Unknown customer"} &rarr;{" "}
                        {booking.provider?.name || "Unknown provider"}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {formatBookingDate(booking.date)} &middot;{" "}
                        {formatTime(booking.startTime)} to{" "}
                        {formatTime(booking.endTime)}
                        {formatAgreedPrice(booking.agreedPrice)
                          ? ` · ${formatAgreedPrice(booking.agreedPrice)}`
                          : ""}
                      </p>
                    </div>
                    <BookingStatusBadge status={booking.status} />
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          {bookings.data.pagination.totalPages > 1 && (
            <Pagination
              page={bookings.data.pagination.page}
              totalPages={bookings.data.pagination.totalPages}
              onChange={changePage}
            />
          )}
        </>
      )}
    </div>
  );
}

export default AdminBookings;