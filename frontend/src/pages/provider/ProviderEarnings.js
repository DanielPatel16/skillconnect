import { Link } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import useAsync from "../../hooks/useAsync";
import { getProviderBookings } from "../../services/providerBookingService";
import { formatBookingDate, formatAgreedPrice } from "../../utils/bookingUtils";

const PAGE_SIZE = 50;
const MAX_PAGES = 20; // up to 1000 completed bookings
const RECENT_COUNT = 10;

const PAYMENT_STATUS_LABELS = {
  not_recorded: "Not recorded",
  pending: "Payment pending",
  paid: "Paid",
  disputed: "Disputed",
};

const PAYMENT_STATUS_CLASSES = {
  not_recorded: "bg-stone-100 text-ink-soft",
  pending: "bg-amber-50 text-amber-700",
  paid: "bg-success-50 text-success-600",
  disputed: "bg-danger-50 text-danger-600",
};

// Reads every page of completed bookings. Loading function lives outside the
// component so it stays the same between renders (useAsync needs that).
async function fetchCompletedBookings() {
  const bookings = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && page <= MAX_PAGES) {
    const data = await getProviderBookings({
      status: "completed",
      page,
      limit: PAGE_SIZE,
    });
    bookings.push(...data.bookings);
    totalPages = data.pagination.totalPages;
    page += 1;
  }

  return { bookings, truncated: totalPages > MAX_PAGES };
}

function formatMoney(amount) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch (error) {
    return `INR ${amount}`;
  }
}

// Only fixed-price bookings have a known total. For hourly, "starting from"
// and quote bookings the saved price is a rate or a minimum, so they are
// counted separately and never added up.
function summarize(bookings) {
  const result = {
    paidTotal: 0,
    paidCount: 0,
    unpaidTotal: 0,
    unpaidCount: 0,
    noFixedCount: 0,
  };

  bookings.forEach((booking) => {
    if (booking.agreedPrice.pricingType !== "fixed") {
      result.noFixedCount += 1;
      return;
    }

    if (booking.payment.status === "paid") {
      result.paidTotal += booking.agreedPrice.amount;
      result.paidCount += 1;
    } else {
      result.unpaidTotal += booking.agreedPrice.amount;
      result.unpaidCount += 1;
    }
  });

  return result;
}

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
        {label}
      </p>
      <p className="mt-2 font-heading text-2xl font-extrabold text-ink sm:text-3xl">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function EarningsView({ data }) {
  const { bookings, truncated } = data;

  if (bookings.length === 0) {
    return (
      <EmptyState
        title="No completed bookings yet"
        message="When you mark a booking as completed, it will be counted here."
        actionLabel="View bookings"
        actionTo="/provider/bookings"
      />
    );
  }

  const summary = summarize(bookings);
  const recent = bookings.slice(0, RECENT_COUNT);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Completed bookings"
          value={bookings.length}
          hint={truncated ? "Latest 1000 only" : undefined}
        />
        <StatCard
          label="Marked as paid"
          value={formatMoney(summary.paidTotal)}
          hint={`${plural(summary.paidCount, "fixed-price booking")}`}
        />
        <StatCard
          label="Not paid yet"
          value={formatMoney(summary.unpaidTotal)}
          hint={`${plural(summary.unpaidCount, "fixed-price booking")}`}
        />
        <StatCard
          label="No fixed total"
          value={summary.noFixedCount}
          hint="Hourly, starting-from or quote"
        />
      </div>

      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">
          How to read these numbers
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink-soft">
          <li>
            Payments happen directly between you and the customer. SkillConnect
            does not process or guarantee any payment.
          </li>
          <li>
            "Marked as paid" counts bookings where you set the payment status
            to Paid in the booking's payment note.
          </li>
          <li>
            Only fixed-price bookings are added up. For hourly, starting-from
            and quote bookings the final amount is not known to the site.
          </li>
        </ul>
      </Card>

      <Card>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-heading text-lg font-bold text-ink">
            Recent completed bookings
          </h2>
          <Link
            to="/provider/bookings?status=completed"
            className="text-sm font-medium text-brand-700 hover:underline"
          >
            See all completed
          </Link>
        </div>

        <div className="mt-4 space-y-3">
          {recent.map((booking) => (
            <Link
              key={booking.id}
              to={`/provider/bookings/${booking.id}`}
              className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 transition-colors duration-200 hover:bg-stone-50 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {booking.service.title}
                </p>
                <p className="mt-0.5 truncate text-xs text-ink-muted">
                  {booking.customer ? booking.customer.name : "Customer"} ·{" "}
                  {formatBookingDate(booking.date)}
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:justify-center sm:gap-1.5">
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                    PAYMENT_STATUS_CLASSES[booking.payment.status] ||
                    "bg-stone-100 text-ink-soft"
                  }`}
                >
                  {PAYMENT_STATUS_LABELS[booking.payment.status] ||
                    booking.payment.status}
                </span>
                <span className="text-xs text-ink-muted">
                  {formatAgreedPrice(booking.agreedPrice)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </Card>

      <div>
        <Button to="/provider/bookings" variant="secondary">
          Go to bookings
        </Button>
      </div>
    </div>
  );
}

function ProviderEarnings() {
  const result = useAsync(fetchCompletedBookings);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Earnings summary
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          A simple overview of your completed work. This is for your own
          records only.
        </p>
      </div>

      {result.status === "loading" && <Loader label="Adding things up..." />}

      {result.status === "error" && (
        <ErrorState
          title="Could not load your earnings summary"
          message={result.error}
          onRetry={result.reload}
        />
      )}

      {result.status === "ready" && <EarningsView data={result.data} />}
    </div>
  );
}

export default ProviderEarnings;