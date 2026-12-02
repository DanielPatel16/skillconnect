import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getCategories, getServices } from "../../services/publicService";
import { getErrorMessage } from "../../services/api";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import CategoryCard from "../../components/services/CategoryCard";
import ServiceCard from "../../components/services/ServiceCard";

const steps = [
  {
    title: "Find the right person",
    text: "Browse skilled providers, compare services and prices, and pick the one that fits you.",
  },
  {
    title: "Book in a few clicks",
    text: "Choose a date and time that the provider has open, and send your request.",
  },
  {
    title: "Share your skills",
    text: "Offer your services, set your own schedule and build a profile people can trust.",
  },
];

const MAX_HOME_CATEGORIES = 8;
const HOME_SERVICES_LIMIT = 6;

function SectionHeading({ title, subtitle, linkLabel, linkTo }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
        {subtitle && (
          <p className="mt-2 text-sm text-ink-muted sm:text-base">{subtitle}</p>
        )}
      </div>
      {linkLabel && (
        <Button to={linkTo} variant="secondary" size="sm" className="w-fit">
          {linkLabel}
        </Button>
      )}
    </div>
  );
}

function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [searchText, setSearchText] = useState("");

  const [categories, setCategories] = useState([]);
  const [categoriesStatus, setCategoriesStatus] = useState("loading");
  const [categoriesError, setCategoriesError] = useState("");

  const [services, setServices] = useState([]);
  const [servicesStatus, setServicesStatus] = useState("loading");
  const [servicesError, setServicesError] = useState("");

  const loadCategories = useCallback(async () => {
    setCategoriesStatus("loading");
    try {
      const list = await getCategories();
      setCategories(list.slice(0, MAX_HOME_CATEGORIES));
      setCategoriesStatus("ready");
    } catch (error) {
      setCategoriesError(getErrorMessage(error));
      setCategoriesStatus("error");
    }
  }, []);

  const loadServices = useCallback(async () => {
    setServicesStatus("loading");
    try {
      const data = await getServices({ limit: HOME_SERVICES_LIMIT });
      setServices(data.services);
      setServicesStatus("ready");
    } catch (error) {
      setServicesError(getErrorMessage(error));
      setServicesStatus("error");
    }
  }, []);

  useEffect(() => {
    loadCategories();
    loadServices();
  }, [loadCategories, loadServices]);

  const handleSearch = (event) => {
    event.preventDefault();
    const text = searchText.trim();
    navigate(text ? `/services?q=${encodeURIComponent(text)}` : "/services");
  };

  // Providers and admins do not need the "become a provider" invitation
  const showProviderCta = !user || user.role === "customer";

  return (
    <>
      {/* Hero */}
      <section className="mx-auto max-w-page px-4 pb-12 pt-12 text-center sm:px-8 sm:pb-16 sm:pt-20 lg:pt-28">
        <p className="mx-auto inline-flex rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-medium text-ink-soft">
          Skills and people, in one place
        </p>

        <h1 className="mx-auto mt-6 max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
          Connecting skills with{" "}
          <span className="text-brand-600">opportunities</span>
        </h1>

        <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-ink-soft sm:mt-6 sm:text-lg">
          Find trusted people for the work you need, or offer your own skills
          and grow your income.
        </p>

        {/* Search: stacked on phone, one row from tablet */}
        <form
          onSubmit={handleSearch}
          role="search"
          className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:mt-10 sm:flex-row"
        >
          <label htmlFor="home-search" className="sr-only">
            Search services
          </label>
          <input
            id="home-search"
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            maxLength={100}
            placeholder="What do you need? e.g. electrician, logo design"
            className="w-full rounded-full border border-line bg-surface px-5 py-3 text-base text-ink placeholder:text-ink-muted focus:border-brand-500 sm:text-sm"
          />
          <Button type="submit" size="lg" className="w-full sm:w-auto">
            Search
          </Button>
        </form>

        <p className="mt-4 text-sm text-ink-muted">
          Or{" "}
          <Link
            to="/services"
            className="font-medium text-brand-700 underline underline-offset-4"
          >
            browse all services
          </Link>
        </p>
      </section>

      {/* Popular categories */}
      <section className="mx-auto max-w-page px-4 pb-12 sm:px-8 sm:pb-16">
        <SectionHeading
          title="Popular categories"
          subtitle="Start with the kind of work you need."
          linkLabel="All categories"
          linkTo="/categories"
        />

        {categoriesStatus === "loading" && (
          <Loader label="Loading categories..." />
        )}

        {categoriesStatus === "error" && (
          <ErrorState
            title="Could not load categories"
            message={categoriesError}
            onRetry={loadCategories}
          />
        )}

        {categoriesStatus === "ready" && categories.length === 0 && (
          <EmptyState
            title="No categories yet"
            message="Categories will appear here once they are added."
          />
        )}

        {categoriesStatus === "ready" && categories.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => (
              <CategoryCard key={category._id} category={category} />
            ))}
          </div>
        )}
      </section>

      {/* Latest services */}
      <section className="mx-auto max-w-page px-4 pb-12 sm:px-8 sm:pb-16">
        <SectionHeading
          title="Latest services"
          subtitle="Recently added by providers on SkillConnect."
          linkLabel="View all services"
          linkTo="/services"
        />

        {servicesStatus === "loading" && <Loader label="Loading services..." />}

        {servicesStatus === "error" && (
          <ErrorState
            title="Could not load services"
            message={servicesError}
            onRetry={loadServices}
          />
        )}

        {servicesStatus === "ready" && services.length === 0 && (
          <EmptyState
            title="No services yet"
            message="Services will appear here as soon as providers publish them."
          />
        )}

        {servicesStatus === "ready" && services.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {services.map((service) => (
              <ServiceCard key={service._id} service={service} />
            ))}
          </div>
        )}
      </section>

      {/* How it works: 1 column on phone, 3 from tablet (md) */}
      <section className="mx-auto max-w-page px-4 pb-12 sm:px-8 sm:pb-16">
        <SectionHeading title="How SkillConnect works" />
        <div className="grid gap-4 sm:gap-5 md:grid-cols-3">
          {steps.map((item, index) => (
            <Card key={item.title} hover>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700"
              >
                {index + 1}
              </span>
              <h3 className="mt-4 text-lg font-semibold">{item.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                {item.text}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Provider call-to-action */}
      {showProviderCta && (
        <section className="mx-auto max-w-page px-4 pb-16 sm:px-8 sm:pb-24">
          <Card padding="p-6 sm:p-10" className="text-center">
            <h2 className="text-2xl font-bold sm:text-3xl">
              Have a skill people need?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-soft sm:text-base">
              List your services, set your own schedule and receive booking
              requests from customers. Anyone can become a provider.
            </p>
            <div className="mx-auto mt-6 flex max-w-sm justify-center sm:max-w-none">
              <Button to="/become-a-provider" size="lg" className="w-full sm:w-auto">
                Become a provider
              </Button>
            </div>
          </Card>
        </section>
      )}
    </>
  );
}

export default Home;