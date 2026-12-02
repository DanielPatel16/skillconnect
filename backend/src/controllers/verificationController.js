const ProviderProfile = require("../models/ProviderProfile");
const ProviderVerification = require("../models/ProviderVerification");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const PHONE_PATTERN = /^[0-9+\-\s()]{7,20}$/;

const readText = (value, label) => {
  if (typeof value !== "string") {
    throw new ApiError(400, `${label} must be text.`);
  }
  return value.trim();
};

// Find the provider's profile, or create an empty one if it is missing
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

// Hide internal fields (such as which admin reviewed it) from the provider
const formatVerification = (verification) => ({
  status: verification.status,
  submittedDetails: verification.submittedDetails,
  documents: verification.documents,
  remarks: verification.adminReview?.remarks || "",
  reviewedAt: verification.adminReview?.reviewedAt || null,
  submittedAt: verification.updatedAt,
});

// POST /api/providers/verification
const submitVerification = asyncHandler(async (req, res) => {
  const body = req.body || {};

  // fullName is required
  if (body.fullName === undefined) {
    throw new ApiError(400, "Full name is required.");
  }
  const fullName = readText(body.fullName, "Full name");
  if (fullName.length < 2 || fullName.length > 80) {
    throw new ApiError(400, "Full name must be between 2 and 80 characters.");
  }

  let businessName = "";
  if (body.businessName !== undefined) {
    businessName = readText(body.businessName, "Business name");
    if (businessName.length > 100) {
      throw new ApiError(400, "Business name cannot exceed 100 characters.");
    }
  }

  let phone = "";
  if (body.phone !== undefined) {
    phone = readText(body.phone, "Phone");
    if (phone !== "" && !PHONE_PATTERN.test(phone)) {
      throw new ApiError(400, "Please enter a valid phone number.");
    }
  }

  let address = "";
  if (body.address !== undefined) {
    address = readText(body.address, "Address");
    if (address.length > 300) {
      throw new ApiError(400, "Address cannot exceed 300 characters.");
    }
  }

  const profile = await getOrCreateProfile(req.user._id);

  const submittedDetails = { fullName, businessName, phone, address };

  // Resubmit: only allowed when nothing is submitted yet, or the last one was rejected
  let verification = await ProviderVerification.findOneAndUpdate(
    {
      provider: profile._id,
      status: { $in: ["not_submitted", "rejected"] },
    },
    {
      $set: {
        submittedDetails,
        status: "pending",
        adminReview: { reviewedBy: null, reviewedAt: null, remarks: "" },
      },
    },
    { new: true, runValidators: true }
  );

  if (!verification) {
    const existing = await ProviderVerification.findOne({ provider: profile._id });

    if (existing) {
      throw new ApiError(
        409,
        existing.status === "approved"
          ? "Your profile is already verified."
          : "Your verification is already pending review."
      );
    }

    // First submission
    try {
      verification = await ProviderVerification.create({
        provider: profile._id,
        submittedDetails,
        status: "pending",
      });
    } catch (error) {
      if (error.code === 11000) {
        throw new ApiError(409, "Your verification is already pending review.");
      }
      throw error;
    }
  }

  await ProviderProfile.updateOne(
    { _id: profile._id },
    { $set: { verificationStatus: "pending" } }
  );

  res.status(201).json({
    success: true,
    message: "Verification submitted. An admin will review it soon.",
    data: { verification: formatVerification(verification) },
  });
});

// GET /api/providers/verification
const getMyVerification = asyncHandler(async (req, res) => {
  const profile = await getOrCreateProfile(req.user._id);
  const verification = await ProviderVerification.findOne({ provider: profile._id });

  res.status(200).json({
    success: true,
    message: "Verification status fetched successfully.",
    data: {
      verification: verification
        ? formatVerification(verification)
        : { status: "not_submitted" },
    },
  });
});

module.exports = { submitVerification, getMyVerification };