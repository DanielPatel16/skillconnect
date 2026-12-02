const Booking = require("../models/Booking");

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
const STATUS_VALUES = ["pending", "accepted", "rejected", "completed", "cancelled"];

const sendError = (res, statusCode, message) => {
  return res.status(statusCode).json({ success: false, message });
};

const parsePositiveInt = (value, fallback, max) => {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const number = parseInt(value, 10);
  if (number < 1) return null;
  return Math.min(number, max);
};

const populateBooking = (query) =>
  query
    .populate({ path: "customer", select: "name" })
    .populate({
      path: "provider",
      select: "user location.city",
      populate: { path: "user", select: "name" },
    });

const formatBooking = (booking, { detail = false } = {}) => {
  const customer = booking.customer || null;
  const provider = booking.provider || null;

  const output = {
    id: booking._id,
    status: booking.status,
    date: booking.requestedDate
      ? new Date(booking.requestedDate).toISOString().slice(0, 10)
      : null,
    startTime: booking.startTime,
    endTime: booking.endTime,
    service: {
      id: booking.service,
      title: booking.serviceTitle || "",
    },
    customer: customer ? { id: customer._id, name: customer.name } : null,
    provider: provider
      ? {
          id: provider._id,
          name: provider.user ? provider.user.name : null,
          city: provider.location ? provider.location.city || "" : "",
        }
      : null,
    agreedPrice: booking.agreedPrice,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
  };

  if (detail) {
    output.location = booking.location;
    output.details = booking.details || "";
    output.payment = booking.payment;
    output.rejectionReason = booking.rejectionReason || "";
    output.respondedAt = booking.respondedAt || null;
    output.completedAt = booking.completedAt || null;

    const cancelledBy = booking.cancellation && booking.cancellation.cancelledBy;
    let cancelledByRole = null;

    if (cancelledBy) {
      cancelledByRole =
        customer && String(cancelledBy) === String(customer._id)
          ? "customer"
          : "provider";
    }

    output.cancellation = {
      reason: booking.cancellation ? booking.cancellation.reason || "" : "",
      cancelledAt: booking.cancellation ? booking.cancellation.cancelledAt || null : null,
      cancelledByRole,
    };
  }

  return output;
};

// GET /api/admin/bookings
const listBookings = async (req, res, next) => {
  try {
    const statusQuery = req.query.status === undefined ? "all" : req.query.status;

    if (
      typeof statusQuery !== "string" ||
      (statusQuery !== "all" && !STATUS_VALUES.includes(statusQuery))
    ) {
      return sendError(
        res,
        400,
        "Status must be one of: all, pending, accepted, rejected, completed, cancelled"
      );
    }

    const page = parsePositiveInt(req.query.page, 1, 100000);
    const limit = parsePositiveInt(req.query.limit, 10, 50);

    if (page === null || limit === null) {
      return sendError(res, 400, "Page and limit must be positive whole numbers");
    }

    const filter = statusQuery === "all" ? {} : { status: statusQuery };

    const [bookings, total] = await Promise.all([
      populateBooking(
        Booking.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      ).lean(),
      Booking.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        bookings: bookings.map((booking) => formatBooking(booking)),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/admin/bookings/:id
const getBooking = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!OBJECT_ID_REGEX.test(id)) {
      return sendError(res, 404, "Booking not found");
    }

    const booking = await populateBooking(Booking.findById(id)).lean();

    if (!booking) {
      return sendError(res, 404, "Booking not found");
    }

    return res.status(200).json({
      success: true,
      data: { booking: formatBooking(booking, { detail: true }) },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { listBookings, getBooking };