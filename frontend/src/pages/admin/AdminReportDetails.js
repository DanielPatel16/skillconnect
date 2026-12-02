import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import ActiveBadge from "../../components/admin/ActiveBadge";
import {
  ReportStatusBadge,
  ReviewStatusBadge,
} from "../../components/admin/ModerationBadges";
import useAsync from "../../hooks/useAsync";
import { getErrorMessage } from "../../services/api";
import {
  getAdminReportById,
  reviewAdminReport,
} from "../../services/adminService";
import {
  REPORT_REASON_LABELS,
  REPORT_TYPE_LABELS,
  formatAdminDate,
  starsText,
} from "../../utils/adminUtils";

const MAX_REMARKS = 1000;
const FINAL_STATUSES = ["resolved", "dismissed"];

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

// What was reported, in a few lines (the server describes it by type).
function ContentSummary({ content }) {
  if (!content) {
    return (
      <p className="mt-2 text-sm text-ink-soft">
        No details are available for this item.
      </p>
    );
  }

  if (content.available === false) {
    return (
      <p className="mt-2 text-sm text-ink-soft">
        This item no longer exists.
      </p>
    );
  }

  if (content.type === "service") {
    return (
      <dl className="mt-2 divide-y divide-line">
        <InfoRow label="Service">{content.title}</InfoRow>
        <InfoRow label="Status">
          <ActiveBadge active={content.isActive} />
        </InfoRow>
      </dl>
    );
  }

  if (content.type === "portfolio") {
    return (
      <dl className="mt-2 divide-y divide-line">
        <InfoRow label="Portfolio item">{content.title}</InfoRow>
        <InfoRow label="Status">
          <ActiveBadge
            active={content.isVisible}
            activeLabel="Visible"
            inactiveLabel="Hidden"
          />
        </InfoRow>
      </dl>
    );
  }

  if (content.type === "review") {
    return (
      <div className="mt-2 space-y-2">
        <p
          className="text-lg tracking-wider text-brand-600"
          aria-label={`${content.rating} out of 5 stars`}
        >
          {starsText(content.rating)}
        </p>
        <p className="whitespace-pre-wrap break-words text-sm text-ink-soft">
          {content.comment || "No comment was written."}
        </p>
        <ReviewStatusBadge status={content.moderationStatus} />
      </div>
    );
  }

  if (content.type === "user") {
    return (
      <dl className="mt-2 divide-y divide-line">
        <InfoRow label="Provider">{content.name}</InfoRow>
      </dl>
    );
  }

  return null;
}

function AdminReportDetails() {
  const { id } = useParams();

  const fetchReport = useCallback(() => getAdminReportById(id), [id]);
  const detail = useAsync(fetchReport);

  // After a decision, the updated report from the server is kept here.
  // It has no "reportedContent", so it is merged over the loaded report.
  const [override, setOverride] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [remarksError, setRemarksError] = useState("");
  const [confirming, setConfirming] = useState(null); // "resolved" | "dismissed" | null
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // A different report was opened: forget the old state.
  useEffect(() => {
    setOverride(null);
    setRemarks("");
    setRemarksError("");
    setConfirming(null);
    setActionError("");
    setSuccessMessage("");
  }, [id]);

  const item = detail.data ? { ...detail.data, ...(override || {}) } : null;

  const save = async (nextStatus) => {
    setSaving(true);
    setActionError("");
    setSuccessMessage("");

    try {
      const saved = await reviewAdminReport(id, nextStatus, remarks.trim());
      setOverride(saved);
      setSuccessMessage(
        nextStatus === "under_review"
          ? "Marked as under review."
          : nextStatus === "resolved"
            ? "The report was resolved."
            : "The report was dismissed."
      );
      setConfirming(null);
    } catch (error) {
      setActionError(getErrorMessage(error));
      setConfirming(null);
      // 409 = it changed in the meantime: load the latest version.
      if (error?.response?.status === 409) {
        setOverride(null);
        detail.reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAction = (nextStatus) => {
    setActionError("");
    setSuccessMessage("");

    if (FINAL_STATUSES.includes(nextStatus)) {
      if (remarks.trim().length < 3) {
        setRemarksError(
          "Please write at least 3 characters explaining your decision."
        );
        return;
      }
      setRemarksError("");
      setConfirming(nextStatus);
      return;
    }

    setRemarksError("");
    save(nextStatus);
  };

  const isFinal = item ? FINAL_STATUSES.includes(item.status) : false;
  const savedRemarks = item?.adminReview?.remarks || "";
  const reviewedAt = item?.adminReview?.reviewedAt;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/reports"
          className="text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          &larr; Back to reports
        </Link>
      </div>

      {detail.status === "loading" && <Loader label="Loading report..." />}

      {detail.status === "error" && (
        <ErrorState
          title="Could not load this report"
          message={detail.error}
          onRetry={detail.reload}
        />
      )}

      {detail.status === "ready" && item && (
        <>
          <div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {REPORT_REASON_LABELS[item.reason] || item.reason}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ReportStatusBadge status={item.status} />
              <span className="text-sm text-ink-muted">
                Reported {formatAdminDate(item.createdAt)}
              </span>
            </div>
          </div>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              The report
            </h2>
            <dl className="mt-2 divide-y divide-line">
              <InfoRow label="What was reported">
                {REPORT_TYPE_LABELS[item.contentType] || item.contentType}
              </InfoRow>
              <InfoRow label="Reason">
                {REPORT_REASON_LABELS[item.reason] || item.reason}
              </InfoRow>
              <InfoRow label="Reported by">{item.reporter?.name}</InfoRow>
              <InfoRow label="About">{item.reportedUser?.name}</InfoRow>
            </dl>

            <h3 className="mt-5 text-sm font-medium text-ink">
              What the reporter wrote
            </h3>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-soft">
              {item.description || "No description was written."}
            </p>
          </Card>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Reported item
            </h2>
            <ContentSummary content={item.reportedContent} />

            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              {item.contentType === "review" ? (
                <Link
                  to="/admin/reviews"
                  className="text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  Go to Reviews &rarr;
                </Link>
              ) : null}
              {item.reportedUser?.id ? (
                <Link
                  to={`/admin/users/${item.reportedUser.id}`}
                  className="text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  View {item.reportedUser.name}&apos;s account &rarr;
                </Link>
              ) : null}
            </div>
          </Card>

          <Card>
            <h2 className="font-heading text-base font-bold text-ink">
              Decision
            </h2>
            <p className="mt-2 text-sm text-ink-soft">
              A decision only records what you decided. It does not suspend a
              person or hide anything. Use the Users and Reviews pages for
              that.
            </p>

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

            {isFinal ? (
              <div className="mt-3 text-sm text-ink-soft">
                <p>
                  This report was <strong>{item.status}</strong>
                  {reviewedAt ? ` on ${formatAdminDate(reviewedAt)}` : ""}. A
                  decision cannot be changed.
                </p>
                {savedRemarks ? (
                  <div className="mt-3 rounded-xl border border-line bg-canvas p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                      Remarks
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-ink">
                      {savedRemarks}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mt-3 space-y-4">
                {item.status === "under_review" && savedRemarks ? (
                  <div className="rounded-xl border border-line bg-canvas p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                      Note saved so far
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink">
                      {savedRemarks}
                    </p>
                  </div>
                ) : null}

                <Input
                  label="Remarks"
                  name="remarks"
                  as="textarea"
                  value={remarks}
                  maxLength={MAX_REMARKS}
                  disabled={saving || Boolean(confirming)}
                  placeholder="Required (at least 3 characters) to resolve or dismiss."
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
                      {confirming === "resolved"
                        ? "Resolve this report? A decision cannot be changed afterwards."
                        : "Dismiss this report? A decision cannot be changed afterwards."}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Button
                        variant={confirming === "resolved" ? "primary" : "danger"}
                        loading={saving}
                        onClick={() => save(confirming)}
                      >
                        {confirming === "resolved"
                          ? "Yes, resolve"
                          : "Yes, dismiss"}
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
                    {item.status === "pending" && (
                      <Button
                        variant="secondary"
                        loading={saving}
                        onClick={() => handleAction("under_review")}
                      >
                        Mark as under review
                      </Button>
                    )}
                    <Button
                      disabled={saving}
                      onClick={() => handleAction("resolved")}
                    >
                      Resolve
                    </Button>
                    <Button
                      variant="danger"
                      disabled={saving}
                      onClick={() => handleAction("dismissed")}
                    >
                      Dismiss
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

export default AdminReportDetails;