import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getCategories, getServices } from "../../services/publicService";
import { getErrorMessage } from "../../services/api";
import Button from "../../components/common/Button";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import ServiceCard from "../../components/services/ServiceCard";
import ServiceFilters from "../../components/services/ServiceFilters";

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: "relevance", label: "Best match" },
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];
const VALID_SORTS = SORT_OPTIONS.map((option) => option.value);

// Reads everything from the address bar, so the URL is the single source of truth
function readFilters(queryString) {
  const params = new URLSearchParams(queryString);
  const get = (key) => (params.get(key) || "").trim();

  const sort = get("sort");
  const page = parseInt(get("page"), 10);

  return {
    q: get("q"),
    category: get("category"),
    city: get("city"),
    minPrice: get("minPrice"),
    maxPrice: get("maxPrice"),
    pricingType: get("pricingType"),
    sort: VALID_SORTS.includes(sort) ? sort : "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

function Services() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryString = searchParams.toString();
  const filters = useMemo(() => readFilters(queryString), [queryString]);

  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Categories for the filter list (if this fails, the page still works)
  useEffect(() => {
    let cancelled = false;
    getCategories()
      .then((list) => {
        if (!cancelled) setCategories(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Load services whenever the address bar changes
  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    // "relevance" only works together with a search text
    const sort =
      filters.sort === "relevance" && !filters.q ? "" : filters.sort;

    getServices({
      q: filters.q,
      category: filters.category,
      city: filters.city,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      pricingType: filters.pricingType,
      sort,
      page: filters.page,
      limit: PAGE_SIZE,
    })
      .then((data) => {
        if (cancelled) return;
        setServices(data.services);
        setPagination(data.pagination);
        setStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(getErrorMessage(error));
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [filters, reloadKey]);

  const handleApply = (values) => {
    const next = new URLSearchParams();
    ["q", "category", "city", "minPrice", "maxPrice", "pricingType"].forEach(
      (key) => {
        const text = (values[key] || "").trim();
        if (text) next.set(key, text);
      }
    );

    // Keep the chosen sort, unless it was "relevance" and the search was cleared
    const keepSort =
      filters.sort && !(filters.sort === "relevance" && !next.get("q"));
    if (keepSort) next.set("sort", filters.sort);

    setSearchParams(next);
    setFiltersOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleClear = () => {
    setSearchParams(new URLSearchParams());
    setFiltersOpen(false);
  };

  const handleSort = (event) => {
    const next = new URLSearchParams(searchParams);
    next.set("sort", event.target.value);
    next.delete("page");
    setSearchParams(next);
  };

  const handlePage = (page) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(page));
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hasFilters = Boolean(
    filters.q ||
      filters.category ||
      filters.city ||
      filters.minPrice ||
      filters.maxPrice ||
      filters.pricingType
  );

  const activeCategory = categories.find(
    (category) => category.slug === filters.category
  );

  const title = activeCategory
    ? activeCategory.name
    : filters.q
    ? `Results for “${filters.q}”`
    : "Explore services";

  const subtitle =
    (activeCategory && activeCategory.description) ||
    "Browse services offered by providers on SkillConnect.";

  const sortValue = filters.sort || (filters.q ? "relevance" : "newest");
  const sortOptions = SORT_OPTIONS.filter(
    (option) => option.value !== "relevance" || filters.q
  );

  // Address of the same search without the page number (for a too-high page)
  const withoutPage = new URLSearchParams(searchParams);
  withoutPage.delete("page");
  const firstPageLink = withoutPage.toString()
    ? `/services?${withoutPage.toString()}`
    : "/services";

  const total = pagination ? pagination.total : 0;
  const pageTooHigh =
    status === "ready" && services.length === 0 && total > 0;

  return (
    <section className="mx-auto max-w-page px-4 py-10 sm:px-8 sm:py-16">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-base text-ink-soft">{subtitle}</p>
      </div>

      <div className="lg:grid lg:grid-cols-[18rem_1fr] lg:items-start lg:gap-8">
        {/* Filters: collapsible on phone and tablet, always open from lg */}
        <aside className="mb-6 lg:mb-0">
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-controls="service-filters"
            className="flex w-full items-center justify-between rounded-full border border-line bg-surface px-5 py-3 text-sm font-medium text-ink lg:hidden"
          >
            <span>Search and filters{hasFilters ? " (active)" : ""}</span>
            <span aria-hidden="true">{filtersOpen ? "−" : "+"}</span>
          </button>

          <div
            id="service-filters"
            className={`${filtersOpen ? "mt-3 block" : "hidden"} lg:mt-0 lg:block`}
          >
            {/* key: the form resets whenever the address bar changes */}
            <ServiceFilters
              key={queryString}
              categories={categories}
              values={filters}
              onApply={handleApply}
              onClear={handleClear}
            />
          </div>
        </aside>

        {/* Results */}
        <div>
          {status === "ready" && total > 0 && (
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-ink-soft" aria-live="polite">
                {total} {total === 1 ? "service" : "services"} found
              </p>

              <div className="flex items-center gap-3">
                {hasFilters && (
                  <Button to="/services" variant="ghost" size="sm">
                    Clear all filters
                  </Button>
                )}
                <label htmlFor="sort-select" className="sr-only">
                  Sort by
                </label>
                <select
                  id="sort-select"
                  value={sortValue}
                  onChange={handleSort}
                  className="rounded-full border border-line bg-surface px-4 py-2 text-base text-ink focus:border-brand-500 sm:text-sm"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {status === "loading" && <Loader label="Loading services..." />}

          {status === "error" && (
            <ErrorState
              title="Could not load services"
              message={errorMessage}
              onRetry={() => setReloadKey((key) => key + 1)}
            />
          )}

          {status === "ready" && total === 0 && (
            <EmptyState
              title={hasFilters ? "No services found" : "No services yet"}
              message={
                hasFilters
                  ? "Try different words or remove some filters."
                  : "Services will appear here as soon as providers publish them."
              }
              actionLabel={hasFilters ? "Clear all filters" : undefined}
              actionTo={hasFilters ? "/services" : undefined}
            />
          )}

          {pageTooHigh && (
            <EmptyState
              title="That page does not exist"
              message="There are no results on this page."
              actionLabel="Go to the first page"
              actionTo={firstPageLink}
            />
          )}

          {status === "ready" && services.length > 0 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                {services.map((service) => (
                  <ServiceCard key={service._id} service={service} />
                ))}
              </div>

              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onChange={handlePage}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default Services;