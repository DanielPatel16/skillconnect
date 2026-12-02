import { useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import VerificationBadge from "../../components/admin/VerificationBadge";
import useAsync from "../../hooks/useAsync";
import { getAdminVerifications } from "../../services/adminService";
import { formatAdminDate, formatAdminPlace } from "../../utils/adminUtils";

const FILTERS = [
  { value: "pending", label: "Waiting for review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
];
const VALID_STATUSES = FILTERS.map((filter) => filter.value);
const DEFAULT_STATUS = "pending";
const PAGE_SIZE = 10;

// The web address holds the filter and page number (?status=approved&page=2).
// With no status in the address, "Waiting for review" is shown.
function AdminVerifications() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawStatus = searchParams.get("status") || DEFAULT_STATUS;
  const status = VALID_STATUSES.includes(rawStatus) ? rawStatus : DEFAULT_STATUS;
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const fetchList = useCallback(
    () => getAdminVerifications({ status, page, limit: PAGE_SIZE }),
    [status, page]
  );
  const list = useAsync(fetchList);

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
          Provider verification
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Providers who asked to be shown as verified. Open one to approve or
          reject it.
        </p>
      </div>

      {/* Status filter */}
      <div
        role="group"
        aria-label="Filter verifications by status"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {FILTERS.map((filter) => {
          const active = filter.value === status;
          return (
            <button
              key={filter.value}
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

      {list.status === "loading" && <Loader label="Loading verifications..." />}

      {list.status === "error" && (
        <ErrorState
          title="Could not load verifications"
          message={list.error}
          onRetry={list.reload}
        />
      )}

      {list.status === "ready" && list.data.verifications.length === 0 && (
        <EmptyState
          title={
            status === "pending"
              ? "Nothing is waiting for review"
              : `No "${activeLabel}" verifications`
          }
          message={
            status === "pending"
              ? "When a provider submits a verification request, it will show up here."
              : "Try another filter to see the other requests."
          }
        />
      )}

      {list.status === "ready" && list.data.verifications.length > 0 && (
        <>
          <div className="space-y-3">
            {list.data.verifications.map((item) => {
              const name =
                item.submittedDetails?.fullName ||
                item.provider?.user?.name ||
                "Unknown provider";
              const place = formatAdminPlace(item.provider?.location);

              return (
                <Link
                  key={item._id}
                  to={`/admin/verifications/${item._id}`}
                  className="block"
                >
                  <Card hover>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{name}</p>
                        <p className="truncate text-sm text-ink-soft">
                          {place || "Location not set"}
                        </p>
                        <p className="mt-1 text-xs text-ink-muted">
                          Submitted {formatAdminDate(item.updatedAt)}
                        </p>
                      </div>
                      <VerificationBadge status={item.status} />
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>

          {list.data.pagination.totalPages > 1 && (
            <Pagination
              page={list.data.pagination.page}
              totalPages={list.data.pagination.totalPages}
              onChange={changePage}
            />
          )}
        </>
      )}
    </div>
  );
}

export default AdminVerifications;