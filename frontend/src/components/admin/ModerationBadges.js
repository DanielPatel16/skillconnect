import {
  REPORT_STATUS_LABELS,
  REVIEW_STATUS_LABELS,
} from "../../utils/adminUtils";

const BASE =
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium";
const NEUTRAL = "border-line bg-stone-100 text-ink-soft";

const REVIEW_CLASSES = {
  pending: "border-brand-200 bg-brand-50 text-brand-700",
  approved: "border-success-600/20 bg-success-50 text-success-600",
  rejected: "border-danger-600/20 bg-danger-50 text-danger-600",
  hidden: NEUTRAL,
};

const REPORT_CLASSES = {
  pending: "border-danger-600/20 bg-danger-50 text-danger-600",
  under_review: "border-brand-200 bg-brand-50 text-brand-700",
  resolved: "border-success-600/20 bg-success-50 text-success-600",
  dismissed: NEUTRAL,
};

export function ReviewStatusBadge({ status }) {
  return (
    <span className={`${BASE} ${REVIEW_CLASSES[status] || NEUTRAL}`}>
      {REVIEW_STATUS_LABELS[status] || status}
    </span>
  );
}

export function ReportStatusBadge({ status }) {
  return (
    <span className={`${BASE} ${REPORT_CLASSES[status] || NEUTRAL}`}>
      {REPORT_STATUS_LABELS[status] || status}
    </span>
  );
}