import { useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import FilterPills from "../../components/admin/FilterPills";
import { ReportStatusBadge } from "../../components/admin/ModerationBadges";
import useAsync from "../../hooks/useAsync";
import { getAdminReports } from "../../services/adminService";
import {
  REPORT_REASON_LABELS,
  REPORT_TYPE_LABELS,
  formatAdminDate,
} from "../../utils/adminUtils";

const FILTERS = [
  { value: "pending", label: "New" },
  { value: "under_review", label: "Under review" },
  { value: "resolved", label: "Resolved" },
  { value: "dismissed", label: "Dismissed" },
  { value: "all", label: "All" },
];
const VALID_STATUSES = FILTERS.map((filter) => filter.value);
const DEFAULT_STATUS = "pending";
const PAGE_SIZE = 10;

// The web address holds the filter and page number (?status=resolved&page=2).
// With no status in the address, "New" reports are shown.
function AdminReports() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawStatus = searchParams.get("status") || DEFAULT_STATUS;
  const status = VALID_STATUSES.includes(rawStatus) ? rawStatus : DEFAULT_STATUS;
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const fetchReports = useCallback(
    () => getAdminReports({ status, page, limit: PAGE_SIZE }),
    [status, page]
  );
  const reports = useAsync(fetchReports);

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
          Reports
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Problems that customers and providers reported. Open one to record a
          decision.
        </p>
      </div>

      <FilterPills
        label="Filter reports by status"
        options={FILTERS}
        value={status}
        onChange={changeStatus}
      />

      {reports.status === "loading" && <Loader label="Loading reports..." />}

      {reports.status === "error" && (
        <ErrorState
          title="Could not load reports"
          message={reports.error}
          onRetry={reports.reload}
        />
      )}

      {reports.status === "ready" && reports.data.reports.length === 0 && (
        <EmptyState
          title={
            status === "pending"
              ? "No new reports"
              : status === "all"
                ? "No reports yet"
                : `No "${activeLabel}" reports`
          }
          message={
            status === "all" || status === "pending"
              ? "When someone reports a profile, service, review or portfolio item, it will show up here."
              : "Try another filter to see the other reports."
          }
        />
      )}

      {reports.status === "ready" && reports.data.reports.length > 0 && (
        <>
          <div className="space-y-3">
            {reports.data.reports.map((report) => (
              <Link
                key={report.id}
                to={`/admin/reports/${report.id}`}
                className="block"
              >
                <Card hover>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">
                        {REPORT_REASON_LABELS[report.reason] || report.reason}
                        <span className="font-normal text-ink-soft">
                          {" "}
                          &middot;{" "}
                          {REPORT_TYPE_LABELS[report.contentType] ||
                            report.contentType}
                        </span>
                      </p>
                      <p className="mt-1 truncate text-sm text-ink-soft">
                        Reported by {report.reporter?.name || "someone"}
                        {report.reportedUser
                          ? ` · About ${report.reportedUser.name}`
                          : ""}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {formatAdminDate(report.createdAt)}
                      </p>
                    </div>
                    <ReportStatusBadge status={report.status} />
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          {reports.data.pagination.totalPages > 1 && (
            <Pagination
              page={reports.data.pagination.page}
              totalPages={reports.data.pagination.totalPages}
              onChange={changePage}
            />
          )}
        </>
      )}
    </div>
  );
}

export default AdminReports;