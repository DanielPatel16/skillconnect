import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import BookingListItem from "../../components/dashboard/BookingListItem";
import useAsync from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext";
import { getMyBookings } from "../../services/bookingService";
import { getFavorites } from "../../services/favoriteService";
import { getTodayString } from "../../utils/bookingUtils";

// Loading functions live outside the component so they stay the same
// between renders (useAsync needs that).
const fetchLatest = () => getMyBookings({ limit: 5 });
const fetchPending = () => getMyBookings({ status: "pending", limit: 1 });
const fetchAccepted = () => getMyBookings({ status: "accepted", limit: 50 });
const fetchFavorites = () => getFavorites();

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

function CustomerOverview() {
  const { user } = useAuth();

  const latest = useAsync(fetchLatest);
  const pending = useAsync(fetchPending);
  const accepted = useAsync(fetchAccepted);
  const favorites = useAsync(fetchFavorites);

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
            Here is a quick look at your bookings and favorites.
          </p>
        </div>
        <Button to="/services" variant="secondary">
          Browse services
        </Button>
      </div>

      {/* Numbers */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total bookings"
          state={latest}
          value={latest.data ? latest.data.pagination.total : 0}
        />
        <StatCard
          label="Pending"
          state={pending}
          value={pending.data ? pending.data.pagination.total : 0}
        />
        <StatCard label="Upcoming" state={accepted} value={upcoming.length} />
        <StatCard
          label="Favorites"
          state={favorites}
          value={favorites.data ? favorites.data.total : 0}
        />
      </div>

      {/* Upcoming bookings */}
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
            actionLabel="Find a service"
            actionTo="/services"
          />
        )}
        {accepted.status === "ready" && upcoming.length > 0 && (
          <div className="space-y-3">
            {upcoming.slice(0, 3).map((booking) => (
              <BookingListItem key={booking.id} booking={booking} />
            ))}
          </div>
        )}
      </Section>

      {/* Latest bookings */}
      <Section title="Recent bookings">
        {latest.status === "loading" && <Loader label="Loading..." />}
        {latest.status === "error" && (
          <ErrorState
            title="Could not load your bookings"
            message={latest.error}
            onRetry={latest.reload}
          />
        )}
        {latest.status === "ready" && latest.data.bookings.length === 0 && (
          <EmptyState
            title="No bookings yet"
            message="When you request a service, it will show up here."
            actionLabel="Browse services"
            actionTo="/services"
          />
        )}
        {latest.status === "ready" && latest.data.bookings.length > 0 && (
          <div className="space-y-3">
            {latest.data.bookings.map((booking) => (
              <BookingListItem key={booking.id} booking={booking} />
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

export default CustomerOverview;