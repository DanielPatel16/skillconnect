// Shared helpers for the admin pages.

export const ROLE_LABELS = {
  customer: "Customer",
  provider: "Provider",
  admin: "Admin",
};

export const ACCOUNT_STATUS_LABELS = {
  active: "Active",
  suspended: "Suspended",
  deactivated: "Deactivated",
};

export const VERIFICATION_STATUS_LABELS = {
  not_submitted: "Not submitted",
  pending: "Waiting for review",
  approved: "Approved",
  rejected: "Rejected",
};

export const REVIEW_STATUS_LABELS = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  hidden: "Hidden",
};

export const REPORT_STATUS_LABELS = {
  pending: "New",
  under_review: "Under review",
  resolved: "Resolved",
  dismissed: "Dismissed",
};

export const REPORT_REASON_LABELS = {
  spam: "Spam",
  fake_profile: "Fake profile",
  inappropriate_content: "Inappropriate content",
  fraud: "Fraud",
  harassment: "Harassment",
  poor_service: "Poor service",
  other: "Other",
};

export const REPORT_TYPE_LABELS = {
  user: "Provider",
  service: "Service",
  review: "Review",
  portfolio: "Portfolio item",
};

export const CONTACT_STATUS_LABELS = {
  new: "New",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

// "2026-11-24T10:30:00.000Z" -> "24 Nov 2026"
export function formatAdminDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// "2026-11-24T10:30:00.000Z" -> "24 Nov 2026, 4:00 pm" (browser's own timezone)
export function formatAdminDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// { city: "Surat", state: "Gujarat" } -> "Surat, Gujarat"
export function formatAdminPlace(location) {
  if (!location) return "";
  return [location.city, location.state].filter(Boolean).join(", ");
}

// 4 -> "★★★★☆"
export function starsText(rating) {
  const value = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  return "★".repeat(value) + "☆".repeat(5 - value);
}