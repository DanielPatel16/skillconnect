const mongoose = require("mongoose");
const Review = require("../models/Review");
const Booking = require("../models/Booking");
const ProviderProfile = require("../models/ProviderProfile");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { recalculateProviderRating } = require("../utils/ratingUtils");

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const MAX_COMMENT_LENGTH = 1000;

const readId = (value) => {
  if (typeof value !== "string" || !OBJECT_ID_PATTERN.test(value)) {
    throw new ApiError(400, "Invalid ID format.");
  }
  return new mongoose.Types.ObjectId(value);
};

const readBody = (req) => {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "Request body must be a JSON object.");
  }
  return body;
};

const readRating = (value) => {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 5) {
    throw new ApiError(400, "Rating must be a whole number from 1 to 5.");
  }
  return value;
};

const readComment = (value) => {
  if (typeof value !== "string") {
    throw new ApiError(400, "Comment must be text.");
  }
  const text = value.trim();
  if (text.length > MAX_COMMENT_LENGTH) {
    throw new ApiError(400, `Comment cannot exceed ${MAX_COMMENT_LENGTH} characters.`);
  }
  return text;
};

const readPaging = (query) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), 50);
  return { page, limit };
};

// Public reviews show "Priya S." instead of the full name
const maskName = (name) => {
  if (typeof name !== "string" || !name.trim()) return "Customer";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
};

// Review as seen by its own customer
const formatOwnReview = (review) => ({
  id: review._id,
  bookingId: review.booking?._id || review.booking,
  serviceTitle: review.booking?.serviceTitle || "",
  provider: review.provider?._id
    ? {
        id: review.provider._id,
        name: review.provider.user?.name || "",
        city: review.provider.location?.city || "",
      }
    : null,
  rating: review.rating,
  comment: review.comment,
  moderationStatus: review.moderationStatus,
  createdAt: review.createdAt,
  updatedAt: review.updatedAt,
});

// Review as seen by the public or by the provider (no emails, masked name)
const formatPublicReview = (review) => ({
  id: review._id,
  customerName: maskName(review.customer?.name),
  serviceTitle: review.booking?.serviceTitle || "",
  rating: review.rating,
  comment: review.comment,
  createdAt: review.createdAt,
});

const pagination = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

// Count of approved reviews per star (1 to 5)
const getBreakdown = async (providerId) => {
  const rows = await Review.aggregate([
    { $match: { provider: providerId, moderationStatus: "approved" } },
    { $group: { _id: "$rating", count: { $sum: 1 } } },
  ]);
  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  rows.forEach((row) => {
    breakdown[row._id] = row.count;
  });
  return breakdown;
};

// POST /api/reviews  (customer)
const createReview = asyncHandler(async (req, res) => {
  const body = readBody(req);
  const bookingId = readId(body.bookingId);
  const rating = readRating(body.rating);
  const comment = body.comment === undefined ? "" : readComment(body.comment);

  // Ownership failure returns 404 (does not reveal other people's bookings)
  const booking = await Booking.findOne({
    _id: bookingId,
    customer: req.user._id,
  });

  if (!booking) {
    throw new ApiError(404, "Booking not found.");
  }

  if (booking.status !== "completed") {
    throw new ApiError(409, "You can only review a completed booking.");
  }

  const existing = await Review.exists({ booking: booking._id });
  if (existing) {
    throw new ApiError(409, "You have already reviewed this booking.");
  }

  let review;
  try {
    review = await Review.create({
      booking: booking._id,
      customer: req.user._id, // from the logged-in user, never from the body
      provider: booking.provider, // from the booking, never from the body
      rating,
      comment,
      moderationStatus: "approved",
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, "You have already reviewed this booking.");
    }
    throw error;
  }

  await recalculateProviderRating(booking.provider);

  res.status(201).json({
    success: true,
    message: "Review submitted successfully.",
    data: {
      review: {
        id: review._id,
        bookingId: review.booking,
        serviceTitle: booking.serviceTitle || "",
        rating: review.rating,
        comment: review.comment,
        moderationStatus: review.moderationStatus,
        createdAt: review.createdAt,
      },
    },
  });
});

// PUT /api/reviews/:id  (customer, own review only)
const updateReview = asyncHandler(async (req, res) => {
  const reviewId = readId(req.params.id);
  const body = readBody(req);

  const changes = {};
  if (body.rating !== undefined) changes.rating = readRating(body.rating);
  if (body.comment !== undefined) changes.comment = readComment(body.comment);

  if (Object.keys(changes).length === 0) {
    throw new ApiError(400, "Send a rating or a comment to update.");
  }

  const current = await Review.findOne({
    _id: reviewId,
    customer: req.user._id,
  });

  if (!current) {
    throw new ApiError(404, "Review not found.");
  }

  // The guard in the filter stops edits to a review an admin has hidden or rejected
  const review = await Review.findOneAndUpdate(
    {
      _id: reviewId,
      customer: req.user._id,
      moderationStatus: { $in: ["pending", "approved"] },
    },
    { $set: changes },
    { new: true, runValidators: true }
  );

  if (!review) {
    throw new ApiError(409, "This review can no longer be edited.");
  }

  await recalculateProviderRating(review.provider);

  res.status(200).json({
    success: true,
    message: "Review updated successfully.",
    data: {
      review: {
        id: review._id,
        bookingId: review.booking,
        rating: review.rating,
        comment: review.comment,
        moderationStatus: review.moderationStatus,
        updatedAt: review.updatedAt,
      },
    },
  });
});

// GET /api/reviews/my  (customer)
const getMyReviews = asyncHandler(async (req, res) => {
  const { page, limit } = readPaging(req.query);
  const filter = { customer: req.user._id };

  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate({ path: "booking", select: "serviceTitle" })
      .populate({
        path: "provider",
        select: "user location.city",
        populate: { path: "user", select: "name" },
      })
      .lean(),
    Review.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "Reviews fetched successfully.",
    data: {
      reviews: reviews.map(formatOwnReview),
      pagination: pagination(page, limit, total),
    },
  });
});

// GET /api/reviews/received  (provider)
const getReceivedReviews = asyncHandler(async (req, res) => {
  const { page, limit } = readPaging(req.query);

  const profile = await ProviderProfile.findOne({ user: req.user._id }).lean();
  if (!profile) {
    throw new ApiError(404, "Provider profile not found.");
  }

  // Providers see approved reviews only (hidden or rejected ones are not shown)
  const filter = { provider: profile._id, moderationStatus: "approved" };

  const [reviews, total, breakdown] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate({ path: "customer", select: "name" })
      .populate({ path: "booking", select: "serviceTitle" })
      .lean(),
    Review.countDocuments(filter),
    getBreakdown(profile._id),
  ]);

  res.status(200).json({
    success: true,
    message: "Reviews fetched successfully.",
    data: {
      summary: {
        averageRating: profile.averageRating,
        totalReviews: profile.totalReviews,
        breakdown,
      },
      reviews: reviews.map(formatPublicReview),
      pagination: pagination(page, limit, total),
    },
  });
});

// GET /api/reviews/provider/:providerId  (public)
const getProviderReviews = asyncHandler(async (req, res) => {
  const providerId = readId(req.params.providerId);
  const { page, limit } = readPaging(req.query);

  const profile = await ProviderProfile.findById(providerId)
    .populate({ path: "user", select: "accountStatus role" })
    .lean();

  // Same 404 rule as availability and portfolio
  if (
    !profile ||
    !profile.user ||
    profile.user.accountStatus !== "active" ||
    profile.user.role !== "provider"
  ) {
    throw new ApiError(404, "Provider not found.");
  }

  const filter = { provider: providerId, moderationStatus: "approved" };

  const [reviews, total, breakdown] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate({ path: "customer", select: "name" })
      .populate({ path: "booking", select: "serviceTitle" })
      .lean(),
    Review.countDocuments(filter),
    getBreakdown(providerId),
  ]);

  res.status(200).json({
    success: true,
    message: "Reviews fetched successfully.",
    data: {
      summary: {
        averageRating: profile.averageRating,
        totalReviews: profile.totalReviews,
        breakdown,
      },
      reviews: reviews.map(formatPublicReview),
      pagination: pagination(page, limit, total),
    },
  });
});

module.exports = {
  createReview,
  updateReview,
  getMyReviews,
  getReceivedReviews,
  getProviderReviews,
};