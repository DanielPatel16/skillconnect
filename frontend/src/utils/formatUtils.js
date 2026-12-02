const rupee = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

// "₹500", "₹500 / hour", "From ₹500" or "Price on request"
export function formatPrice(service) {
  if (!service) return "";
  if (service.pricingType === "quote") return "Price on request";

  const amount = rupee.format(service.price || 0);
  if (service.pricingType === "hourly") return `${amount} / hour`;
  if (service.pricingType === "starting_from") return `From ${amount}`;
  return amount;
}

// "Priya Sharma" -> "PS"
export function getInitials(name) {
  if (!name || typeof name !== "string") return "?";
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase());
  return letters.join("") || "?";
}

// ("Mumbai", "Maharashtra") -> "Mumbai, Maharashtra"
export function formatLocation(city, state) {
  return [city, state].filter(Boolean).join(", ");
}

// A service area can be plain text or an object { city, state }
export function formatArea(area) {
  if (!area) return "";
  if (typeof area === "string") return area;
  return [area.city, area.state].filter(Boolean).join(", ");
}

// "14:30" -> "2:30 PM"
export function formatTime(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value || "");
  if (!match) return value || "";
  const hours = Number(match[1]);
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${match[2]} ${suffix}`;
}

// "2027-01-14" -> "Thu, 14 Jan 2027"
export function formatDateOnly(text) {
  const date = new Date(`${text}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return text || "";
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

// "2027-01-14" or a full ISO date -> "Jan 2027"
export function formatMonthYear(text) {
  if (!text) return "";
  const value = text.length === 10 ? `${text}T00:00:00.000Z` : text;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}