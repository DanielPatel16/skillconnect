import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import VerificationBadge from "../../components/admin/VerificationBadge";
import { AccountStatusBadge } from "../../components/admin/UserBadges";
import useAsync from "../../hooks/useAsync";
import { getErrorMessage } from "../../services/api";
import {
  getAdminVerificationById,
  reviewAdminVerification,
} from "../../services/adminService";
import { formatAdminDate, formatAdminPlace } from "../../utils/adminUtils";

const MAX_REMARKS = 1000;

function InfoRow({ label, children }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <dt className="shrink-0 text-sm text-ink-soft">{label}</dt>
      <dd className="break-words text-sm font-medium text-ink sm:text-right">
        {children || "-"}
      </dd>
    </div>
  );
}

function AdminVerificationDetails() {
  const { id } = useParams();

  const fetchItem = useCallback(() => getAdminVerificationById(id), [id]);
  const detail = useAsync(fetchItem);

  // After a review, the new status and remarks from the server are kept here.
  // (The review response has no provider summary, so we merge it.)
  const [override, setOverride] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [remarksError, setRemarksError] = useState("");
  const [confirming, setConfirming] = useState(null); // "approved" | "rejected" | null
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // A different request was opened: forget the old state.
  useEffect(() => {
    setOverride(null);
    setRemarks("");
    setRemarksError("");
    setConfirming(null);
    setActionError("");
    setSuccessMessage("");
  }, [id]);

  const item = detail.data ? { ...detail.data, ...(override || {}) } : null;

  const startDecision = (decision) => {
    setActionError("");
    setSuccessMessage("");

    if (decision === "rejected" && remarks.trim().length === 0) {
      setRemarksError("Please give a reason before rejecting.");
      return;
    }

    setRemarksError("");
    setConfirming(decision);
  };

  const handleConfirm = async () => {
    if (!confirming) return;
    setSaving(true);
    setActionError("");

    try {
      const saved = await reviewAdminVerification(id, confirming, remarks.trim());
      setOverride({ status: saved.status, adminReview: saved.adminReview });
      setSuccessMessage(
        confirming === "approved"
          ? "Approved. The provider now shows as verified."
          : "Rejected. The provider can submit a new request."
      );
      setConfirming(null);
    } catch (error) {
      setActionError(getErrorMessage(error));
      setConfirming(null);
      // 409 = someone already reviewed it: load the latest version.
      if (error?.response?.status === 409) {
        setOverride(null);
        detail.reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const user = item?.provider?.user;
  const provider = item?.provider;
  const details = item?.submittedDetails || {};
  const documents = item?.documents || [];
  const reviewRemarks = item?.adminReview?.remarks || "";
  const reviewedAt = item?.adminReview?.reviewedAt;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/verifications"
          className="text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          &larr; Back to verification
        </Link>
      </div>

      {detail.status === "loading" && <Loader label="Loading request..." />}

      {detail.status === "error" && (
        <ErrorState
          title="Could not load this request"
          message={detail.error}
          onRetry={detail.reload}
        />
      )}

      {detail.status === "ready" && item && (
        <>
          <div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {details.fullName || user?.name || "Verification request"}
            </h1>
            <div className="mt-3 flex flex-wrap gap-2">
              <VerificationBadge status={item.status} />
              <span className="text-sm text-ink-muted">
                Submitted {formatAdminDate(item.updatedAt)}
              </span>
            </div>
          </div>

          {/* What the provider typed in */}
          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Submitted details
            </h2>
            <dl className="mt-2 divide-y divide-line">
              <InfoRow label="Full name">{details.fullName}</InfoRow>
              <InfoRow label="Business name">{details.businessName}</InfoRow>
              <InfoRow label="Phone">{details.phone}</InfoRow>
              <InfoRow label="Address">{details.address}</InfoRow>
            </dl>

            <h3 className="mt-5 text-sm font-medium text-ink">Documents</h3>
            {documents.length === 0 ? (
              <p className="mt-2 text-sm text-ink-soft">
                No documents were attached. Document upload is not available
                yet, so decisions are based on the details above and the
                profile below.
              </p>
            ) : (
              <ul className="mt-2 list-inside list-disc text-sm text-ink-soft">
                {documents.map((doc, index) => (
                  <li key={`${doc.documentType}-${index}`}>
                    {doc.documentType}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* The provider's own profile, to help the decision */}
          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Provider profile
            </h2>
            {provider ? (
              <dl className="mt-2 divide-y divide-line">
                <InfoRow label="Account name">{user?.name}</InfoRow>
                <InfoRow label="Account email">{user?.email}</InfoRow>
                <InfoRow label="Account status">
                  {user?.accountStatus ? (
                    <AccountStatusBadge status={user.accountStatus} />
                  ) : null}
                </InfoRow>
                <InfoRow label="Location">
                  {formatAdminPlace(provider.location)}
                </InfoRow>
                <InfoRow label="Experience">
                  {typeof provider.experienceYears === "number"
                    ? `${provider.experienceYears} ${
                        provider.experienceYears === 1 ? "year" : "years"
                      }`
                    : ""}
                </InfoRow>
                <InfoRow label="Skills">
                  {Array.isArray(provider.skills) && provider.skills.length > 0
                    ? provider.skills.join(", ")
                    : ""}
                </InfoRow>
              </dl>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">
                The provider profile is no longer available.
              </p>
            )}

            {user?._id ? (
              <div className="mt-4">
                <Link
                  to={`/admin/users/${user._id}`}
                  className="text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  View this person&apos;s account &rarr;
                </Link>
              </div>
            ) : null}
          </Card>

          {/* Decision */}
          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Decision
            </h2>

            {successMessage && (
              <p
                role="status"
                className="mt-3 rounded-xl border border-success-600/20 bg-success-50 p-3 text-sm text-success-600"
              >
                {successMessage}
              </p>
            )}

            {actionError && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-danger-600/20 bg-danger-50 p-3 text-sm text-danger-600"
              >
                {actionError}
              </p>
            )}

            {item.status === "pending" ? (
              <div className="mt-3 space-y-4">
                <Input
                  label="Remarks"
                  name="remarks"
                  as="textarea"
                  value={remarks}
                  maxLength={MAX_REMARKS}
                  disabled={saving || Boolean(confirming)}
                  placeholder="Required when rejecting. Optional when approving."
                  hint={`${remarks.length}/${MAX_REMARKS} characters`}
                  error={remarksError}
                  onChange={(event) => {
                    setRemarks(event.target.value);
                    if (remarksError) setRemarksError("");
                  }}
                />

                {confirming ? (
                  <div className="rounded-xl border border-line bg-canvas p-4">
                    <p className="text-sm text-ink">
                      {confirming === "approved"
                        ? "Approve this provider? They will show as verified. A decision cannot be changed afterwards."
                        : "Reject this request? The provider will see your remarks and can submit again. A decision cannot be changed afterwards."}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Button
                        variant={confirming === "approved" ? "primary" : "danger"}
                        loading={saving}
                        onClick={handleConfirm}
                      >
                        {confirming === "approved"
                          ? "Yes, approve"
                          : "Yes, reject"}
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={saving}
                        onClick={() => setConfirming(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    <Button onClick={() => startDecision("approved")}>
                      Approve
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => startDecision("rejected")}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-3 text-sm text-ink-soft">
                <p>
                  This request was <strong>{item.status}</strong>
                  {reviewedAt ? ` on ${formatAdminDate(reviewedAt)}` : ""}. A
                  decision cannot be changed.
                </p>
                {reviewRemarks ? (
                  <div className="mt-3 rounded-xl border border-line bg-canvas p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                      Remarks
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-ink">
                      {reviewRemarks}
                    </p>
                  </div>
                ) : null}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

export default AdminVerificationDetails;