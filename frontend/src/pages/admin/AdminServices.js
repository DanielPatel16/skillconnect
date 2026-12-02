import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import ActiveBadge from "../../components/admin/ActiveBadge";
import FilterPills from "../../components/admin/FilterPills";
import useAsync from "../../hooks/useAsync";
import { getErrorMessage } from "../../services/api";
import {
  getAdminServices,
  setAdminServiceStatus,
} from "../../services/adminService";
import { formatAdminDate } from "../../utils/adminUtils";
import { formatAgreedPrice } from "../../utils/bookingUtils";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];
const VALID_STATUSES = FILTERS.map((filter) => filter.value);
const DEFAULT_STATUS = "all";
const PAGE_SIZE = 10;

// "Starting from" prices get a prefix, the rest use the shared price text.
function priceText(service) {
  const text = formatAgreedPrice({
    amount: service.price,
    currency: service.currency,
    pricingType: service.pricingType,
  });
  return service.pricingType === "starting_from" ? `From ${text}` : text;
}

// Why a service is not shown on the public site (empty when it is shown).
function hiddenReasons(service) {
  const reasons = [];
  if (!service.isActive) reasons.push("the service is inactive");
  if (service.category && !service.category.isActive) {
    reasons.push("its category is inactive");
  }
  if (service.provider && service.provider.accountStatus !== "active") {
    reasons.push("the provider's account is not active");
  }
  return reasons;
}

// The web address holds the search, filter and page number
// (?q=clean&status=active&page=2), so refresh and Back keep working.
function AdminServices() {
  const [searchParams, setSearchParams] = useSearchParams();

  const q = (searchParams.get("q") || "").trim().slice(0, 50);
  const rawStatus = searchParams.get("status") || DEFAULT_STATUS;
  const status = VALID_STATUSES.includes(rawStatus) ? rawStatus : DEFAULT_STATUS;
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  // The text box keeps its own value until "Search" is pressed.
  const [searchText, setSearchText] = useState(q);
  useEffect(() => {
    setSearchText(q);
  }, [q]);

  const fetchServices = useCallback(
    () =>
      getAdminServices({
        q: q || undefined,
        status,
        page,
        limit: PAGE_SIZE,
      }),
    [q, status, page]
  );
  const services = useAsync(fetchServices);

  // Rows changed on this page, by service id. The list is not reloaded, so a
  // row keeps its place and only its badge and button change.
  const [overrides, setOverrides] = useState({});
  const [confirmId, setConfirmId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    setOverrides({});
    setConfirmId(null);
  }, [services.data]);

  const applyParams = (next) => {
    setNotice("");
    setActionError("");
    const params = {};
    if (next.q) params.q = next.q;
    if (next.status && next.status !== DEFAULT_STATUS) {
      params.status = next.status;
    }
    if (next.page && next.page > 1) params.page = String(next.page);
    setSearchParams(params);
  };

  const handleSearch = (event) => {
    event.preventDefault();
    applyParams({ q: searchText.trim(), status });
  };

  const handleClear = () => {
    setSearchText("");
    applyParams({});
  };

  const changePage = (nextPage) => {
    applyParams({ q, status, page: nextPage });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const changeStatus = async (service, isActive) => {
    setBusyId(service.id);
    setNotice("");
    setActionError("");

    try {
      const saved = await setAdminServiceStatus(service.id, isActive);
      setOverrides((previous) => ({ ...previous, [service.id]: saved }));
      setNotice(
        isActive
          ? `"${saved.title}" is active again.`
          : `"${saved.title}" was deactivated.`
      );
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setConfirmId(null);
      setBusyId(null);
    }
  };

  const hasFilters = Boolean(q || status !== DEFAULT_STATUS);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Services
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Every service on the platform. Services are never deleted, only
          deactivated. A provider can switch their own service back on, so for
          serious cases suspend the provider on the Users page.
        </p>
      </div>

      <Card>
        <form onSubmit={handleSearch} className="space-y-4">
          <Input
            label="Search by title"
            name="q"
            type="search"
            placeholder="For example: plumbing"
            maxLength={50}
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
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

      <FilterPills
        label="Filter services by status"
        options={FILTERS}
        value={status}
        onChange={(value) => applyParams({ q, status: value })}
      />

      {notice && (
        <p
          role="status"
          className="rounded-xl border border-success-600/20 bg-success-50 p-3 text-sm text-success-600"
        >
          {notice}
        </p>
      )}

      {actionError && (
        <p
          role="alert"
          className="rounded-xl border border-danger-600/20 bg-danger-50 p-3 text-sm text-danger-600"
        >
          {actionError}
        </p>
      )}

      {services.status === "loading" && <Loader label="Loading services..." />}

      {services.status === "error" && (
        <ErrorState
          title="Could not load services"
          message={services.error}
          onRetry={services.reload}
        />
      )}

      {services.status === "ready" && services.data.services.length === 0 && (
        <EmptyState
          title={hasFilters ? "No services match" : "No services yet"}
          message={
            hasFilters
              ? "Try a different search or clear the filters."
              : "Services created by providers will show up here."
          }
        />
      )}

      {services.status === "ready" && services.data.services.length > 0 && (
        <>
          <p className="text-sm text-ink-soft">
            {services.data.pagination.total}{" "}
            {services.data.pagination.total === 1 ? "service" : "services"}{" "}
            found
          </p>

          <div className="space-y-3">
            {services.data.services.map((original) => {
              const service = overrides[original.id] || original;
              const busy = busyId === service.id;
              const confirming = confirmId === service.id;
              const reasons = hiddenReasons(service);

              return (
                <Card key={service.id}>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words font-medium text-ink">
                          {service.title}
                        </p>
                        <ActiveBadge active={service.isActive} />
                      </div>

                      <p className="mt-1 text-sm text-ink-soft">
                        {priceText(service)}
                        {service.category ? ` · ${service.category.name}` : ""}
                      </p>

                      <p className="mt-1 text-sm text-ink-soft">
                        By{" "}
                        {service.provider?.userId ? (
                          <Link
                            to={`/admin/users/${service.provider.userId}`}
                            className="font-medium text-brand-600 hover:text-brand-700"
                          >
                            {service.provider.name}
                          </Link>
                        ) : (
                          "an unknown provider"
                        )}
                        <span className="text-ink-muted">
                          {" "}
                          &middot; added {formatAdminDate(service.createdAt)}
                        </span>
                      </p>

                      {service.description ? (
                        <p className="mt-2 line-clamp-2 break-words text-sm text-ink-soft">
                          {service.description}
                        </p>
                      ) : null}

                      <p className="mt-2 text-xs text-ink-muted">
                        {reasons.length === 0
                          ? "Shown on the public site."
                          : `Not shown on the public site because ${reasons.join(
                              " and "
                            )}.`}
                      </p>
                    </div>

                    {!confirming && (
                      <div className="shrink-0">
                        {service.isActive ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() => setConfirmId(service.id)}
                          >
                            Deactivate
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            loading={busy}
                            onClick={() => changeStatus(service, true)}
                          >
                            Activate
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {confirming && (
                    <div className="mt-4 rounded-xl border border-line bg-canvas p-4">
                      <p className="text-sm text-ink">
                        Deactivate &quot;{service.title}&quot;? It will
                        disappear from the public site and customers cannot
                        book it. Existing bookings are not affected.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-3">
                        <Button
                          variant="danger"
                          loading={busy}
                          onClick={() => changeStatus(service, false)}
                        >
                          Yes, deactivate
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() => setConfirmId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {services.data.pagination.totalPages > 1 && (
            <Pagination
              page={services.data.pagination.page}
              totalPages={services.data.pagination.totalPages}
              onChange={changePage}
            />
          )}
        </>
      )}
    </div>
  );
}

export default AdminServices;