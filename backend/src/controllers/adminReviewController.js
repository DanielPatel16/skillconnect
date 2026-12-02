const mongoose = require("mongoose");
const Review = require("../models/Review");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { recalculateProviderRating } = require("../utils/ratingUtils");

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const LIST_STATUSES = ["pending", "approved", "rejected", "hidden", "all"];
const MODERATE_STATUSES = ["approved", "rejected", "hidden"];

const readId = (value) => {
  if (typeof value !== "string" || !OBJECT_ID_PATTERN.test(value)) {
    throw new ApiError(400, "Invalid ID format.");
  }
  return new mongoose.Types.ObjectId(value);
};

// Admin view of a review (names only, no emails)
const formatAdminReview = (review) => ({
  id: review._id,
  bookingId: review.booking?._id || review.booking,
  serviceTitle: review.booking?.serviceTitle || "",
  customer: review.customer
    ? { id: review.customer._id, name: review.customer.name }
    : null,
  provider: review.provider?._id
    ? {
        id: review.provider._id,
        name: review.provider.user?.name || "",
      }
    : null,
  rating: review.rating,
  comment: review.comment,
  moderationStatus: review.moderationStatus,
  moderatedBy: review.moderatedBy ? review.moderatedBy.name : null,
  moderatedAt: review.moderatedAt,
  createdAt: review.createdAt,
  updatedAt: review.updatedAt,
});

// GET /api/admin/reviews?status=all|pending|approved|rejected|hidden&page=&limit=
const listReviews = asyncHandler(async (req, res) => {
  const status = req.query.status === undefined ? "all" : req.query.status;

  if (typeof status !== "string" || !LIST_STATUSES.includes(status)) {
    throw new ApiError(
      400,
      "status must be all, pending, approved, rejected or hidden."
    );
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

  const filter = status === "all" ? {} : { moderationStatus: status };

  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate({ path: "customer", select: "name" })
      .populate({ path: "booking", select: "serviceTitle" })
      .populate({
        path: "provider",
        select: "user",
        populate: { path: "user", select: "name" },
      })
      .populate({ path: "moderatedBy", select: "name" })
      .lean(),
    Review.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "Reviews fetched successfully.",
    data: {
      reviews: reviews.map(formatAdminReview),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
  });
});

// PATCH /api/admin/reviews/:id/moderate   body: { status }
const moderateReview = asyncHandler(async (req, res) => {
  const reviewId = readId(req.params.id);

  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "Request body must be a JSON object.");
  }

  const { status } = body;
  if (typeof status !== "string" || !MODERATE_STATUSES.includes(status)) {
    throw new ApiError(400, "status must be approved, rejected or hidden.");
  }

  // The filter stops a double click or a repeat of the same status
  const review = await Review.findOneAndUpdate(
    { _id: reviewId, moderationStatus: { $ne: status } },
    {
      $set: {
        moderationStatus: status,
        moderatedBy: req.user._id,
        moderatedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!review) {
    const exists = await Review.exists({ _id: reviewId });
    if (!exists) {
      throw new ApiError(404, "Review not found.");
    }
    throw new ApiError(409, `This review is already ${status}.`);
  }

  // Only approved reviews count, so the rating must be recalculated
  const rating = await recalculateProviderRating(review.provider);

  res.status(200).json({
    success: true,
    message: "Review moderated successfully.",
    data: {
      review: {
        id: review._id,
        moderationStatus: review.moderationStatus,
        moderatedAt: review.moderatedAt,
      },
      providerRating: rating,
    },
  });
});

module.exports = { listReviews, moderateReview };