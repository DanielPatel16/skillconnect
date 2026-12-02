import { useRef, useState } from "react";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import useAsync from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/api";
import {
  getMyProviderProfile,
  updateMyProviderProfile,
} from "../../services/providerService";

const MAX_SKILLS = 20;
const MAX_SERVICE_AREAS = 10;

const VERIFICATION_LABELS = {
  not_submitted: "Not submitted",
  pending: "Pending review",
  verified: "Verified",
  rejected: "Rejected",
};

// Loading function lives outside the component so it stays the same
// between renders (useAsync needs that).
const fetchProfile = () => getMyProviderProfile();

let areaCounter = 0;
function makeArea(area = {}) {
  areaCounter += 1;
  return {
    key: `area-${areaCounter}`,
    city: area.city || "",
    state: area.state || "",
    country: area.country || "India",
  };
}

function buildForm(data) {
  const { user, profile } = data;
  const location = profile.location || {};
  return {
    name: user.name || "",
    bio: profile.bio || "",
    experienceYears: String(
      profile.experienceYears === undefined || profile.experienceYears === null
        ? 0
        : profile.experienceYears
    ),
    skills: (profile.skills || []).join(", "),
    street: location.street || "",
    city: location.city || "",
    state: location.state || "",
    postalCode: location.postalCode || "",
    country: location.country || "",
    isAvailable: profile.isAvailable !== false,
  };
}

function buildAreas(data) {
  return (data.profile.serviceAreas || []).map((area) => makeArea(area));
}

function parseSkills(text) {
  const list = text
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);
  return [...new Set(list)];
}

function ProfileForm({ initial }) {
  const { updateUser } = useAuth();

  const [form, setForm] = useState(() => buildForm(initial));
  const [areas, setAreas] = useState(() => buildAreas(initial));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });
  const verification = useRef(initial.profile.verificationStatus);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: "" }));
    setNotice({ type: "", text: "" });
  };

  const handleAvailable = (event) => {
    setForm((previous) => ({ ...previous, isAvailable: event.target.checked }));
    setNotice({ type: "", text: "" });
  };

  const changeArea = (key, field, value) => {
    setAreas((previous) =>
      previous.map((area) =>
        area.key === key ? { ...area, [field]: value } : area
      )
    );
    setErrors((previous) => ({ ...previous, areas: "" }));
    setNotice({ type: "", text: "" });
  };

  const addArea = () => {
    if (areas.length >= MAX_SERVICE_AREAS) return;
    setAreas((previous) => [...previous, makeArea()]);
  };

  const removeArea = (key) => {
    setAreas((previous) => previous.filter((area) => area.key !== key));
    setErrors((previous) => ({ ...previous, areas: "" }));
  };

  const validate = () => {
    const found = {};

    const name = form.name.trim();
    if (name.length < 2 || name.length > 80) {
      found.name = "Name must be between 2 and 80 characters.";
    }

    if (form.bio.trim().length > 1000) {
      found.bio = "Bio can be up to 1000 characters.";
    }

    const years = Number(form.experienceYears);
    if (
      form.experienceYears.trim() === "" ||
      !Number.isFinite(years) ||
      years < 0 ||
      years > 60
    ) {
      found.experienceYears = "Enter a number between 0 and 60.";
    }

    const skills = parseSkills(form.skills);
    if (skills.length > MAX_SKILLS) {
      found.skills = `You can add up to ${MAX_SKILLS} skills.`;
    } else if (skills.some((skill) => skill.length > 60)) {
      found.skills = "Each skill can be up to 60 characters.";
    }

    const needsCity = areas.some(
      (area) => !area.city.trim() && area.state.trim()
    );
    if (needsCity) {
      found.areas = "Every service area needs a city.";
    }

    return found;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNotice({ type: "", text: "" });

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    // Rows left completely empty are simply ignored
    const cleanAreas = areas
      .filter((area) => area.city.trim())
      .map((area) => ({
        city: area.city.trim(),
        state: area.state.trim(),
        country: area.country.trim() || "India",
      }));

    const payload = {
      name: form.name.trim(),
      bio: form.bio.trim(),
      experienceYears: Number(form.experienceYears),
      skills: parseSkills(form.skills),
      location: {
        street: form.street.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        postalCode: form.postalCode.trim(),
        country: form.country.trim(),
      },
      serviceAreas: cleanAreas,
      isAvailable: form.isAvailable,
    };

    setSaving(true);
    try {
      const result = await updateMyProviderProfile(payload);
      // Keep the name in the navbar in step with the saved name
      updateUser({ name: result.user.name });
      // Show exactly what the server saved
      setForm(buildForm(result));
      setAreas(buildAreas(result));
      setNotice({ type: "success", text: "Your profile was saved." });
    } catch (error) {
      setNotice({ type: "error", text: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* About you */}
      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">About you</h2>
        <div className="mt-4 space-y-4">
          <Input
            label="Name"
            name="name"
            value={form.name}
            onChange={handleChange}
            error={errors.name}
            autoComplete="name"
          />
          <Input
            as="textarea"
            label="Bio"
            name="bio"
            value={form.bio}
            onChange={handleChange}
            error={errors.bio}
            hint="Tell customers about your work and experience."
          />
          <Input
            label="Years of experience"
            name="experienceYears"
            type="number"
            inputMode="numeric"
            min="0"
            max="60"
            value={form.experienceYears}
            onChange={handleChange}
            error={errors.experienceYears}
          />
          <Input
            label="Skills"
            name="skills"
            value={form.skills}
            onChange={handleChange}
            error={errors.skills}
            hint="Separate skills with commas, for example: Wiring, Fan repair, Lighting"
          />
        </div>
      </Card>

      {/* Location */}
      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">Location</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              label="Street"
              name="street"
              value={form.street}
              onChange={handleChange}
              autoComplete="street-address"
            />
          </div>
          <Input
            label="City"
            name="city"
            value={form.city}
            onChange={handleChange}
            autoComplete="address-level2"
          />
          <Input
            label="State"
            name="state"
            value={form.state}
            onChange={handleChange}
            autoComplete="address-level1"
          />
          <Input
            label="Postal code"
            name="postalCode"
            value={form.postalCode}
            onChange={handleChange}
            autoComplete="postal-code"
          />
          <Input
            label="Country"
            name="country"
            value={form.country}
            onChange={handleChange}
            autoComplete="country-name"
          />
        </div>
      </Card>

      {/* Service areas */}
      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">
          Service areas
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Cities where you can work. Up to {MAX_SERVICE_AREAS}.
        </p>

        <div className="mt-4 space-y-3">
          {areas.length === 0 && (
            <p className="text-sm text-ink-muted">No service areas added yet.</p>
          )}

          {areas.map((area, index) => (
            <div
              key={area.key}
              className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            >
              <Input
                label="City"
                name={`area-city-${area.key}`}
                value={area.city}
                onChange={(event) =>
                  changeArea(area.key, "city", event.target.value)
                }
                aria-label={`Service area ${index + 1} city`}
              />
              <Input
                label="State"
                name={`area-state-${area.key}`}
                value={area.state}
                onChange={(event) =>
                  changeArea(area.key, "state", event.target.value)
                }
                aria-label={`Service area ${index + 1} state`}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => removeArea(area.key)}
              >
                Remove
              </Button>
            </div>
          ))}

          {errors.areas && (
            <p className="text-xs text-danger-600">{errors.areas}</p>
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={addArea}
            disabled={areas.length >= MAX_SERVICE_AREAS}
          >
            Add a service area
          </Button>
        </div>
      </Card>

      {/* Availability and status */}
      <Card>
        <h2 className="font-heading text-lg font-bold text-ink">
          Availability for new bookings
        </h2>
        <label className="mt-4 flex items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={form.isAvailable}
            onChange={handleAvailable}
            className="mt-0.5 h-4 w-4 rounded border-line accent-brand-600"
          />
          <span>
            I am available for new bookings.
            <span className="mt-1 block text-xs text-ink-muted">
              If this is off, customers cannot send you booking requests.
            </span>
          </span>
        </label>

        <p className="mt-5 text-sm text-ink-soft">
          Verification status:{" "}
          <strong className="text-ink">
            {VERIFICATION_LABELS[verification.current] || "Not submitted"}
          </strong>
        </p>
      </Card>

      {/* Save */}
      <div className="space-y-3">
        {notice.text && (
          <p
            role={notice.type === "error" ? "alert" : "status"}
            className={[
              "rounded-xl border px-4 py-3 text-sm",
              notice.type === "error"
                ? "border-danger-600/30 bg-danger-50 text-danger-600"
                : "border-success-600/30 bg-success-50 text-success-600",
            ].join(" ")}
          >
            {notice.text}
          </p>
        )}
        <Button type="submit" loading={saving}>
          Save profile
        </Button>
      </div>
    </form>
  );
}

function ProviderProfileEditor() {
  const profile = useAsync(fetchProfile);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          My profile
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          This is what customers see when they look at your services.
        </p>
      </div>

      {profile.status === "loading" && <Loader label="Loading profile..." />}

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

export default ProviderProfileEditor;