import { useCallback, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import useAsync from "../../hooks/useAsync";
import { getErrorMessage } from "../../services/api";
import { getCategories } from "../../services/publicService";
import {
  createMyService,
  getMyService,
  updateMyService,
} from "../../services/providerServicesService";

const MAX_PRICE = 10000000;
const MAX_AREAS = 10;

const PRICING_OPTIONS = [
  { value: "fixed", label: "Fixed price" },
  { value: "hourly", label: "Per hour" },
  { value: "starting_from", label: "Starting from" },
  { value: "quote", label: "Quote on request" },
];

// Loading function lives outside the component so it stays the same
// between renders (useAsync needs that).
const fetchCategories = () => getCategories();

function parseAreas(text) {
  const list = text
    .split(",")
    .map((area) => area.trim())
    .filter(Boolean);
  return [...new Set(list)];
}

function buildForm(service) {
  if (!service) {
    return {
      category: "",
      title: "",
      description: "",
      pricingType: "fixed",
      price: "",
      serviceAreas: "",
    };
  }
  return {
    category: service.category ? service.category._id : "",
    title: service.title || "",
    description: service.description || "",
    pricingType: service.pricingType || "fixed",
    price: service.price > 0 ? String(service.price) : "",
    serviceAreas: (service.serviceAreas || []).join(", "),
  };
}

function ServiceForm({ service, categories }) {
  const navigate = useNavigate();
  const isEdit = Boolean(service);

  const [form, setForm] = useState(() => buildForm(service));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  // If the saved category was switched off later, it is not in the active
  // list. Keep it as an option so the form still shows the right value.
  const originalCategory = service && service.category ? service.category : null;
  const options = [...categories];
  if (
    originalCategory &&
    !options.some((category) => category._id === originalCategory._id)
  ) {
    options.push({
      _id: originalCategory._id,
      name: `${originalCategory.name} (inactive)`,
    });
  }

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: "" }));
    setSaveError("");
  };

  const validate = () => {
    const found = {};

    if (!form.category) {
      found.category = "Please choose a category.";
    }

    const title = form.title.trim();
    if (title.length < 3 || title.length > 120) {
      found.title = "Title must be between 3 and 120 characters.";
    }

    const description = form.description.trim();
    if (description.length < 20 || description.length > 2000) {
      found.description = "Description must be between 20 and 2000 characters.";
    }

    if (form.pricingType !== "quote") {
      const price = Number(form.price);
      if (form.price.trim() === "" || !Number.isFinite(price) || price <= 0) {
        found.price = "Enter a price greater than 0.";
      } else if (price > MAX_PRICE) {
        found.price = `Price cannot be more than ${MAX_PRICE}.`;
      }
    }

    const areas = parseAreas(form.serviceAreas);
    if (areas.length > MAX_AREAS) {
      found.serviceAreas = `You can add up to ${MAX_AREAS} service areas.`;
    } else if (areas.some((area) => area.length > 80)) {
      found.serviceAreas = "Each service area can be up to 80 characters.";
    }

    return found;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaveError("");

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      pricingType: form.pricingType,
      serviceAreas: parseAreas(form.serviceAreas),
    };

    // A quote service has no price, so none is sent
    if (form.pricingType !== "quote") {
      payload.price = Number(form.price);
    }

    // On edit, the category is sent only when it was changed
    if (!isEdit || form.category !== originalCategory?._id) {
      payload.category = form.category;
    }

    setSaving(true);
    try {
      if (isEdit) {
        await updateMyService(service._id, payload);
      } else {
        await createMyService(payload);
      }
      navigate("/provider/services");
    } catch (error) {
      setSaveError(getErrorMessage(error));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">
          Service details
        </h2>
        <div className="mt-4 space-y-4">
          <Input
            as="select"
            label="Category"
            name="category"
            value={form.category}
            onChange={handleChange}
            error={errors.category}
          >
            <option value="">Choose a category</option>
            {options.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </Input>

          <Input
            label="Title"
            name="title"
            value={form.title}
            onChange={handleChange}
            error={errors.title}
            hint="For example: Home electrical repair"
          />

          <Input
            as="textarea"
            label="Description"
            name="description"
            value={form.description}
            onChange={handleChange}
            error={errors.description}
            hint={`What do you offer? At least 20 characters. (${form.description.trim().length}/2000)`}
          />
        </div>
      </Card>

      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">Pricing</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Input
            as="select"
            label="Pricing type"
            name="pricingType"
            value={form.pricingType}
            onChange={handleChange}
          >
            {PRICING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Input>

          {form.pricingType !== "quote" && (
            <Input
              label="Price (INR)"
              name="price"
              type="number"
              inputMode="decimal"
              min="0"
              value={form.price}
              onChange={handleChange}
              error={errors.price}
            />
          )}
        </div>
        {form.pricingType === "quote" && (
          <p className="mt-3 text-xs text-ink-muted">
            Customers will see "Quote on request" and no price.
          </p>
        )}
      </Card>

      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">
          Service areas
        </h2>
        <div className="mt-4">
          <Input
            label="Areas you serve for this service"
            name="serviceAreas"
            value={form.serviceAreas}
            onChange={handleChange}
            error={errors.serviceAreas}
            hint="Separate with commas, for example: Surat, Navsari. Up to 10."
          />
        </div>
      </Card>

      <div className="space-y-3">
        {saveError && (
          <p
            role="alert"
            className="rounded-xl border border-danger-600/30 bg-danger-50 px-4 py-3 text-sm text-danger-600"
          >
            {saveError}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={saving}>
            {isEdit ? "Save changes" : "Create service"}
          </Button>
          <Button to="/provider/services" variant="secondary">
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}

function ProviderServiceForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);

  // In "add" mode there is nothing to load, so this resolves to null
  const fetchService = useCallback(
    () => (id ? getMyService(id) : Promise.resolve(null)),
    [id]
  );

  const categories = useAsync(fetchCategories);
  const service = useAsync(fetchService);

  const loading =
    categories.status === "loading" || service.status === "loading";
  const failed = categories.status === "error" || service.status === "error";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {isEdit ? "Edit service" : "Add a service"}
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {isEdit
            ? "Change the details of this service."
            : "Describe what you offer and set your price."}
        </p>
      </div>

      {loading && <Loader label="Loading..." />}

      {!loading && failed && (
        <ErrorState
          title="Could not load this page"
          message={categories.error || service.error}
          onRetry={() => {
            categories.reload();
            service.reload();
          }}
        />
      )}

      {!loading && !failed && (
        <ServiceForm
          key={id || "new"}
          service={service.data}
          categories={categories.data}
        />
      )}
    </div>
  );
}

export default ProviderServiceForm;