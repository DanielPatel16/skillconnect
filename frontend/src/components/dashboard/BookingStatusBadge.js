import { STATUS_LABELS } from "../../utils/bookingUtils";

const STATUS_CLASSES = {
  pending: "bg-amber-50 text-amber-700",
  accepted: "bg-brand-50 text-brand-700",
  completed: "bg-success-50 text-success-600",
  rejected: "bg-danger-50 text-danger-600",
  cancelled: "bg-stone-100 text-ink-soft",
};

function BookingStatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
        STATUS_CLASSES[status] || "bg-stone-100 text-ink-soft"
      }`}
    >
      {STATUS_LABELS[status] || status}
    </span>
  );
}

export default BookingStatusBadge;