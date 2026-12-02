export const STATUS_LABELS = {
  pending: "Pending",
  accepted: "Accepted",
  rejected: "Rejected",
  completed: "Completed",
  cancelled: "Cancelled",
};

// "2026-12-05" -> "Sat, 5 Dec 2026" (read as a plain calendar date, no timezone shift)
export function formatBookingDate(dateString) {
  if (!dateString) return "";
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Today as "YYYY-MM-DD" in the browser's own timezone
export function getTodayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// The price saved on the booking: { amount, currency, pricingType }
export function formatAgreedPrice(agreedPrice) {
  if (!agreedPrice) return "";
  if (agreedPrice.pricingType === "quote") return "Quote on request";

  let text;
  try {
    text = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: agreedPrice.currency || "INR",
      maximumFractionDigits: 0,
    }).format(agreedPrice.amount);
  } catch (error) {
    text = `${agreedPrice.amount} ${agreedPrice.currency || ""}`.trim();
  }

  return agreedPrice.pricingType === "hourly" ? `${text}/hr` : text;
}