const Booking = require("../models/Booking");
const Service = require("../models/Service");
const Availability = require("../models/Availability");
const ProviderProfile = require("../models/ProviderProfile");
const CustomerProfile = require("../models/CustomerProfile");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const {
  DEFAULT_TIMEZONE,
  CANCEL_WINDOW_HOURS,
  MAX_PENDING_PER_CUSTOMER,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  isPlainObject,
  isValidObjectId,
  parseRequiredText,
  parseOptionalText,
  parseBookingDate,
  parseBookingTime,
  validateTimeRange,
  getWeekdayName,
  zonedTimeToUtc,
  getBookingStart,
  validateBookingMoment,
  isInsideSlots,
  isDateBlocked,
  findOverlappingAccepted,
} = require("../utils/bookingUtils");

const BOOKING_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "completed",
  "cancelled",
];
// The provider sees the customer's phone only in these statuses
const PHONE_VISIBLE_STATUSES = ["accepted", "completed"];
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

// ---------- Input parsing ----------

const parseLocation = (value) => {
  if (!isPlainObject(value)) {
    throw new ApiError(400, "Location is required and must be an object.");
  }
  return {
    address: parseRequiredText(value.address, "Address", 5, 300),
    city: parseOptionalText(value.city, "City", 80),
    state: parseOptionalText(value.state, "State", 80),
    postalCode: parseOptionalText(value.postalCode, "Postal code", 12),
  };
};

// The customer may suggest how they plan to pay. This is only a note.
const parsePaymentInput = (value) => {
  if (value === undefined || value === null) {
    return { method: "not_decided", note: "" };
  }
  if (!isPlainObject(value)) {
    throw new ApiError(400, "Payment must be an object.");
  }

  let method = "not_decided";
  if (value.method !== undefined) {
    if (typeof value.method !== "string" || !PAYMENT_METHODS.includes(value.method)) {
      throw new ApiError(400, `Payment method must be one of: ${PAYMENT_METHODS.join(", ")}.`);
    }
    method = value.method;
  }

  return { method, note: parseOptionalText(value.note, "Payment note", 500) };
};

const parsePositiveInt = (value, label, fallback, max) => {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d{1,6}$/.test(value) || Number(value) < 1) {
    throw new ApiError(400, `${label} must be a positive whole number.`);
  }
  return Math.min(Number(value), max);
};

const parseListQuery = (query) => {
  let status = null;
  if (query.status !== undefined) {
    if (typeof query.status !== "string" || !BOOKING_STATUSES.includes(query.status)) {
      throw new ApiError(400, `Status must be one of: ${BOOKING_STATUSES.join(", ")}.`);
    }
    status = query.status;
  }
  return {
    status,
    page: parsePositiveInt(query.page, "Page", 1, 100000),
    limit: parsePositiveInt(query.limit, "Limit", DEFAULT_LIMIT, MAX_LIMIT),
  };
};

// ---------- Output formatting ----------

// Loads the names we need for output (never emails or password data)
const withRelations = (query) =>
  query
    .populate({ path: "customer", select: "name" })
    .populate({
      path: "provider",
      select: "user location.city",
      populate: { path: "user", select: "name" },
    });

const fetchPhoneMap = async (bookings) => {
  const ids = bookings
    .filter((b) => PHONE_VISIBLE_STATUSES.includes(b.status) && b.customer)
    .map((b) => b.customer._id);

  if (ids.length === 0) return new Map();

  const profiles = await CustomerProfile.find({ user: { $in: ids } }).select(
    "user phone"
  );
  return new Map(profiles.map((p) => [String(p.user), p.phone]));
};

// viewer is "customer" or "provider"
const formatBooking = (booking, viewer, phoneMap = new Map()) => {
  const customerId = booking.customer ? String(booking.customer._id) : "";
  const cancelledBy = booking.cancellation && booking.cancellation.cancelledBy;

  let cancelledByRole = null;
  if (cancelledBy) {
    cancelledByRole = String(cancelledBy) === customerId ? "customer" : "provider";
  }

  const providerProfile = booking.provider;

  const data = {
    id: booking._id,
    status: booking.status,
    service: { id: booking.service, title: booking.serviceTitle },
    provider: {
      id: providerProfile ? providerProfile._id : null,
      name: providerProfile && providerProfile.user ? providerProfile.user.name : "",
      city:
        providerProfile && providerProfile.location
          ? providerProfile.location.city
          : "",
    },
    date: booking.requestedDate.toISOString().slice(0, 10),
    startTime: booking.startTime,
    endTime: booking.endTime,
    location: {
      address: booking.location.address,
      city: booking.location.city,
      state: booking.location.state,
      postalCode: booking.location.postalCode,
    },
    details: booking.details,
    agreedPrice: {
      amount: booking.agreedPrice.amount,
      currency: booking.agreedPrice.currency,
      pricingType: booking.agreedPrice.pricingType,
    },
    payment: {
      method: booking.payment.method,
      note: booking.payment.note,
      status: booking.payment.status,
    },
    rejectionReason: booking.rejectionReason,
    cancellation: {
      reason: booking.cancellation ? booking.cancellation.reason : "",
      cancelledAt: booking.cancellation ? booking.cancellation.cancelledAt : null,
      cancelledByRole,
    },
    respondedAt: booking.respondedAt,
    completedAt: booking.completedAt,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
  };

  // Only the provider sees customer details, and the phone only after acceptance
  if (viewer === "provider") {
    data.customer = { name: booking.customer ? booking.customer.name : "" };
    if (PHONE_VISIBLE_STATUSES.includes(booking.status)) {
      data.customer.phone = phoneMap.get(customerId) || "";
    }
  }

  return data;
};

const buildPagination = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

// ---------- Controllers ----------

// POST /api/bookings   (customer)
const createBooking = asyncHandler(async (req, res) => {
  const body = isPlainObject(req.body) ? req.body : {};

  // 1. Check the values the customer sent (no database needed yet)
  if (!isValidObjectId(body.serviceId)) {
    throw new ApiError(400, "serviceId is required and must be a valid id.");
  }
  const { dateString, date } = parseBookingDate(body.date);
  const startTime = parseBookingTime(body.startTime, "Start time");
  const endTime = parseBookingTime(body.endTime, "End time");
  validateTimeRange(startTime, endTime);
  const location = parseLocation(body.location);
  const details = parseOptionalText(body.details, "Details", 1500);
  const payment = parsePaymentInput(body.payment);

  // 2. The service must be publicly visible
  const service = await Service.findById(body.serviceId)
    .populate({ path: "category", select: "isActive" })
    .populate({
      path: "provider",
      select: "user isAvailable",
      populate: { path: "user", select: "accountStatus" },
    });

  if (
    !service ||
    !service.isActive ||
    !service.category ||
    !service.category.isActive ||
    !service.provider ||
    !service.provider.user ||
    service.provider.user.accountStatus !== "active"
  ) {
    throw new ApiError(404, "Service not found.");
  }

  if (!service.provider.isAvailable) {
    throw new ApiError(400, "This provider is not accepting bookings right now.");
  }

  const providerId = service.provider._id;

  // 3. Availability rules
  const availability = await Availability.findOne({ provider: providerId });
  if (!availability || availability.weeklySchedule.length === 0) {
    throw new ApiError(400, "This provider has not set their availability yet.");
  }

  const timezone = availability.timezone || DEFAULT_TIMEZONE;
  validateBookingMoment(zonedTimeToUtc(dateString, startTime, timezone));

  if (isDateBlocked(availability.blockedDates, dateString)) {
    throw new ApiError(400, "The provider is not available on this date.");
  }

  const dayName = getWeekdayName(dateString);
  if (!isInsideSlots(availability.weeklySchedule, dayName, startTime, endTime)) {
    throw new ApiError(
      400,
      "The selected time is outside the provider's available hours for that day."
    );
  }

  // 4. Conflicts with bookings that are already accepted
  const overlap = await findOverlappingAccepted({
    providerId,
    date,
    startTime,
    endTime,
  });
  if (overlap) {
    throw new ApiError(409, "This time is already booked. Please choose another time.");
  }

  // 5. Spam protection
  const pendingCount = await Booking.countDocuments({
    customer: req.user._id,
    status: "pending",
  });
  if (pendingCount >= MAX_PENDING_PER_CUSTOMER) {
    throw new ApiError(
      400,
      `You can have up to ${MAX_PENDING_PER_CUSTOMER} pending requests at the same time.`
    );
  }

  const duplicate = await Booking.findOne({
    customer: req.user._id,
    service: service._id,
    requestedDate: date,
    startTime,
    status: "pending",
  });
  if (duplicate) {
    throw new ApiError(409, "You already sent this request. Please wait for the provider.");
  }

  // 6. Save. customer, provider, price and status are decided by the server.
  const created = await Booking.create({
    customer: req.user._id,
    provider: providerId,
    service: service._id,
    serviceTitle: service.title,
    requestedDate: date,
    startTime,
    endTime,
    location,
    details,
    agreedPrice: {
      amount: service.pricingType === "quote" ? 0 : service.price,
      currency: service.currency,
      pricingType: service.pricingType,
    },
    status: "pending",
    payment: { method: payment.method, note: payment.note, status: "not_recorded" },
  });

  const booking = await withRelations(Booking.findById(created._id));

  res.status(201).json({
    success: true,
    message: "Booking request sent. Please wait for the provider to respond.",
    data: { booking: formatBooking(booking, "customer") },
  });
});

// GET /api/bookings/my   (customer)
const getMyBookings = asyncHandler(async (req, res) => {
  const { status, page, limit } = parseListQuery(req.query);

  const filter = { customer: req.user._id };
  if (status) filter.status = status;

  const [total, bookings] = await Promise.all([
    Booking.countDocuments(filter),
    withRelations(
      Booking.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ),
  ]);

  res.status(200).json({
    success: true,
    message: "Bookings fetched successfully.",
    data: {
      bookings: bookings.map((b) => formatBooking(b, "customer")),
      pagination: buildPagination(page, limit, total),
    },
  });
});

// GET /api/bookings/provider   (provider)
const getProviderBookings = asyncHandler(async (req, res) => {
  const { status, page, limit } = parseListQuery(req.query);

  const profile = await ProviderProfile.findOne({ user: req.user._id }).select("_id");

  if (!profile) {
    return res.status(200).json({
      success: true,
      message: "Bookings fetched successfully.",
      data: { bookings: [], pagination: buildPagination(page, limit, 0) },
    });
  }

  const filter = { provider: profile._id };
  if (status) filter.status = status;

  const [total, bookings] = await Promise.all([
    Booking.countDocuments(filter),
    withRelations(
      Booking.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ),
  ]);

  const phoneMap = await fetchPhoneMap(bookings);

  res.status(200).json({
    success: true,
    message: "Bookings fetched successfully.",
    data: {
      bookings: bookings.map((b) => formatBooking(b, "provider", phoneMap)),
      pagination: buildPagination(page, limit, total),
    },
  });
});

// GET /api/bookings/:id   (the booking's customer or provider only)
const getBookingById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    throw new ApiError(404, "Booking not found.");
  }

  const booking = await withRelations(Booking.findById(id));
  if (!booking) {
    throw new ApiError(404, "Booking not found.");
  }

  // Decide who is looking. Everyone else gets 404 so bookings stay private.
  let viewer = null;

  if (
    req.user.role === "customer" &&
    booking.customer &&
    String(booking.customer._id) === String(req.user._id)
  ) {
    viewer = "customer";
  } else if (req.user.role === "provider") {
    const profile = await ProviderProfile.findOne({ user: req.user._id }).select("_id");
    if (
      profile &&
      booking.provider &&
      String(booking.provider._id) === String(profile._id)
    ) {
      viewer = "provider";
    }
  }

  if (!viewer) {
    throw new ApiError(404, "Booking not found.");
  }

  const phoneMap = viewer === "provider" ? await fetchPhoneMap([booking]) : new Map();

  res.status(200).json({
    success: true,
    message: "Booking fetched successfully.",
    data: { booking: formatBooking(booking, viewer, phoneMap) },
  });
});

// ---------- Status actions ----------

const loadProviderBooking = async (req) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new ApiError(404, "Booking not found.");
  }

  const profile = await ProviderProfile.findOne({ user: req.user._id }).select("_id");
  if (!profile) {
    throw new ApiError(404, "Booking not found.");
  }

  // Booking of another provider gives the same 404
  const booking = await Booking.findOne({ _id: id, provider: profile._id });
  if (!booking) {
    throw new ApiError(404, "Booking not found.");
  }
  return booking;
};

const getProviderTimezone = async (providerId) => {
  const availability = await Availability.findOne({ provider: providerId }).select(
    "timezone"
  );
  return (availability && availability.timezone) || DEFAULT_TIMEZONE;
};

// Changes the booking only if it still has one of the expected statuses
const applyTransition = async (bookingId, allowedStatuses, changes) => {
  const updated = await Booking.findOneAndUpdate(
    { _id: bookingId, status: { $in: allowedStatuses } },
    { $set: changes },
    { new: true }
  );
  if (!updated) {
    throw new ApiError(409, "This booking was just changed. Please refresh and try again.");
  }
};

const sendBooking = async (res, bookingId, viewer, message) => {
  const booking = await withRelations(Booking.findById(bookingId));
  const phoneMap = viewer === "provider" ? await fetchPhoneMap([booking]) : new Map();

  res.status(200).json({
    success: true,
    message,
    data: { booking: formatBooking(booking, viewer, phoneMap) },
  });
};

// PATCH /api/bookings/:id/accept   (provider)
const acceptBooking = asyncHandler(async (req, res) => {
  const booking = await loadProviderBooking(req);

  if (booking.status !== "pending") {
    throw new ApiError(400, `Only pending bookings can be accepted. This booking is ${booking.status}.`);
  }

  const timezone = await getProviderTimezone(booking.provider);
  if (getBookingStart(booking, timezone) <= new Date()) {
    throw new ApiError(400, "The start time has already passed. Please reject this request.");
  }

  const overlap = await findOverlappingAccepted({
    providerId: booking.provider,
    date: booking.requestedDate,
    startTime: booking.startTime,
    endTime: booking.endTime,
    excludeBookingId: booking._id,
  });
  if (overlap) {
    throw new ApiError(409, "You already have an accepted booking at this time.");
  }

  await applyTransition(booking._id, ["pending"], {
    status: "accepted",
    respondedAt: new Date(),
  });

  await sendBooking(res, booking._id, "provider", "Booking accepted.");
});

// PATCH /api/bookings/:id/reject   (provider)  body: { reason }
const rejectBooking = asyncHandler(async (req, res) => {
  const body = isPlainObject(req.body) ? req.body : {};
  const reason = parseRequiredText(body.reason, "Reason", 3, 500);

  const booking = await loadProviderBooking(req);

  if (booking.status !== "pending") {
    throw new ApiError(400, `Only pending bookings can be rejected. This booking is ${booking.status}.`);
  }

  await applyTransition(booking._id, ["pending"], {
    status: "rejected",
    rejectionReason: reason,
    respondedAt: new Date(),
  });

  await sendBooking(res, booking._id, "provider", "Booking rejected.");
});

// PATCH /api/bookings/:id/cancel   (customer or provider)  body: { reason }
const cancelBooking = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new ApiError(404, "Booking not found.");
  }

  const body = isPlainObject(req.body) ? req.body : {};
  let booking = null;
  let viewer = null;

  if (req.user.role === "customer") {
    viewer = "customer";
    booking = await Booking.findOne({ _id: id, customer: req.user._id });
  } else {
    viewer = "provider";
    const profile = await ProviderProfile.findOne({ user: req.user._id }).select("_id");
    if (profile) {
      booking = await Booking.findOne({ _id: id, provider: profile._id });
    }
  }

  if (!booking) {
    throw new ApiError(404, "Booking not found.");
  }

  if (!["pending", "accepted"].includes(booking.status)) {
    throw new ApiError(400, `A ${booking.status} booking cannot be cancelled.`);
  }

  if (viewer === "provider" && booking.status === "pending") {
    throw new ApiError(400, "Use reject for a pending request.");
  }

  const reason =
    viewer === "provider"
      ? parseRequiredText(body.reason, "Reason", 3, 500)
      : parseOptionalText(body.reason, "Reason", 500);

  // Accepted bookings have time rules
  if (booking.status === "accepted") {
    const timezone = await getProviderTimezone(booking.provider);
    const start = getBookingStart(booking, timezone);
    const hoursLeft = (start.getTime() - Date.now()) / (60 * 60 * 1000);

    if (hoursLeft <= 0) {
      throw new ApiError(400, "This booking has already started and cannot be cancelled.");
    }
    if (viewer === "customer" && hoursLeft < CANCEL_WINDOW_HOURS) {
      throw new ApiError(
        400,
        `An accepted booking can only be cancelled at least ${CANCEL_WINDOW_HOURS} hours before it starts. Please contact the provider.`
      );
    }
  }

  await applyTransition(booking._id, [booking.status], {
    status: "cancelled",
    cancellation: {
      cancelledBy: req.user._id,
      reason,
      cancelledAt: new Date(),
    },
  });

  await sendBooking(res, booking._id, viewer, "Booking cancelled.");
});

// PATCH /api/bookings/:id/complete   (provider)
const completeBooking = asyncHandler(async (req, res) => {
  const booking = await loadProviderBooking(req);

  if (booking.status !== "accepted") {
    throw new ApiError(400, `Only accepted bookings can be completed. This booking is ${booking.status}.`);
  }

  const timezone = await getProviderTimezone(booking.provider);
  if (getBookingStart(booking, timezone) > new Date()) {
    throw new ApiError(400, "This booking has not started yet, so it cannot be completed.");
  }

  await applyTransition(booking._id, ["accepted"], {
    status: "completed",
    completedAt: new Date(),
  });

  await sendBooking(res, booking._id, "provider", "Booking marked as completed.");
});

// PATCH /api/bookings/:id/payment   (provider)  body: { method, note, status }
// This is only a note about the offline payment. No money moves through the site.
const updateBookingPayment = asyncHandler(async (req, res) => {
  const body = isPlainObject(req.body) ? req.body : {};
  const changes = {};

  if (body.method !== undefined) {
    if (typeof body.method !== "string" || !PAYMENT_METHODS.includes(body.method)) {
      throw new ApiError(400, `Payment method must be one of: ${PAYMENT_METHODS.join(", ")}.`);
    }
    changes["payment.method"] = body.method;
  }

  if (body.note !== undefined) {
    changes["payment.note"] = parseOptionalText(body.note, "Payment note", 500);
  }

  if (body.status !== undefined) {
    if (typeof body.status !== "string" || !PAYMENT_STATUSES.includes(body.status)) {
      throw new ApiError(400, `Payment status must be one of: ${PAYMENT_STATUSES.join(", ")}.`);
    }
    changes["payment.status"] = body.status;
  }

  if (Object.keys(changes).length === 0) {
    throw new ApiError(400, "No valid payment fields to update.");
  }

  const booking = await loadProviderBooking(req);

  if (!["accepted", "completed"].includes(booking.status)) {
    throw new ApiError(400, "Payment details can only be recorded for accepted or completed bookings.");
  }

  await applyTransition(booking._id, ["accepted", "completed"], changes);

  await sendBooking(res, booking._id, "provider", "Payment details updated.");
});

module.exports = {
  createBooking,
  getMyBookings,
  getProviderBookings,
  getBookingById,
  acceptBooking,
  rejectBooking,
  cancelBooking,
  completeBooking,
  updateBookingPayment,
};