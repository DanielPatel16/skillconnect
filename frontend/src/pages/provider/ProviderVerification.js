import { useState } from "react";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import VerificationBadge from "../../components/admin/VerificationBadge";
import useAsync from "../../hooks/useAsync";
import { getErrorMessage } from "../../services/api";
import {
  getMyVerification,
  submitMyVerification,
} from "../../services/providerService";

const PHONE_PATTERN = /^[0-9+\-\s()]{7,20}$/;

// Loading function lives outside the component so it stays the same
// between renders (useAsync needs that).
const fetchVerification = () => getMyVerification();

const STATUS_MESSAGES = {
  not_submitted:
    "You have not submitted your details yet. Fill in the form below and an admin will review it.",
  pending:
    "Your details were submitted and are waiting for an admin to review them.",
  approved:
    "Your profile is verified. Customers can see the verified badge on your services.",
  rejected:
    "Your last request was rejected. Please read the admin's note below, fix the details and submit again.",
};

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function buildForm(verification) {
  const details = verification.submittedDetails || {};
  return {
    fullName: details.fullName || "",
    businessName: details.businessName || "",
    phone: details.phone || "",
    address: details.address || "",
  };
}

function DetailRow({ label, value }) {
  return (
    <div>
      <dt className="text-xs font-medium text-ink-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-ink">
        {value || "Not provided"}
      </dd>
    </div>
  );
}

function VerificationContent({ initial }) {
  const [verification, setVerification] = useState(initial);
  const [form, setForm] = useState(() => buildForm(initial));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });

  const status = verification.status;
  const canSubmit = status === "not_submitted" || status === "rejected";
  const details = verification.submittedDetails || {};

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: "" }));
    setNotice({ type: "", text: "" });
  };

  const validate = () => {
    const found = {};

    const fullName = form.fullName.trim();
    if (fullName.length < 2 || fullName.length > 80) {
      found.fullName = "Full name must be between 2 and 80 characters.";
    }

    if (form.businessName.trim().length > 100) {
      found.businessName = "Business name cannot exceed 100 characters.";
    }

    const phone = form.phone.trim();
    if (phone !== "" && !PHONE_PATTERN.test(phone)) {
      found.phone = "Please enter a valid phone number.";
    }

    if (form.address.trim().length > 300) {
      found.address = "Address cannot exceed 300 characters.";
    }

    return found;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNotice({ type: "", text: "" });

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const result = await submitMyVerification({
        fullName: form.fullName.trim(),
        businessName: form.businessName.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
      });
      setVerification(result);
      setNotice({
        type: "success",
        text: "Verification submitted. An admin will review it soon.",
      });
    } catch (error) {
      setNotice({ type: "error", text: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const reviewedOn = formatDate(verification.reviewedAt);
  const submittedOn = formatDate(verification.submittedAt);

  return (
    <div className="space-y-6">
      {/* Current status */}
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-heading text-lg font-bold text-ink">
            Current status
          </h2>
          <VerificationBadge status={status} />
        </div>
        <p className="mt-3 text-sm text-ink-soft">
          {STATUS_MESSAGES[status] || STATUS_MESSAGES.not_submitted}
        </p>

        {status === "rejected" && verification.remarks && (
          <div className="mt-4 rounded-xl border border-danger-600/30 bg-danger-50 px-4 py-3 text-sm text-danger-600">
            <p className="font-medium">Note from the admin</p>
            <p className="mt-1 break-words">{verification.remarks}</p>
          </div>
        )}

        {status === "approved" && verification.remarks && (
          <p className="mt-4 break-words text-sm text-ink-soft">
            Admin note: {verification.remarks}
          </p>
        )}

        {(submittedOn || reviewedOn) && (
          <p className="mt-4 text-xs text-ink-muted">
            {submittedOn && <>Last submitted on {submittedOn}. </>}
            {reviewedOn && <>Reviewed on {reviewedOn}.</>}
          </p>
        )}
      </Card>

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

      {/* Form (only when nothing was submitted yet, or the last one was rejected) */}
      {canSubmit && (
        <form onSubmit={handleSubmit} noValidate>
          <Card>
            <h2 className="font-heading text-lg font-bold text-ink">
              {status === "rejected" ? "Submit again" : "Your details"}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Only your full name is required. The other fields help the admin
              check your details faster.
            </p>

            <div className="mt-4 space-y-4">
              <Input
                label="Full name"
                name="fullName"
                value={form.fullName}
                onChange={handleChange}
                error={errors.fullName}
                autoComplete="name"
              />
              <Input
                label="Business name (optional)"
                name="businessName"
                value={form.businessName}
                onChange={handleChange}
                error={errors.businessName}
                autoComplete="organization"
              />
              <Input
                label="Phone (optional)"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                error={errors.phone}
                autoComplete="tel"
                hint="Digits, spaces and + - ( ) are allowed."
              />
              <Input
                as="textarea"
                label="Address (optional)"
                name="address"
                value={form.address}
                onChange={handleChange}
                error={errors.address}
                autoComplete="street-address"
              />
            </div>

            <div className="mt-5">
              <Button type="submit" loading={saving}>
                {status === "rejected"
                  ? "Submit for review again"
                  : "Submit for review"}
              </Button>
            </div>
          </Card>
        </form>
      )}

      {/* Read-only details (pending or approved) */}
      {!canSubmit && (
        <Card>
          <h2 className="font-heading text-lg font-bold text-ink">
            Submitted details
          </h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <DetailRow label="Full name" value={details.fullName} />
            <DetailRow label="Business name" value={details.businessName} />
            <DetailRow label="Phone" value={details.phone} />
            <DetailRow label="Address" value={details.address} />
          </dl>
          {status === "pending" && (
            <p className="mt-4 text-xs text-ink-muted">
              You cannot change these details while the review is pending.
            </p>
          )}
        </Card>
      )}
    </div>
  );
}

function ProviderVerification() {
  const verification = useAsync(fetchVerification);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Verification
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          A verified badge shows customers that an admin has checked your
          details.
        </p>
      </div>

      {verification.status === "loading" && (
        <Loader label="Loading verification..." />
      )}

      {verification.status === "error" && (
        <ErrorState
          title="Could not load your verification"
          message={verification.error}
          onRetry={verification.reload}
        />
      )}

      {verification.status === "ready" && (
        <VerificationContent initial={verification.data} />
      )}
    </div>
  );
}

export default ProviderVerification;