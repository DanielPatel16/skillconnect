import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import AvailabilitySchedule from "../../components/providers/AvailabilitySchedule";
import useAsync from "../../hooks/useAsync";
import { getServiceById } from "../../services/publicService";
import { getCustomerProfile } from "../../services/customerService";
import { createBooking } from "../../services/bookingService";
import { getErrorMessage } from "../../services/api";
import { formatPrice, formatTime } from "../../utils/formatUtils";
import { formatBookingDate, getTodayString } from "../../utils/bookingUtils";

const PAYMENT_OPTIONS = [
  { value: "not_decided", label: "Not decided yet" },
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "other", label: "Other" },
];

// Same limits as the server
const MAX_DAYS_AHEAD = 90;

function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function dateStringFromToday(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// Quick checks so the person gets help before anything is sent.
// The server checks everything again (availability, conflicts, and so on).
function validate(values) {
  const errors = {};
  const today = getTodayString();
  const lastDay = dateStringFromToday(MAX_DAYS_AHEAD);

  if (!values.date) {
    errors.date = "Choose a date.";
  } else if (values.date < today) {
    errors.date = "Choose today or a later date.";
  } else if (values.date > lastDay) {
    errors.date = `You can book up to ${MAX_DAYS_AHEAD} days ahead.`;
  }

  if (!values.startTime) errors.startTime = "Choose a start time.";
  if (!values.endTime) errors.endTime = "Choose an end time.";

  if (values.startTime && values.endTime) {
    const start = toMinutes(values.startTime);
    const end = toMinutes(values.endTime);

    if (end <= start) {
      errors.endTime = "End time must be after the start time.";
    } else if (end - start < 30) {
      errors.endTime = "A booking must be at least 30 minutes long.";
    } else if (end - start > 12 * 60) {
      errors.endTime = "A booking can be at most 12 hours long.";
    }

    if (!errors.startTime && values.date === today) {
      const now = new Date();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      if (start < nowMinutes + 60) {
        errors.startTime = "Start time must be at least 1 hour from now.";
      }
    }
  }

  const address = values.address.trim();
  if (address.length < 5 || address.length > 300) {
    errors.address = "Enter the address where the service is needed (5-300 characters).";
  }
  if (values.city.trim().length > 80) errors.city = "City is too long.";
  if (values.state.trim().length > 80) errors.state = "State is too long.";
  if (values.postalCode.trim().length > 12) {
    errors.postalCode = "Postal code is too long.";
  }
  if (values.details.trim().length > 1500) {
    errors.details = "Details can be at most 1500 characters.";
  }
  if (values.paymentNote.trim().length > 500) {
    errors.paymentNote = "The payment note can be at most 500 characters.";
  }

  return errors;
}

function BookingForm({ service, profile, onSuccess }) {
  const address = (profile && profile.address) || {};

  const [values, setValues] = useState({
    date: "",
    startTime: "",
    endTime: "",
    address: address.street || "",
    city: address.city || "",
    state: address.state || "",
    postalCode: address.postalCode || "",
    details: "",
    paymentMethod: "not_decided",
    paymentNote: "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: undefined }));
    setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    const foundErrors = validate(values);
    if (Object.keys(foundErrors).length > 0) {
      setErrors(foundErrors);
      return;
    }

    setSubmitting(true);
    try {
      const booking = await createBooking({
        serviceId: service._id,
        date: values.date,
        startTime: values.startTime,
        endTime: values.endTime,
        location: {
          address: values.address.trim(),
          city: values.city.trim(),
          state: values.state.trim(),
          postalCode: values.postalCode.trim(),
        },
        details: values.details.trim(),
        payment: {
          method: values.paymentMethod,
          note: values.paymentNote.trim(),
        },
      });
      onSuccess(booking);
    } catch (error) {
      // Server messages such as "This time is already booked" are shown here
      setFormError(getErrorMessage(error));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError && (
        <div
          role="alert"
          className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600"
        >
          {formError}
        </div>
      )}

      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">
          Date and time
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Input
            label="Date"
            name="date"
            type="date"
            value={values.date}
            onChange={handleChange}
            error={errors.date}
            min={getTodayString()}
            max={dateStringFromToday(MAX_DAYS_AHEAD)}
          />
          <Input
            label="Start time"
            name="startTime"
            type="time"
            value={values.startTime}
            onChange={handleChange}
            error={errors.startTime}
          />
          <Input
            label="End time"
            name="endTime"
            type="time"
            value={values.endTime}
            onChange={handleChange}
            error={errors.endTime}
          />
        </div>
        <p className="mt-3 text-xs text-ink-muted">
          The time must fit inside the provider's weekly hours. Requests must
          start at least 1 hour from now.
        </p>
      </Card>

      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">
          Where is the service needed?
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              label="Address"
              name="address"
              value={values.address}
              onChange={handleChange}
              error={errors.address}
              autoComplete="street-address"
            />
          </div>
          <Input
            label="City (optional)"
            name="city"
            value={values.city}
            onChange={handleChange}
            error={errors.city}
            autoComplete="address-level2"
          />
          <Input
            label="State (optional)"
            name="state"
            value={values.state}
            onChange={handleChange}
            error={errors.state}
            autoComplete="address-level1"
          />
          <Input
            label="Postal code (optional)"
            name="postalCode"
            value={values.postalCode}
            onChange={handleChange}
            error={errors.postalCode}
            autoComplete="postal-code"
          />
        </div>
      </Card>

      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">
          More details
        </h2>
        <div className="mt-4 space-y-4">
          <Input
            label="Tell the provider what you need (optional)"
            name="details"
            as="textarea"
            value={values.details}
            onChange={handleChange}
            error={errors.details}
          />
          <Input
            label="How do you plan to pay?"
            name="paymentMethod"
            as="select"
            value={values.paymentMethod}
            onChange={handleChange}
            hint="Payment is arranged directly with the provider. This is only a note; SkillConnect does not process payments."
          >
            {PAYMENT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Input>
          <Input
            label="Payment note (optional)"
            name="paymentNote"
            value={values.paymentNote}
            onChange={handleChange}
            error={errors.paymentNote}
          />
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={submitting} fullWidth className="sm:w-auto">
          Send booking request
        </Button>
      </div>
    </form>
  );
}

function SuccessScreen({ booking }) {
  return (
    <Card>
      <p className="text-sm font-medium uppercase tracking-wide text-brand-600">
        Request sent
      </p>
      <h1 className="mt-2 font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
        Your booking request is with the provider
      </h1>
      <p className="mt-3 text-sm text-ink-soft">
        {booking.service.title} with {booking.provider.name} on{" "}
        {formatBookingDate(booking.date)}, {formatTime(booking.startTime)} –{" "}
        {formatTime(booking.endTime)}.
      </p>
      <p className="mt-2 text-sm text-ink-soft">
        The status is <strong>Pending</strong> until the provider accepts or
        rejects it. Payment is arranged directly with the provider.
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button to="/customer/dashboard">Go to my dashboard</Button>
        <Button to="/services" variant="secondary">
          Browse more services
        </Button>
      </div>
    </Card>
  );
}

function BookService() {
  const { id } = useParams();

  const fetchService = useCallback(() => getServiceById(id), [id]);
  const service = useAsync(fetchService);
  // Used only to prefill the address. If it fails, the form is simply blank.
  const profile = useAsync(getCustomerProfile);

  const [createdBooking, setCreatedBooking] = useState(null);

  const backLink = (
    <Link
      to={`/services/${id}`}
      className="mb-5 inline-block text-sm text-ink-muted hover:text-brand-700"
    >
      ← Back to service
    </Link>
  );

  if (service.status === "loading" || profile.status === "loading") {
    return (
      <section className="mx-auto max-w-page px-4 py-16 sm:px-8">
        <Loader label="Loading..." />
      </section>
    );
  }

  if (service.status === "error") {
    return (
      <section className="mx-auto max-w-page px-4 py-16 sm:px-8">
        <ErrorState
          title="Could not load this service"
          message={service.error}
          onRetry={service.reload}
        />
      </section>
    );
  }

  const data = service.data;
  const provider = data.provider;

  if (createdBooking) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-8 sm:px-8 sm:py-12">
        <SuccessScreen booking={createdBooking} />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-page px-4 py-8 sm:px-8 sm:py-12">
      {backLink}

      <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
        Request a booking
      </h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-8">
        {/* Summary: first on phone, right column from lg */}
        <aside className="rounded-2xl border border-line bg-surface p-5 shadow-soft sm:p-6 lg:col-start-2 lg:row-start-1">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            You are booking
          </p>
          <h2 className="mt-1 text-lg font-semibold text-ink">{data.title}</h2>
          <p className="mt-1 text-sm text-ink-soft">with {provider.name}</p>
          <p className="mt-3 text-2xl font-extrabold text-ink">
            {formatPrice(data)}
          </p>
        </aside>

        {/* Form */}
        <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {provider.isAvailable ? (
            <BookingForm
              service={data}
              profile={profile.status === "ready" ? profile.data.profile : null}
              onSuccess={setCreatedBooking}
            />
          ) : (
            <Card>
              <p className="text-sm text-ink-soft">
                This provider is not accepting new requests right now. Please
                check back later or browse other services.
              </p>
              <div className="mt-4">
                <Button to="/services" variant="secondary">
                  Browse services
                </Button>
              </div>
            </Card>
          )}
        </div>

        {/* Weekly hours help the customer choose a time */}
        <div className="lg:col-start-2 lg:row-start-2">
          <AvailabilitySchedule providerId={provider._id} />
        </div>
      </div>
    </section>
  );
}

export default BookService;