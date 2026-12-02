const CustomerProfile = require("../models/CustomerProfile");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const ADDRESS_FIELDS = ["street", "city", "state", "postalCode", "country"];
const PHONE_PATTERN = /^[0-9+\-\s()]{7,20}$/;

// Make sure a value is plain text (blocks objects/arrays sent by mistake or on purpose)
const readText = (value, label) => {
  if (typeof value !== "string") {
    throw new ApiError(400, `${label} must be text.`);
  }
  return value.trim();
};

// Find the customer's profile, or create an empty one on first use
const getOrCreateProfile = async (userId) => {
  let profile = await CustomerProfile.findOne({ user: userId });

  if (!profile) {
    try {
      profile = await CustomerProfile.create({ user: userId });
    } catch (error) {
      // Two requests at once: the other one already created it
      if (error.code === 11000) {
        profile = await CustomerProfile.findOne({ user: userId });
      } else {
        throw error;
      }
    }
  }

  return profile;
};

const formatResponse = (user, profile) => ({
  user: {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  },
  profile,
});

// GET /api/customers/profile
const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await getOrCreateProfile(req.user._id);

  res.status(200).json({
    success: true,
    message: "Profile fetched successfully.",
    data: formatResponse(req.user, profile),
  });
});

// PUT /api/customers/profile
const updateMyProfile = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const profileUpdates = {};
  let user = req.user;

  // Name lives on the User document
  if (body.name !== undefined) {
    const name = readText(body.name, "Name");
    if (name.length < 2 || name.length > 80) {
      throw new ApiError(400, "Name must be between 2 and 80 characters.");
    }
    user = await User.findByIdAndUpdate(
      req.user._id,
      { name },
      { new: true, runValidators: true }
    );
  }

  if (body.phone !== undefined) {
    const phone = readText(body.phone, "Phone");
    if (phone !== "" && !PHONE_PATTERN.test(phone)) {
      throw new ApiError(400, "Please enter a valid phone number.");
    }
    profileUpdates.phone = phone;
  }

  if (body.bio !== undefined) {
    profileUpdates.bio = readText(body.bio, "Bio");
  }

  if (body.address !== undefined) {
    if (typeof body.address !== "object" || body.address === null || Array.isArray(body.address)) {
      throw new ApiError(400, "Address must be an object.");
    }
    for (const field of ADDRESS_FIELDS) {
      if (body.address[field] !== undefined) {
        profileUpdates[`address.${field}`] = readText(body.address[field], `Address ${field}`);
      }
    }
  }

  const hasProfileChanges = Object.keys(profileUpdates).length > 0;

  if (!hasProfileChanges && body.name === undefined) {
    throw new ApiError(400, "No valid fields to update.");
  }

  await getOrCreateProfile(req.user._id);

  let profile;
  if (hasProfileChanges) {
    profile = await CustomerProfile.findOneAndUpdate(
      { user: req.user._id },
      { $set: profileUpdates },
      { new: true, runValidators: true }
    );
  } else {
    profile = await CustomerProfile.findOne({ user: req.user._id });
  }

  res.status(200).json({
    success: true,
    message: "Profile updated successfully.",
    data: formatResponse(user, profile),
  });
});

module.exports = { getMyProfile, updateMyProfile };