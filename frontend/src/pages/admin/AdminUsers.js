import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import {
  AccountStatusBadge,
  RoleBadge,
} from "../../components/admin/UserBadges";
import useAsync from "../../hooks/useAsync";
import { getAdminUsers } from "../../services/adminService";
import {
  ACCOUNT_STATUS_LABELS,
  ROLE_LABELS,
  formatAdminDate,
} from "../../utils/adminUtils";

const PAGE_SIZE = 10;
const ROLE_VALUES = Object.keys(ROLE_LABELS);
const STATUS_VALUES = Object.keys(ACCOUNT_STATUS_LABELS);

// The web address holds the search, filters and page number
// (?q=priya&role=provider&page=2), so refresh and Back keep working.
function AdminUsers() {
  const [searchParams, setSearchParams] = useSearchParams();

  const q = (searchParams.get("q") || "").trim().slice(0, 50);
  const rawRole = searchParams.get("role") || "";
  const role = ROLE_VALUES.includes(rawRole) ? rawRole : "";
  const rawStatus = searchParams.get("accountStatus") || "";
  const accountStatus = STATUS_VALUES.includes(rawStatus) ? rawStatus : "";
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  // The text box keeps its own value until "Search" is pressed.
  const [searchText, setSearchText] = useState(q);
  useEffect(() => {
    setSearchText(q);
  }, [q]);

  const fetchUsers = useCallback(
    () =>
      getAdminUsers({
        q: q || undefined,
        role: role || undefined,
        accountStatus: accountStatus || undefined,
        page,
        limit: PAGE_SIZE,
      }),
    [q, role, accountStatus, page]
  );
  const users = useAsync(fetchUsers);

  // Builds the web address from the wanted values (empty values are left out).
  const applyParams = (next) => {
    const params = {};
    if (next.q) params.q = next.q;
    if (next.role) params.role = next.role;
    if (next.accountStatus) params.accountStatus = next.accountStatus;
    if (next.page && next.page > 1) params.page = String(next.page);
    setSearchParams(params);
  };

  const handleSearch = (event) => {
    event.preventDefault();
    applyParams({ q: searchText.trim(), role, accountStatus });
  };

  const handleRoleChange = (event) => {
    applyParams({ q, role: event.target.value, accountStatus });
  };

  const handleStatusChange = (event) => {
    applyParams({ q, role, accountStatus: event.target.value });
  };

  const handleClear = () => {
    setSearchText("");
    setSearchParams({});
  };

  const changePage = (nextPage) => {
    applyParams({ q, role, accountStatus, page: nextPage });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hasFilters = Boolean(q || role || accountStatus);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Users
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Search customers and providers. Open a person to suspend or
          reactivate their account.
        </p>
      </div>

      <Card>
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
            <Input
              label="Search"
              name="q"
              type="search"
              placeholder="Name or email"
              maxLength={50}
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
            <Input
              label="Role"
              name="role"
              as="select"
              value={role}
              onChange={handleRoleChange}
            >
              <option value="">All roles</option>
              {ROLE_VALUES.map((value) => (
                <option key={value} value={value}>
                  {ROLE_LABELS[value]}
                </option>
              ))}
            </Input>
            <Input
              label="Account status"
              name="accountStatus"
              as="select"
              value={accountStatus}
              onChange={handleStatusChange}
            >
              <option value="">All statuses</option>
              {STATUS_VALUES.map((value) => (
                <option key={value} value={value}>
                  {ACCOUNT_STATUS_LABELS[value]}
                </option>
              ))}
            </Input>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="submit">Search</Button>
            {hasFilters && (
              <Button type="button" variant="ghost" onClick={handleClear}>
                Clear filters
              </Button>
            )}
          </div>
        </form>
      </Card>

      {users.status === "loading" && <Loader label="Loading users..." />}

      {users.status === "error" && (
        <ErrorState
          title="Could not load users"
          message={users.error}
          onRetry={users.reload}
        />
      )}

      {users.status === "ready" && users.data.users.length === 0 && (
        <EmptyState
          title={hasFilters ? "No users match these filters" : "No users yet"}
          message={
            hasFilters
              ? "Try a different search or clear the filters."
              : "Registered people will show up here."
          }
        />
      )}

      {users.status === "ready" && users.data.users.length > 0 && (
        <>
          <p className="text-sm text-ink-soft">
            {users.data.pagination.total}{" "}
            {users.data.pagination.total === 1 ? "user" : "users"} found
          </p>

          <div className="space-y-3">
            {users.data.users.map((person) => (
              <Link
                key={person.id}
                to={`/admin/users/${person.id}`}
                className="block"
              >
                <Card hover>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">
                        {person.name}
                      </p>
                      <p className="truncate text-sm text-ink-soft">
                        {person.email}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        Joined {formatAdminDate(person.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <RoleBadge role={person.role} />
                      <AccountStatusBadge status={person.accountStatus} />
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          {users.data.pagination.totalPages > 1 && (
            <Pagination
              page={users.data.pagination.page}
              totalPages={users.data.pagination.totalPages}
              onChange={changePage}
            />
          )}
        </>
      )}
    </div>
  );
}

export default AdminUsers;