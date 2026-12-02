const User = require("../models/User");
const ProviderProfile = require("../models/ProviderProfile");
const Service = require("../models/Service");
const Booking = require("../models/Booking");
const Review = require("../models/Review");
const Report = require("../models/Report");
const ContactMessage = require("../models/ContactMessage");

const ROLES = ["customer", "provider", "admin"];
const ACCOUNT_STATUSES = ["active", "suspended", "deactivated"];
const VERIFICATION_STATUSES = ["not_submitted", "pending", "verified", "rejected"];
const BOOKING_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
];
const REVIEW_STATUSES = ["pending", "approved", "rejected", "hidden"];
const REPORT_STATUSES = ["pending", "under_review", "resolved", "dismissed"];
const CONTACT_STATUSES = ["new", "in_progress", "resolved", "closed"];

// Counts documents grouped by one field.
// Every allowed value appears in the result, with 0 when there are none.
const countBy = async (Model, field, allowedValues) => {
  const rows = await Model.aggregate([
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
  ]);

  const result = {};
  allowedValues.forEach((value) => {
    result[value] = 0;
  });

  rows.forEach((row) => {
    if (row._id in result) {
      result[row._id] = row.count;
    }
  });

  return result;
};

const sumValues = (counts) =>
  Object.values(counts).reduce((total, value) => total + value, 0);

// GET /api/admin/analytics
const getAnalytics = async (req, res, next) => {
  try {
    const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      usersByRole,
      usersByAccountStatus,
      providersByVerification,
      serviceTotal,
      serviceActive,
      bookingsByStatus,
      bookingsLast30Days,
      reviewsByStatus,
      ratingRows,
      reportsByStatus,
      contactByStatus,
    ] = await Promise.all([
      countBy(User, "role", ROLES),
      countBy(User, "accountStatus", ACCOUNT_STATUSES),
      countBy(ProviderProfile, "verificationStatus", VERIFICATION_STATUSES),
      Service.countDocuments({}),
      Service.countDocuments({ isActive: true }),
      countBy(Booking, "status", BOOKING_STATUSES),
      Booking.countDocuments({ createdAt: { $gte: last30Days } }),
      countBy(Review, "moderationStatus", REVIEW_STATUSES),
      Review.aggregate([
        { $match: { moderationStatus: "approved" } },
        { $group: { _id: null, average: { $avg: "$rating" } } },
      ]),
      countBy(Report, "status", REPORT_STATUSES),
      countBy(ContactMessage, "status", CONTACT_STATUSES),
    ]);

    const averageRating =
      ratingRows.length > 0 ? Math.round(ratingRows[0].average * 10) / 10 : 0;

    return res.status(200).json({
      success: true,
      data: {
        users: {
          total: sumValues(usersByRole),
          byRole: usersByRole,
          byAccountStatus: usersByAccountStatus,
        },
        providers: {
          total: sumValues(providersByVerification),
          byVerificationStatus: providersByVerification,
        },
        services: {
          total: serviceTotal,
          active: serviceActive,
        },
        bookings: {
          total: sumValues(bookingsByStatus),
          byStatus: bookingsByStatus,
          createdLast30Days: bookingsLast30Days,
        },
        reviews: {
          total: sumValues(reviewsByStatus),
          byModerationStatus: reviewsByStatus,
          averageApprovedRating: averageRating,
        },
        reports: {
          total: sumValues(reportsByStatus),
          byStatus: reportsByStatus,
        },
        contactMessages: {
          total: sumValues(contactByStatus),
          byStatus: contactByStatus,
        },
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getAnalytics };