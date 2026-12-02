const ProviderProfile = require("../models/ProviderProfile");
const ProviderVerification = require("../models/ProviderVerification");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const LIST_STATUSES = ["pending", "approved", "rejected", "all"];

const providerPopulate = {
  path: "provider",
  select: "user skills experienceYears location verificationStatus",
  populate: { path: "user", select: "name email accountStatus" },
};

// GET /api/admin/verifications?status=pending&page=1&limit=20
const listVerifications = asyncHandler(async (req, res) => {
  const status = req.query.status === undefined ? "pending" : req.query.status;

  // Only accept a plain text value from the list above
  if (typeof status !== "string" || !LIST_STATUSES.includes(status)) {
    throw new ApiError(400, "Status must be pending, approved, rejected or all.");
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

  const filter = status === "all" ? {} : { status };

  const [verifications, total] = await Promise.all([
    ProviderVerification.find(filter)
      .populate(providerPopulate)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ProviderVerification.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "Verifications fetched successfully.",
    data: {
      verifications,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
  });
});

// GET /api/admin/verifications/:id
const getVerification = asyncHandler(async (req, res) => {
  const verification = await ProviderVerification.findById(req.params.id).populate(
    providerPopulate
  );

  if (!verification) {
    throw new ApiError(404, "Verification not found.");
  }

  res.status(200).json({
    success: true,
    message: "Verification fetched successfully.",
    data: { verification },
  });
});

// PATCH /api/admin/verifications/:id/review
const reviewVerification = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const { decision } = body;

  if (decision !== "approved" && decision !== "rejected") {
    throw new ApiError(400, "Decision must be approved or rejected.");
  }

  let remarks = "";
  if (body.remarks !== undefined) {
    if (typeof body.remarks !== "string") {
      throw new ApiError(400, "Remarks must be text.");
    }
    remarks = body.remarks.trim();
    if (remarks.length > 1000) {
      throw new ApiError(400, "Remarks cannot exceed 1000 characters.");
    }
  }

  if (decision === "rejected" && !remarks) {
    throw new ApiError(400, "Please give a reason (remarks) when rejecting.");
  }

  // Only a pending submission can be reviewed, and only once
  const verification = await ProviderVerification.findOneAndUpdate(
    { _id: req.params.id, status: "pending" },
    {
      $set: {
        status: decision,
        "adminReview.reviewedBy": req.user._id,
        "adminReview.reviewedAt": new Date(),
        "adminReview.remarks": remarks,
      },
    },
    { new: true, runValidators: true }
  );

  if (!verification) {
    const exists = await ProviderVerification.exists({ _id: req.params.id });
    if (!exists) {
      throw new ApiError(404, "Verification not found.");
    }
    throw new ApiError(409, "This verification has already been reviewed.");
  }

  // Keep the provider profile in step (approved -> verified)
  await ProviderProfile.updateOne(
    { _id: verification.provider },
    { $set: { verificationStatus: decision === "approved" ? "verified" : "rejected" } }
  );

  res.status(200).json({
    success: true,
    message: `Verification ${decision}.`,
    data: { verification },
  });
});

module.exports = { listVerifications, getVerification, reviewVerification };