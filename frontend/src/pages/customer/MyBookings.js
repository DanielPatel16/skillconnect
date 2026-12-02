import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import BookingListItem from "../../components/dashboard/BookingListItem";
import useAsync from "../../hooks/useAsync";
import { getMyBookings } from "../../services/bookingService";

const FILTERS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "completed", label: "Completed" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];
const VALID_STATUSES = FILTERS.map((filter) => filter.value).filter(Boolean);
const PAGE_SIZE = 10;

// The web address holds the filter and page number (?status=pending&page=2),
// so refresh and the browser Back button keep working.
function MyBookings() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawStatus = searchParams.get("status") || "";
  const status = VALID_STATUSES.includes(rawStatus) ? rawStatus : "";
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const fetchBookings = useCallback(
    () => getMyBookings({ status: status || undefined, page, limit: PAGE_SIZE }),
    [status, page]
  );
  const bookings = useAsync(fetchBookings);

  const changeStatus = (value) => {
    setSearchParams(value ? { status: value } : {});
  };

  const changePage = (nextPage) => {
    const params = {};
    if (status) params.status = status;
    if (nextPage > 1) params.page = String(nextPage);
    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const activeLabel = FILTERS.find((filter) => filter.value === status).label;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          My bookings
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Every request you have sent, newest first.
        </p>
      </div>

      {/* Status filter */}
      <div
        role="group"
        aria-label="Filter bookings by status"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {FILTERS.map((filter) => {
          const active = filter.value === status;
          return (
            <button
              key={filter.label}
              type="button"
              onClick={() => changeStatus(filter.value)}
              aria-pressed={active}
              className={[
                "whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200",
                active
                  ? "border-brand-200 bg-brand-50 text-brand-700"
                  : "border-line bg-surface text-ink-soft hover:bg-stone-100",
              ].join(" ")}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {bookings.status === "loading" && <Loader label="Loading bookings..." />}

      {bookings.status === "error" && (
        <ErrorState
          title="Could not load your bookings"
          message={bookings.error}
          onRetry={bookings.reload}
        />
      )}

      {bookings.status === "ready" && bookings.data.bookings.length === 0 && (
        <EmptyState
          title={status ? `No ${activeLabel.toLowerCase()} bookings` : "No bookings yet"}
          message={
            status
              ? "Try another filter to see your other bookings."
              : "When you request a service, it will show up here."
          }
          actionLabel="Browse services"
          actionTo="/services"
        />
      )}

      {bookings.status === "ready" && bookings.data.bookings.length > 0 && (
        <>
          <div className="space-y-3">
            {bookings.data.bookings.map((booking) => (
              <BookingListItem key={booking.id} booking={booking} />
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

export default MyBookings;