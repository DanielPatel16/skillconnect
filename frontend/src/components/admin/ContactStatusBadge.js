import { CONTACT_STATUS_LABELS } from "../../utils/adminUtils";

const BASE =
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium";

const CLASSES = {
  new: "border-danger-600/20 bg-danger-50 text-danger-600",
  in_progress: "border-brand-200 bg-brand-50 text-brand-700",
  resolved: "border-success-600/20 bg-success-50 text-success-600",
  closed: "border-line bg-stone-100 text-ink-soft",
};

function ContactStatusBadge({ status }) {
  return (
    <span
      className={`${BASE} ${
        CLASSES[status] || "border-line bg-stone-100 text-ink-soft"
      }`}
    >
      {CONTACT_STATUS_LABELS[status] || status}
    </span>
  );
}

export default ContactStatusBadge;