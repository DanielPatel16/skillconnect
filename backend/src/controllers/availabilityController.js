const Availability = require("../models/Availability");
const ProviderProfile = require("../models/ProviderProfile");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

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
const MAX_SLOTS_PER_DAY = 6;
const MAX_BLOCKED_DATES = 100;
const DEFAULT_TIMEZONE = "Asia/Kolkata";

const isPlainObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const toMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const parseDay = (value) => {
  const day = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!DAYS.includes(day)) {
    throw new ApiError(400, "Day must be monday, tuesday, wednesday, thursday, friday, saturday or sunday.");
  }
  return day;
};

// Checks the time slots of one day: format, start before end, no overlap
const parseTimeSlots = (value, day) => {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ApiError(400, `${day} needs at least one time slot, or set isAvailable to false.`);
  }
  if (value.length > MAX_SLOTS_PER_DAY) {
    throw new ApiError(400, `${day} can have up to ${MAX_SLOTS_PER_DAY} time slots.`);
  }

  const slots = value.map((slot) => {
    if (!isPlainObject(slot)) {
      throw new ApiError(400, `Each time slot for ${day} must be an object.`);
    }
    const { startTime, endTime } = slot;
    if (
      typeof startTime !== "string" ||
      typeof endTime !== "string" ||
      !TIME_PATTERN.test(startTime) ||
      !TIME_PATTERN.test(endTime)
    ) {
      throw new ApiError(400, `Time slots for ${day} must use HH:mm format, for example 09:00.`);
    }
    if (toMinutes(startTime) >= toMinutes(endTime)) {
      throw new ApiError(400, `On ${day}, startTime must be before endTime.`);
    }
    return { startTime, endTime };
  });

  slots.sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));

  for (let i = 1; i < slots.length; i += 1) {
    if (toMinutes(slots[i].startTime) < toMinutes(slots[i - 1].endTime)) {
      throw new ApiError(400, `Time slots on ${day} cannot overlap.`);
    }
  }

  return slots;
};

const parseWeeklySchedule = (value) => {
  if (!Array.isArray(value)) {
    throw new ApiError(400, "Weekly schedule must be a list.");
  }
  if (value.length > 7) {
    throw new ApiError(400, "Weekly schedule can have at most 7 days.");
  }

  const seen = new Set();

  const days = value.map((item) => {
    if (!isPlainObject(item)) {
      throw new ApiError(400, "Each weekly schedule entry must be an object.");
    }

    const day = parseDay(item.day);
    if (seen.has(day)) {
      throw new ApiError(400, `${day} is repeated in the schedule.`);
    }
    seen.add(day);

    let isAvailable = true;
    if (item.isAvailable !== undefined) {
      if (typeof item.isAvailable !== "boolean") {
        throw new ApiError(400, "isAvailable must be true or false.");
      }
      isAvailable = item.isAvailable;
    }

    // A day that is off is always saved with no time slots
    if (!isAvailable) {
      return { day, isAvailable: false, timeSlots: [] };
    }

    return { day, isAvailable: true, timeSlots: parseTimeSlots(item.timeSlots, day) };
  });

  days.sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day));
  return days;
};

// Blocked dates are sent as "YYYY-MM-DD" text and stored as UTC midnight
const parseBlockedDates = (value) => {
  if (!Array.isArray(value)) {
    throw new ApiError(400, "Blocked dates must be a list.");
  }
  if (value.length > MAX_BLOCKED_DATES) {
    throw new ApiError(400, `You can block up to ${MAX_BLOCKED_DATES} dates.`);
  }

  const unique = new Set();

  value.forEach((item) => {
    if (typeof item !== "string" || !DATE_PATTERN.test(item)) {
      throw new ApiError(400, "Each blocked date must be text in YYYY-MM-DD format.");
    }
    const date = new Date(`${item}T00:00:00.000Z`);
    // Rejects impossible dates such as 2027-02-30
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== item) {
      throw new ApiError(400, `${item} is not a real date.`);
    }
    unique.add(item);
  });

  return [...unique].sort().map((item) => new Date(`${item}T00:00:00.000Z`));
};

const parseTimezone = (value) => {
  if (typeof value !== "string" || value.trim().length === 0 || value.trim().length > 64) {
    throw new ApiError(400, "Timezone must be text, for example Asia/Kolkata.");
  }
  const timezone = value.trim();
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
  } catch (error) {
    throw new ApiError(400, "Timezone is not valid. Example: Asia/Kolkata.");
  }
  return timezone;
};

// Same helper idea as serviceController: find the profile or create an empty one
const getOrCreateProfile = async (userId) => {
  let profile = await ProviderProfile.findOne({ user: userId });

  if (!profile) {
    try {
      profile = await ProviderProfile.create({ user: userId });
    } catch (error) {
      if (error.code === 11000) {
        profile = await ProviderProfile.findOne({ user: userId });
      } else {
        throw error;
      }
    }
  }

  return profile;
};

const formatDate = (date) => date.toISOString().slice(0, 10);

// Clean output: no provider id, no database internals
const formatAvailability = (availability, onlyUpcomingDates = false) => {
  if (!availability) {
    return { weeklySchedule: [], blockedDates: [], timezone: DEFAULT_TIMEZONE };
  }

  // Start from yesterday (UTC) so a date is never hidden too early in India
  const cutoff = new Date();
  cutoff.setUTCHours(0, 0, 0, 0);
  cutoff.setUTCDate(cutoff.getUTCDate() - 1);

  const blockedDates = availability.blockedDates
    .filter((date) => !onlyUpcomingDates || date >= cutoff)
    .map(formatDate);

  return {
    weeklySchedule: availability.weeklySchedule.map((entry) => ({
      day: entry.day,
      isAvailable: entry.isAvailable,
      timeSlots: entry.timeSlots.map((slot) => ({
        startTime: slot.startTime,
        endTime: slot.endTime,
      })),
    })),
    blockedDates,
    timezone: availability.timezone,
  };
};

// GET /api/providers/availability
const getMyAvailability = asyncHandler(async (req, res) => {
  const profile = await getOrCreateProfile(req.user._id);
  const availability = await Availability.findOne({ provider: profile._id });

  res.status(200).json({
    success: true,
    message: "Availability fetched successfully.",
    data: { availability: formatAvailability(availability) },
  });
});

// PUT /api/providers/availability
// Only the fields you send are replaced. weeklySchedule replaces the whole week.
const updateMyAvailability = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const updates = {};

  if (body.weeklySchedule !== undefined) {
    updates.weeklySchedule = parseWeeklySchedule(body.weeklySchedule);
  }
  if (body.blockedDates !== undefined) {
    updates.blockedDates = parseBlockedDates(body.blockedDates);
  }
  if (body.timezone !== undefined) {
    updates.timezone = parseTimezone(body.timezone);
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, "No valid fields to update.");
  }

  const profile = await getOrCreateProfile(req.user._id);

  // provider always comes from the logged-in user, never from the request body
  const availability = await Availability.findOneAndUpdate(
    { provider: profile._id },
    { $set: updates },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );

  res.status(200).json({
    success: true,
    message: "Availability updated successfully.",
    data: { availability: formatAvailability(availability) },
  });
});

// GET /api/availability/provider/:providerId  (public)
const getProviderAvailability = asyncHandler(async (req, res) => {
  const { providerId } = req.params;

  if (!OBJECT_ID_PATTERN.test(providerId)) {
    throw new ApiError(404, "Provider not found.");
  }

  const profile = await ProviderProfile.findById(providerId).populate({
    path: "user",
    select: "accountStatus",
  });

  if (!profile || !profile.user || profile.user.accountStatus !== "active") {
    throw new ApiError(404, "Provider not found.");
  }

  const availability = await Availability.findOne({ provider: profile._id });

  res.status(200).json({
    success: true,
    message: "Availability fetched successfully.",
    data: {
      availability: {
        ...formatAvailability(availability, true),
        isAvailable: profile.isAvailable,
      },
    },
  });
});

module.exports = {
  getMyAvailability,
  updateMyAvailability,
  getProviderAvailability,
};