import { useState } from "react";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import useAsync from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext";
import {
  getCustomerProfile,
  updateCustomerProfile,
} from "../../services/customerService";
import { getErrorMessage } from "../../services/api";

// Same rule as the server
const PHONE_PATTERN = /^[0-9+\-\s()]{7,20}$/;

function validate(values) {
  const errors = {};
  const name = values.name.trim();
  const phone = values.phone.trim();

  if (name.length < 2 || name.length > 80) {
    errors.name = "Name must be between 2 and 80 characters.";
  }
  if (phone !== "" && !PHONE_PATTERN.test(phone)) {
    errors.phone = "Enter a valid phone number (digits, +, -, spaces, brackets).";
  }
  return errors;
}

function ProfileForm({ initial }) {
  const { updateUser } = useAuth();
  const profile = initial.profile || {};
  const address = profile.address || {};

  const [values, setValues] = useState({
    name: initial.user.name || "",
    phone: profile.phone || "",
    bio: profile.bio || "",
    street: address.street || "",
    city: address.city || "",
    state: address.state || "",
    postalCode: address.postalCode || "",
    country: address.country || "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: undefined }));
    setFormError("");
    setSaved(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaved(false);
    setFormError("");

    const foundErrors = validate(values);
    if (Object.keys(foundErrors).length > 0) {
      setErrors(foundErrors);
      return;
    }

    setSubmitting(true);
    try {
      const data = await updateCustomerProfile({
        name: values.name.trim(),
        phone: values.phone.trim(),
        bio: values.bio.trim(),
        address: {
          street: values.street.trim(),
          city: values.city.trim(),
          state: values.state.trim(),
          postalCode: values.postalCode.trim(),
          country: values.country.trim(),
        },
      });
      // Keep the Navbar name in step with the saved name
      updateUser({ name: data.user.name });
      setSaved(true);
    } catch (error) {
      setFormError(getErrorMessage(error));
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
      {saved && (
        <div
          role="status"
          className="rounded-xl bg-success-50 p-3 text-sm text-success-600"
        >
          Your profile has been saved.
        </div>
      )}

      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">Account</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Input
            label="Full name"
            name="name"
            value={values.name}
            onChange={handleChange}
            error={errors.name}
            autoComplete="name"
          />
          <Input
            label="Email"
            name="email"
            value={initial.user.email || ""}
            disabled
            readOnly
            hint="Your email cannot be changed here."
          />
        </div>
      </Card>

      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">About you</h2>
        <div className="mt-4 space-y-4">
          <Input
            label="Phone number"
            name="phone"
            type="tel"
            value={values.phone}
            onChange={handleChange}
            error={errors.phone}
            autoComplete="tel"
            hint="Providers see your phone only after they accept your booking."
          />
          <Input
            label="Short bio (optional)"
            name="bio"
            as="textarea"
            value={values.bio}
            onChange={handleChange}
            error={errors.bio}
          />
        </div>
      </Card>

      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">Address</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              label="Street"
              name="street"
              value={values.street}
              onChange={handleChange}
              autoComplete="street-address"
            />
          </div>
          <Input
            label="City"
            name="city"
            value={values.city}
            onChange={handleChange}
            autoComplete="address-level2"
          />
          <Input
            label="State"
            name="state"
            value={values.state}
            onChange={handleChange}
            autoComplete="address-level1"
          />
          <Input
            label="Postal code"
            name="postalCode"
            value={values.postalCode}
            onChange={handleChange}
            autoComplete="postal-code"
          />
          <Input
            label="Country"
            name="country"
            value={values.country}
            onChange={handleChange}
            autoComplete="country-name"
          />
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={submitting} fullWidth className="sm:w-auto">
          Save changes
        </Button>
      </div>
    </form>
  );
}

function CustomerProfile() {
  const profile = useAsync(getCustomerProfile);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          My profile
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Keep your details up to date so providers can reach you.
        </p>
      </div>

      {profile.status === "loading" && <Loader label="Loading your profile..." />}

      {profile.status === "error" && (
        <ErrorState
          title="Could not load your profile"
          message={profile.error}
          onRetry={profile.reload}
        />
      )}

      {profile.status === "ready" && <ProfileForm initial={profile.data} />}
    </div>
  );
}

export default CustomerProfile;