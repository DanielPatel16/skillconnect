import { useState } from "react";
import Button from "../common/Button";

const MAX_PRICE = 10000000;

const PRICING_OPTIONS = [
  { value: "", label: "Any pricing" },
  { value: "fixed", label: "Fixed price" },
  { value: "hourly", label: "Per hour" },
  { value: "starting_from", label: "Starting from" },
  { value: "quote", label: "Price on request" },
];

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-base text-ink placeholder:text-ink-muted focus:border-brand-500 sm:text-sm";
const labelClass = "block text-sm font-medium text-ink";
const errorClass = "mt-1.5 text-xs text-danger-600";

// Returns an error message for one price field, or "" when it is fine
function checkPrice(text) {
  const value = text.trim();
  if (value === "") return "";
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    return "Enter a number of 0 or more.";
  }
  if (number > MAX_PRICE) {
    return "That number is too large.";
  }
  return "";
}

function ServiceFilters({ categories, values, onApply, onClear }) {
  const [draft, setDraft] = useState(values);
  const [errors, setErrors] = useState({});

  const setField = (name) => (event) => {
    const value = event.target.value;
    setDraft((previous) => ({ ...previous, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const nextErrors = {};
    const minError = checkPrice(draft.minPrice);
    const maxError = checkPrice(draft.maxPrice);
    if (minError) nextErrors.minPrice = minError;
    if (maxError) nextErrors.maxPrice = maxError;

    if (
      !minError &&
      !maxError &&
      draft.minPrice.trim() !== "" &&
      draft.maxPrice.trim() !== "" &&
      Number(draft.minPrice) > Number(draft.maxPrice)
    ) {
      nextErrors.maxPrice = "Maximum must be at least the minimum.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onApply(draft);
  };

  // If the address bar has a category that is not in the list, still show it
  const categoryMissing =
    draft.category !== "" &&
    categories.length > 0 &&
    !categories.some((category) => category.slug === draft.category);

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-2xl border border-line bg-surface p-5 shadow-soft"
      noValidate
    >
      <div>
        <label htmlFor="filter-q" className={labelClass}>
          Search
        </label>
        <input
          id="filter-q"
          type="search"
          value={draft.q}
          onChange={setField("q")}
          maxLength={100}
          placeholder="e.g. plumber, logo design"
          className={fieldClass}
        />
      </div>

      <div>
        <label htmlFor="filter-category" className={labelClass}>
          Category
        </label>
        <select
          id="filter-category"
          value={draft.category}
          onChange={setField("category")}
          className={fieldClass}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category._id} value={category.slug}>
              {category.name}
            </option>
          ))}
          {categoryMissing && (
            <option value={draft.category}>{draft.category}</option>
          )}
        </select>
      </div>

      <div>
        <label htmlFor="filter-city" className={labelClass}>
          City
        </label>
        <input
          id="filter-city"
          type="text"
          value={draft.city}
          onChange={setField("city")}
          maxLength={80}
          placeholder="e.g. Mumbai"
          className={fieldClass}
        />
      </div>

      <div>
        <label htmlFor="filter-pricing" className={labelClass}>
          Pricing type
        </label>
        <select
          id="filter-pricing"
          value={draft.pricingType}
          onChange={setField("pricingType")}
          className={fieldClass}
        >
          {PRICING_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="filter-min" className={labelClass}>
            Min price (₹)
          </label>
          <input
            id="filter-min"
            type="number"
            inputMode="numeric"
            min="0"
            value={draft.minPrice}
            onChange={setField("minPrice")}
            className={fieldClass}
            aria-invalid={Boolean(errors.minPrice)}
          />
          {errors.minPrice && <p className={errorClass}>{errors.minPrice}</p>}
        </div>

        <div>
          <label htmlFor="filter-max" className={labelClass}>
            Max price (₹)
          </label>
          <input
            id="filter-max"
            type="number"
            inputMode="numeric"
            min="0"
            value={draft.maxPrice}
            onChange={setField("maxPrice")}
            className={fieldClass}
            aria-invalid={Boolean(errors.maxPrice)}
          />
          {errors.maxPrice && <p className={errorClass}>{errors.maxPrice}</p>}
        </div>
      </div>

      <div className="flex flex-col gap-2 pt-1">
        <Button type="submit" fullWidth>
          Apply filters
        </Button>
        <Button type="button" variant="ghost" fullWidth onClick={onClear}>
          Clear all
        </Button>
      </div>
    </form>
  );
}

export default ServiceFilters;