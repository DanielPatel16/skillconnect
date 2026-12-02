import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import {
  AccountStatusBadge,
  RoleBadge,
} from "../../components/admin/UserBadges";
import useAsync from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/api";
import {
  getAdminUserById,
  setAdminUserStatus,
} from "../../services/adminService";
import { formatAdminDate } from "../../utils/adminUtils";

function InfoRow({ label, children }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}

function AdminUserDetails() {
  const { id } = useParams();
  const { user: me } = useAuth();

  const fetchUser = useCallback(() => getAdminUserById(id), [id]);
  const detail = useAsync(fetchUser);

  // After a change, the updated user from the server is kept here.
  const [updatedUser, setUpdatedUser] = useState(null);
  const [confirming, setConfirming] = useState(null); // "suspended" | "active" | null
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // A different person was opened: forget the old messages.
  useEffect(() => {
    setUpdatedUser(null);
    setConfirming(null);
    setActionError("");
    setSuccessMessage("");
  }, [id]);

  const person = updatedUser || detail.data;

  const handleConfirm = async () => {
    if (!confirming) return;
    setSaving(true);
    setActionError("");
    setSuccessMessage("");

    try {
      const saved = await setAdminUserStatus(id, confirming);
      setUpdatedUser(saved);
      setSuccessMessage(
        confirming === "suspended"
          ? "The account was suspended."
          : "The account was reactivated."
      );
      setConfirming(null);
    } catch (error) {
      setActionError(getErrorMessage(error));
      setConfirming(null);
    } finally {
      setSaving(false);
    }
  };

  // Why this account cannot be changed (null when it can).
  let blockedReason = null;
  if (person) {
    if (me && String(person.id) === String(me._id)) {
      blockedReason = "This is your own account. You cannot change it.";
    } else if (person.role === "admin") {
      blockedReason = "Admin accounts cannot be suspended or reactivated here.";
    } else if (person.accountStatus === "deactivated") {
      blockedReason =
        "This person deactivated their own account. An admin cannot change it.";
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/users"
          className="text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          &larr; Back to users
        </Link>
      </div>

      {detail.status === "loading" && <Loader label="Loading user..." />}

      {detail.status === "error" && (
        <ErrorState
          title="Could not load this user"
          message={detail.error}
          onRetry={detail.reload}
        />
      )}

      {detail.status === "ready" && person && (
        <>
          <div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {person.name}
            </h1>
            <div className="mt-3 flex flex-wrap gap-2">
              <RoleBadge role={person.role} />
              <AccountStatusBadge status={person.accountStatus} />
            </div>
          </div>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Account details
            </h2>
            <dl className="mt-2 divide-y divide-line">
              <InfoRow label="Email">{person.email}</InfoRow>
              <InfoRow label="Email verified">
                {person.isEmailVerified ? "Yes" : "No"}
              </InfoRow>
              <InfoRow label="Phone verified">
                {person.isPhoneVerified ? "Yes" : "No"}
              </InfoRow>
              <InfoRow label="Joined">{formatAdminDate(person.createdAt)}</InfoRow>
              <InfoRow label="Last updated">
                {formatAdminDate(person.updatedAt)}
              </InfoRow>
            </dl>
          </Card>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Account access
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

            {blockedReason ? (
              <p className="mt-3 text-sm text-ink-soft">{blockedReason}</p>
            ) : confirming ? (
              <div className="mt-3 rounded-xl border border-line bg-canvas p-4">
                <p className="text-sm text-ink">
                  {confirming === "suspended"
                    ? `Suspend ${person.name}? They will not be able to use the site until you reactivate them.`
                    : `Reactivate ${person.name}? They will be able to use the site again.`}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button
                    variant={confirming === "suspended" ? "danger" : "primary"}
                    loading={saving}
                    onClick={handleConfirm}
                  >
                    {confirming === "suspended"
                      ? "Yes, suspend"
                      : "Yes, reactivate"}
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
              <div className="mt-3">
                <p className="text-sm text-ink-soft">
                  {person.accountStatus === "suspended"
                    ? "This account is suspended."
                    : "This account is active."}
                </p>
                <div className="mt-4">
                  {person.accountStatus === "suspended" ? (
                    <Button onClick={() => setConfirming("active")}>
                      Reactivate account
                    </Button>
                  ) : (
                    <Button
                      variant="danger"
                      onClick={() => setConfirming("suspended")}
                    >
                      Suspend account
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

export default AdminUserDetails;