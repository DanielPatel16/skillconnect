const Booking = require("../models/Booking");
const ApiError = require("./ApiError");

const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

// Booking rules (change here if you want different limits)
const MIN_DURATION_MINUTES = 30;
const MAX_DURATION_MINUTES = 12 * 60;
const MIN_LEAD_MINUTES = 60; // booking must start at least 1 hour from now
const MAX_DAYS_AHEAD = 90;
const CANCEL_WINDOW_HOURS = 24; // customer cancel window for accepted bookings
const MAX_PENDING_PER_CUSTOMER = 10;
const DEFAULT_TIMEZONE = "Asia/Kolkata";

const PAYMENT_METHODS = ["cash", "bank_transfer", "upi", "other", "not_decided"];
const PAYMENT_STATUSES = ["not_recorded", "pending", "paid", "disputed"];

const isPlainObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isValidObjectId = (value) =>
  typeof value === "string" && OBJECT_ID_PATTERN.test(value);

const toMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

// ---------- Text helpers ----------

const parseRequiredText = (value, label, min, max) => {
  if (typeof value !== "string") {
    throw new ApiError(400, `${label} is required and must be text.`);
  }
  const text = value.trim();
  if (text.length < min || text.length > max) {
    throw new ApiError(400, `${label} must be ${min} to ${max} characters.`);
  }
  return text;
};

// Returns "" when the value is missing or empty
const parseOptionalText = (value, label, max) => {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new ApiError(400, `${label} must be text.`);
  }
  const text = value.trim();
  if (text.length > max) {
    throw new ApiError(400, `${label} cannot exceed ${max} characters.`);
  }
  return text;
};

// ---------- Date and time parsing ----------

// "YYYY-MM-DD" -> { dateString, date } where date is UTC midnight
const parseBookingDate = (value) => {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    throw new ApiError(400, "Date must be text in YYYY-MM-DD format.");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, `${value} is not a real date.`);
  }
  return { dateString: value, date };
};

const parseBookingTime = (value, label) => {
  if (typeof value !== "string" || !TIME_PATTERN.test(value)) {
    throw new ApiError(400, `${label} must use HH:mm format, for example 09:00.`);
  }
  return value;
};

const validateTimeRange = (startTime, endTime) => {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (start >= end) {
    throw new ApiError(400, "startTime must be before endTime.");
  }
  const duration = end - start;
  if (duration < MIN_DURATION_MINUTES) {
    throw new ApiError(400, `A booking must be at least ${MIN_DURATION_MINUTES} minutes long.`);
  }
  if (duration > MAX_DURATION_MINUTES) {
    throw new ApiError(400, `A booking cannot be longer than ${MAX_DURATION_MINUTES / 60} hours.`);
  }
};

// "2026-12-01" -> "tuesday"
const getWeekdayName = (dateString) => {
  const day = new Date(`${dateString}T00:00:00.000Z`).getUTCDay(); // 0 = Sunday
  return DAYS[(day + 6) % 7];
};

// ---------- Timezone conversion ----------

// How many milliseconds the timezone is ahead of UTC at a given moment
const getTimezoneOffsetMs = (utcDate, timeZone) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(utcDate);

  const v = {};
  parts.forEach((part) => {
    if (part.type !== "literal") v[part.type] = Number(part.value);
  });

  const asUtc = Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute, v.second);
  return asUtc - Math.floor(utcDate.getTime() / 1000) * 1000;
};

// "2026-12-01" + "09:00" in Asia/Kolkata -> the real moment (Date)
const zonedTimeToUtc = (dateString, time, timeZone = DEFAULT_TIMEZONE) => {
  const [year, month, day] = dateString.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);

  const guess = Date.UTC(year, month - 1, day, hours, minutes);
  const offset = getTimezoneOffsetMs(new Date(guess), timeZone);
  let result = guess - offset;

  // Second pass handles daylight-saving changes in other timezones
  const offsetAgain = getTimezoneOffsetMs(new Date(result), timeZone);
  if (offsetAgain !== offset) {
    result = guess - offsetAgain;
  }

  return new Date(result);
};

const bookingDateString = (booking) =>
  booking.requestedDate.toISOString().slice(0, 10);

// The real start and end moments of a saved booking
const getBookingStart = (booking, timeZone = DEFAULT_TIMEZONE) =>
  zonedTimeToUtc(bookingDateString(booking), booking.startTime, timeZone);

const getBookingEnd = (booking, timeZone = DEFAULT_TIMEZONE) =>
  zonedTimeToUtc(bookingDateString(booking), booking.endTime, timeZone);

// Checks the start moment is far enough ahead and not too far away
const validateBookingMoment = (startMoment) => {
  const now = Date.now();
  const earliest = now + MIN_LEAD_MINUTES * 60 * 1000;
  const latest = now + MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000;

  if (startMoment.getTime() < earliest) {
    throw new ApiError(
      400,
      `A booking must start at least ${MIN_LEAD_MINUTES} minutes from now.`
    );
  }
  if (startMoment.getTime() > latest) {
    throw new ApiError(400, `You can book up to ${MAX_DAYS_AHEAD} days ahead.`);
  }
};

// ---------- Availability checks ----------

// True when the time range fits completely inside one slot of that day
const isInsideSlots = (weeklySchedule, dayName, startTime, endTime) => {
  const entry = (weeklySchedule || []).find((item) => item.day === dayName);
  if (!entry || !entry.isAvailable) return false;

  const start = toMinutes(startTime);
  const end = toMinutes(endTime);

  return entry.timeSlots.some(
    (slot) => start >= toMinutes(slot.startTime) && end <= toMinutes(slot.endTime)
  );
};

const isDateBlocked = (blockedDates, dateString) =>
  (blockedDates || []).some(
    (date) => date.toISOString().slice(0, 10) === dateString
  );

// ---------- Overlap checks ----------

// Two ranges overlap only if each starts before the other ends.
// 10:00-11:00 and 11:00-12:00 do NOT overlap.
const rangesOverlap = (startA, endA, startB, endB) =>
  toMinutes(startA) < toMinutes(endB) && toMinutes(startB) < toMinutes(endA);

// Finds an accepted booking of this provider that overlaps the range
const findOverlappingAccepted = async ({
  providerId,
  date,
  startTime,
  endTime,
  excludeBookingId = null,
}) => {
  const filter = {
    provider: providerId,
    requestedDate: date,
    status: "accepted",
  };
  if (excludeBookingId) {
    filter._id = { $ne: excludeBookingId };
  }

  const sameDay = await Booking.find(filter).select("startTime endTime");

  return (
    sameDay.find((item) =>
      rangesOverlap(startTime, endTime, item.startTime, item.endTime)
    ) || null
  );
};

module.exports = {
  DAYS,
  CANCEL_WINDOW_HOURS,
  MAX_PENDING_PER_CUSTOMER,
  DEFAULT_TIMEZONE,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  isPlainObject,
  isValidObjectId,
  toMinutes,
  parseRequiredText,
  parseOptionalText,
  parseBookingDate,
  parseBookingTime,
  validateTimeRange,
  getWeekdayName,
  zonedTimeToUtc,
  getBookingStart,
  getBookingEnd,
  validateBookingMoment,
  isInsideSlots,
  isDateBlocked,
  rangesOverlap,
  findOverlappingAccepted,
};