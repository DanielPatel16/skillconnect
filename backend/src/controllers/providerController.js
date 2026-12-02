const ProviderProfile = require("../models/ProviderProfile");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const LOCATION_FIELDS = ["street", "city", "state", "postalCode", "country"];
const MAX_SKILLS = 20;
const MAX_SERVICE_AREAS = 10;

const readText = (value, label) => {
  if (typeof value !== "string") {
    throw new ApiError(400, `${label} must be text.`);
  }
  return value.trim();
};

const isPlainObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseSkills = (value) => {
  if (!Array.isArray(value)) {
    throw new ApiError(400, "Skills must be a list.");
  }
  if (value.length > MAX_SKILLS) {
    throw new ApiError(400, `You can add up to ${MAX_SKILLS} skills.`);
  }
  const cleaned = value.map((skill) => readText(skill, "Each skill")).filter(Boolean);
  if (cleaned.some((skill) => skill.length > 60)) {
    throw new ApiError(400, "Each skill cannot exceed 60 characters.");
  }
  return [...new Set(cleaned)];
};

const parseServiceAreas = (value) => {
  if (!Array.isArray(value)) {
    throw new ApiError(400, "Service areas must be a list.");
  }
  if (value.length > MAX_SERVICE_AREAS) {
    throw new ApiError(400, `You can add up to ${MAX_SERVICE_AREAS} service areas.`);
  }
  return value.map((area) => {
    if (!isPlainObject(area)) {
      throw new ApiError(400, "Each service area must be an object.");
    }
    const city = readText(area.city, "Service area city");
    if (!city || city.length > 80) {
      throw new ApiError(400, "Each service area needs a city (max 80 characters).");
    }
    return {
      city,
      state: area.state !== undefined ? readText(area.state, "Service area state") : "",
      country: area.country !== undefined ? readText(area.country, "Service area country") || "India" : "India",
    };
  });
};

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

const formatResponse = (user, profile) => ({
  user: {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  },
  profile,
});

// POST /api/providers/become  (customers only)
const becomeProvider = asyncHandler(async (req, res) => {
  // Create the profile first, then switch the role
  const profile = await getOrCreateProfile(req.user._id);

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { role: "provider" },
    { new: true, runValidators: true }
  );

  res.status(200).json({
    success: true,
    message: "Your account is now a provider account. Please complete your profile.",
    data: formatResponse(user, profile),
  });
});

// GET /api/providers/profile
const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await getOrCreateProfile(req.user._id);

  res.status(200).json({
    success: true,
    message: "Provider profile fetched successfully.",
    data: formatResponse(req.user, profile),
  });
});

// PUT /api/providers/profile
const updateMyProfile = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const updates = {};
  let user = req.user;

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

  if (body.bio !== undefined) {
    updates.bio = readText(body.bio, "Bio");
  }

  if (body.skills !== undefined) {
    updates.skills = parseSkills(body.skills);
  }

  if (body.experienceYears !== undefined) {
    const years = body.experienceYears;
    if (typeof years !== "number" || !Number.isFinite(years) || years < 0 || years > 60) {
      throw new ApiError(400, "Experience must be a number between 0 and 60.");
    }
    updates.experienceYears = years;
  }

  if (body.location !== undefined) {
    if (!isPlainObject(body.location)) {
      throw new ApiError(400, "Location must be an object.");
    }
    for (const field of LOCATION_FIELDS) {
      if (body.location[field] !== undefined) {
        updates[`location.${field}`] = readText(body.location[field], `Location ${field}`);
      }
    }
  }

  if (body.serviceAreas !== undefined) {
    updates.serviceAreas = parseServiceAreas(body.serviceAreas);
  }

  if (body.isAvailable !== undefined) {
    if (typeof body.isAvailable !== "boolean") {
      throw new ApiError(400, "isAvailable must be true or false.");
    }
    updates.isAvailable = body.isAvailable;
  }

  const hasProfileChanges = Object.keys(updates).length > 0;

  if (!hasProfileChanges && body.name === undefined) {
    throw new ApiError(400, "No valid fields to update.");
  }

  await getOrCreateProfile(req.user._id);

  let profile;
  if (hasProfileChanges) {
    profile = await ProviderProfile.findOneAndUpdate(
      { user: req.user._id },
      { $set: updates },
      { new: true, runValidators: true }
    );
  } else {
    profile = await ProviderProfile.findOne({ user: req.user._id });
  }

  res.status(200).json({
    success: true,
    message: "Provider profile updated successfully.",
    data: formatResponse(user, profile),
  });
});

module.exports = { becomeProvider, getMyProfile, updateMyProfile };