import { ACCOUNT_STATUS_LABELS, ROLE_LABELS } from "../../utils/adminUtils";

const BASE =
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium";

const ACCOUNT_CLASSES = {
  active: "border-success-600/20 bg-success-50 text-success-600",
  suspended: "border-danger-600/20 bg-danger-50 text-danger-600",
  deactivated: "border-line bg-stone-100 text-ink-soft",
};

export function RoleBadge({ role }) {
  return (
    <span className={`${BASE} border-line bg-surface text-ink-soft`}>
      {ROLE_LABELS[role] || role}
    </span>
  );
}

export function AccountStatusBadge({ status }) {
  return (
    <span
      className={`${BASE} ${
        ACCOUNT_CLASSES[status] || "border-line bg-stone-100 text-ink-soft"
      }`}
    >
      {ACCOUNT_STATUS_LABELS[status] || status}
    </span>
  );
}