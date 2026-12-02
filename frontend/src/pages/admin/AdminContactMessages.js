import { useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import FilterPills from "../../components/admin/FilterPills";
import ContactStatusBadge from "../../components/admin/ContactStatusBadge";
import useAsync from "../../hooks/useAsync";
import { getAdminContactMessages } from "../../services/adminService";
import { formatAdminDate } from "../../utils/adminUtils";

const FILTERS = [
  { value: "new", label: "New" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
  { value: "all", label: "All" },
];
const VALID_STATUSES = FILTERS.map((filter) => filter.value);
const DEFAULT_STATUS = "new";
const PAGE_SIZE = 10;

// The web address holds the filter and page number (?status=resolved&page=2).
// With no status in the address, "New" messages are shown.
function AdminContactMessages() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawStatus = searchParams.get("status") || DEFAULT_STATUS;
  const status = VALID_STATUSES.includes(rawStatus) ? rawStatus : DEFAULT_STATUS;
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const fetchMessages = useCallback(
    () => getAdminContactMessages({ status, page, limit: PAGE_SIZE }),
    [status, page]
  );
  const messages = useAsync(fetchMessages);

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
          Contact messages
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Messages sent from the Contact page. Open one to read it, reply by
          email and track its progress.
        </p>
      </div>

      <FilterPills
        label="Filter messages by status"
        options={FILTERS}
        value={status}
        onChange={changeStatus}
      />

      {messages.status === "loading" && <Loader label="Loading messages..." />}

      {messages.status === "error" && (
        <ErrorState
          title="Could not load messages"
          message={messages.error}
          onRetry={messages.reload}
        />
      )}

      {messages.status === "ready" && messages.data.messages.length === 0 && (
        <EmptyState
          title={
            status === "new"
              ? "No new messages"
              : status === "all"
                ? "No messages yet"
                : `No "${activeLabel}" messages`
          }
          message={
            status === "new" || status === "all"
              ? "Messages from the Contact page will show up here."
              : "Try another filter to see the other messages."
          }
        />
      )}

      {messages.status === "ready" && messages.data.messages.length > 0 && (
        <>
          <div className="space-y-3">
            {messages.data.messages.map((item) => (
              <Link
                key={item.id}
                to={`/admin/messages/${item.id}`}
                className="block"
              >
                <Card hover>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">
                        {item.subject}
                      </p>
                      <p className="mt-1 truncate text-sm text-ink-soft">
                        {item.name} &middot; {item.email}
                      </p>
                      <p className="mt-2 line-clamp-2 break-words text-sm text-ink-soft">
                        {item.message}
                      </p>
                      <p className="mt-2 text-xs text-ink-muted">
                        {formatAdminDate(item.createdAt)}
                      </p>
                    </div>
                    <ContactStatusBadge status={item.status} />
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          {messages.data.pagination.totalPages > 1 && (
            <Pagination
              page={messages.data.pagination.page}
              totalPages={messages.data.pagination.totalPages}
              onChange={changePage}
            />
          )}
        </>
      )}
    </div>
  );
}

export default AdminContactMessages;