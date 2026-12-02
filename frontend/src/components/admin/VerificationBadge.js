import { VERIFICATION_STATUS_LABELS } from "../../utils/adminUtils";

const BASE =
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium";

const CLASSES = {
  pending: "border-brand-200 bg-brand-50 text-brand-700",
  approved: "border-success-600/20 bg-success-50 text-success-600",
  rejected: "border-danger-600/20 bg-danger-50 text-danger-600",
  not_submitted: "border-line bg-stone-100 text-ink-soft",
};

function VerificationBadge({ status }) {
  return (
    <span
      className={`${BASE} ${
        CLASSES[status] || "border-line bg-stone-100 text-ink-soft"
      }`}
    >
      {VERIFICATION_STATUS_LABELS[status] || status}
    </span>
  );
}

export default VerificationBadge;