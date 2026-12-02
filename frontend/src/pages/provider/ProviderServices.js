import { useState } from "react";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import EmptyState from "../../components/common/EmptyState";
import useAsync from "../../hooks/useAsync";
import { getErrorMessage } from "../../services/api";
import {
  getMyServices,
  setMyServiceStatus,
} from "../../services/providerServicesService";

const MAX_SERVICES = 25;

// Loading function lives outside the component so it stays the same
// between renders (useAsync needs that).
const fetchServices = () => getMyServices();

function priceText(service) {
  if (service.pricingType === "quote") return "Quote on request";

  let text;
  try {
    text = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: service.currency || "INR",
      maximumFractionDigits: 0,
    }).format(service.price);
  } catch (error) {
    text = String(service.price);
  }

  if (service.pricingType === "hourly") return `${text}/hr`;
  if (service.pricingType === "starting_from") return `From ${text}`;
  return text;
}

function StatusBadge({ isActive }) {
  return (
    <span
      className={[
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        isActive
          ? "border-success-600/30 bg-success-50 text-success-600"
          : "border-line bg-stone-100 text-ink-muted",
      ].join(" ")}
    >
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

function ServiceList({ initial }) {
  const [services, setServices] = useState(initial);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const atLimit = services.length >= MAX_SERVICES;

  const toggleStatus = async (service) => {
    setError("");
    setBusyId(service._id);
    try {
      const updated = await setMyServiceStatus(service._id, !service.isActive);
      setServices((previous) =>
        previous.map((item) => (item._id === updated._id ? updated : item))
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            My services
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            {services.length} of {MAX_SERVICES} services. Inactive services are
            hidden from customers.
          </p>
        </div>
        {atLimit ? (
          <Button disabled>Add a service</Button>
        ) : (
          <Button to="/provider/services/new">Add a service</Button>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-danger-600/30 bg-danger-50 px-4 py-3 text-sm text-danger-600"
        >
          {error}
        </p>
      )}

      {services.length === 0 && (
        <EmptyState
          title="No services yet"
          message="Add your first service so customers can find and book you."
          actionLabel="Add a service"
          actionTo="/provider/services/new"
        />
      )}

      {services.length > 0 && (
        <div className="space-y-3">
          {services.map((service) => (
            <Card key={service._id} padding={false} className="p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-semibold text-ink">
                      {service.title}
                    </h2>
                    <StatusBadge isActive={service.isActive} />
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {service.category ? service.category.name : "No category"}{" "}
                    · {priceText(service)}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-ink-soft">
                    {service.description}
                  </p>
                </div>

                <div className="flex flex-none flex-wrap gap-2">
                  <Button
                    to={`/provider/services/${service._id}/edit`}
                    variant="secondary"
                    size="sm"
                  >
                    Edit
                  </Button>
                  <Button
                    variant={service.isActive ? "secondary" : "accent"}
                    size="sm"
                    loading={busyId === service._id}
                    disabled={Boolean(busyId)}
                    onClick={() => toggleStatus(service)}
                  >
                    {service.isActive ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ProviderServices() {
  const result = useAsync(fetchServices);

  if (result.status === "loading") {
    return <Loader label="Loading your services..." />;
  }

  if (result.status === "error") {
    return (
      <ErrorState
        title="Could not load your services"
        message={result.error}
        onRetry={result.reload}
      />
    );
  }

  return <ServiceList initial={result.data.services} />;
}

export default ProviderServices;