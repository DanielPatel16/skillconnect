import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import ProviderBookingListItem from "../../components/dashboard/ProviderBookingListItem";
import useAsync from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext";
import { getProviderBookings } from "../../services/providerBookingService";
import { getTodayString } from "../../utils/bookingUtils";

// Loading functions live outside the component so they stay the same
// between renders (useAsync needs that).
const fetchPending = () => getProviderBookings({ status: "pending", limit: 5 });
const fetchAccepted = () =>
  getProviderBookings({ status: "accepted", limit: 50 });
const fetchCompleted = () =>
  getProviderBookings({ status: "completed", limit: 1 });
const fetchAll = () => getProviderBookings({ limit: 1 });

function StatCard({ label, state, value }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
        {label}
      </p>

      {state.status === "loading" && (
        <div
          className="mt-3 h-8 w-12 animate-pulse rounded-lg bg-stone-100"
          aria-hidden="true"
        />
      )}

      {state.status === "error" && (
        <button
          type="button"
          onClick={state.reload}
          className="mt-3 text-sm font-medium text-brand-700 hover:underline"
        >
          Retry
        </button>
      )}

      {state.status === "ready" && (
        <p className="mt-2 font-heading text-3xl font-extrabold text-ink">
          {value}
        </p>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <Card>
      <h2 className="font-heading text-lg font-bold text-ink">{title}</h2>
      <div className="mt-4">{children}</div>
    </Card>
  );
}

function ProviderOverview() {
  const { user } = useAuth();

  const pending = useAsync(fetchPending);
  const accepted = useAsync(fetchAccepted);
  const completed = useAsync(fetchCompleted);
  const all = useAsync(fetchAll);

  // Accepted bookings that have not passed yet, soonest first
  const today = getTodayString();
  const upcoming = accepted.data
    ? accepted.data.bookings
        .filter((booking) => booking.date >= today)
        .sort((a, b) =>
          `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`)
        )
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Welcome, {user?.name}
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            Here is a quick look at the requests and bookings for your
            services.
          </p>
        </div>
        <Button to="/provider/bookings" variant="secondary">
          View all bookings
        </Button>
      </div>

      {/* Numbers */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="New requests"
          state={pending}
          value={pending.data ? pending.data.pagination.total : 0}
        />
        <StatCard label="Upcoming" state={accepted} value={upcoming.length} />
        <StatCard
          label="Completed"
          state={completed}
          value={completed.data ? completed.data.pagination.total : 0}
        />
        <StatCard
          label="All requests"
          state={all}
          value={all.data ? all.data.pagination.total : 0}
        />
      </div>

      {/* New requests waiting for an answer */}
      <Section title="New requests">
        {pending.status === "loading" && <Loader label="Loading..." />}
        {pending.status === "error" && (
          <ErrorState
            title="Could not load new requests"
            message={pending.error}
            onRetry={pending.reload}
          />
        )}
        {pending.status === "ready" && pending.data.bookings.length === 0 && (
          <EmptyState
            title="No new requests"
            message="When a customer asks to book one of your services, it will show up here."
          />
        )}
        {pending.status === "ready" && pending.data.bookings.length > 0 && (
          <div className="space-y-3">
            {pending.data.bookings.map((booking) => (
              <ProviderBookingListItem
                key={booking.id}
                booking={booking}
                to={`/provider/bookings/${booking.id}`}
              />
            ))}
          </div>
        )}
      </Section>

      {/* Accepted bookings coming up */}
      <Section title="Upcoming bookings">
        {accepted.status === "loading" && <Loader label="Loading..." />}
        {accepted.status === "error" && (
          <ErrorState
            title="Could not load upcoming bookings"
            message={accepted.error}
            onRetry={accepted.reload}
          />
        )}
        {accepted.status === "ready" && upcoming.length === 0 && (
          <EmptyState
            title="No upcoming bookings"
            message="Accepted bookings with a future date will show here."
          />
        )}
        {accepted.status === "ready" && upcoming.length > 0 && (
          <div className="space-y-3">
            {upcoming.slice(0, 3).map((booking) => (
              <ProviderBookingListItem
                key={booking.id}
                booking={booking}
                to={`/provider/bookings/${booking.id}`}
              />
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

export default ProviderOverview;