import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import useAsync from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext";
import { getAdminAnalytics } from "../../services/adminService";

// Only the booking statuses the site really uses.
const BOOKING_ROWS = [
  { key: "pending", label: "Pending" },
  { key: "accepted", label: "Accepted" },
  { key: "completed", label: "Completed" },
  { key: "rejected", label: "Rejected" },
  { key: "cancelled", label: "Cancelled" },
];

const ROLE_ROWS = [
  { key: "customer", label: "Customers" },
  { key: "provider", label: "Providers" },
  { key: "admin", label: "Admins" },
];

const ACCOUNT_ROWS = [
  { key: "active", label: "Active" },
  { key: "suspended", label: "Suspended" },
  { key: "deactivated", label: "Deactivated" },
];

// One number with a label. Used in every card grid.
function StatCard({ label, value, note }) {
  return (
    <Card>
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-2 font-heading text-3xl font-extrabold tracking-tight text-ink">
        {value}
      </p>
      {note ? <p className="mt-1 text-xs text-ink-muted">{note}</p> : null}
    </Card>
  );
}

// A list of counts with thin bars (no chart library needed).
function BreakdownCard({ title, rows, counts }) {
  const total = rows.reduce((sum, row) => sum + (counts?.[row.key] || 0), 0);

  return (
    <Card>
      <h3 className="font-heading text-base font-bold text-ink">{title}</h3>
      <ul className="mt-4 space-y-3">
        {rows.map((row) => {
          const value = counts?.[row.key] || 0;
          const percent = total > 0 ? Math.round((value / total) * 100) : 0;

          return (
            <li key={row.key}>
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-soft">{row.label}</span>
                <span className="font-medium text-ink">{value}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-brand-500"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function AdminOverview() {
  const { user } = useAuth();
  const { status, data, error, reload } = useAsync(getAdminAnalytics);

  return (
    <div>
      <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
        Admin overview
      </h1>
      <p className="mt-1 text-sm text-ink-soft">
        Welcome, {user?.name}. Here is how the platform looks right now.
      </p>

      {status === "loading" ? (
        <div className="mt-8">
          <Loader label="Loading overview" />
        </div>
      ) : null}

      {status === "error" ? (
        <div className="mt-8">
          <ErrorState
            title="Could not load the overview"
            message={error}
            onRetry={reload}
          />
        </div>
      ) : null}

      {status === "ready" && data ? (
        <>
          <h2 className="mt-8 font-heading text-lg font-bold text-ink">
            Needs your attention
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Verifications waiting"
              value={data.providers.byVerificationStatus.pending}
            />
            <StatCard
              label="Reports to review"
              value={
                data.reports.byStatus.pending +
                data.reports.byStatus.under_review
              }
              note={`${data.reports.byStatus.pending} new, ${data.reports.byStatus.under_review} under review`}
            />
            <StatCard
              label="New contact messages"
              value={data.contactMessages.byStatus.new}
            />
            <StatCard
              label="Suspended accounts"
              value={data.users.byAccountStatus.suspended}
            />
          </div>

          <h2 className="mt-8 font-heading text-lg font-bold text-ink">
            Platform
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total users" value={data.users.total} />
            <StatCard
              label="Providers"
              value={data.providers.total}
              note={`${data.providers.byVerificationStatus.verified} verified`}
            />
            <StatCard
              label="Services"
              value={data.services.total}
              note={`${data.services.active} active`}
            />
            <StatCard
              label="Bookings"
              value={data.bookings.total}
              note={`${data.bookings.createdLast30Days} in the last 30 days`}
            />
            <StatCard
              label="Reviews"
              value={data.reviews.total}
              note={`${data.reviews.byModerationStatus.hidden} hidden, ${data.reviews.byModerationStatus.rejected} rejected`}
            />
            <StatCard
              label="Average rating"
              value={
                data.reviews.averageApprovedRating > 0
                  ? data.reviews.averageApprovedRating.toFixed(1)
                  : "-"
              }
              note="Approved reviews only"
            />
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <BreakdownCard
              title="Users by role"
              rows={ROLE_ROWS}
              counts={data.users.byRole}
            />
            <BreakdownCard
              title="Accounts by status"
              rows={ACCOUNT_ROWS}
              counts={data.users.byAccountStatus}
            />
            <BreakdownCard
              title="Bookings by status"
              rows={BOOKING_ROWS}
              counts={data.bookings.byStatus}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}

export default AdminOverview;