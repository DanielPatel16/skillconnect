const Service = require("../models/Service");
const Category = require("../models/Category");
const ProviderProfile = require("../models/ProviderProfile");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const PRICING_TYPES = ["fixed", "hourly", "starting_from", "quote"];
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const MAX_SERVICES_PER_PROVIDER = 25;
const MAX_PRICE = 10000000;
const MAX_AREAS = 10;

const readText = (value, label) => {
  if (typeof value !== "string") {
    throw new ApiError(400, `${label} must be text.`);
  }
  return value.trim();
};

const parseTitle = (value) => {
  const title = readText(value, "Title");
  if (title.length < 3 || title.length > 120) {
    throw new ApiError(400, "Title must be between 3 and 120 characters.");
  }
  return title;
};

const parseDescription = (value) => {
  const description = readText(value, "Description");
  if (description.length < 20 || description.length > 2000) {
    throw new ApiError(400, "Description must be between 20 and 2000 characters.");
  }
  return description;
};

const parsePricingType = (value) => {
  if (typeof value !== "string" || !PRICING_TYPES.includes(value)) {
    throw new ApiError(400, "Pricing type must be fixed, hourly, starting_from or quote.");
  }
  return value;
};

const parsePrice = (value) => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > MAX_PRICE) {
    throw new ApiError(400, `Price must be a number between 0 and ${MAX_PRICE}.`);
  }
  return value;
};

const parseServiceAreas = (value) => {
  if (!Array.isArray(value)) {
    throw new ApiError(400, "Service areas must be a list.");
  }
  if (value.length > MAX_AREAS) {
    throw new ApiError(400, `You can add up to ${MAX_AREAS} service areas.`);
  }
  const cleaned = value.map((area) => readText(area, "Each service area")).filter(Boolean);
  if (cleaned.some((area) => area.length > 80)) {
    throw new ApiError(400, "Each service area cannot exceed 80 characters.");
  }
  return [...new Set(cleaned)];
};

// The category must be a real, active category
const parseCategoryId = async (value) => {
  if (typeof value !== "string" || !OBJECT_ID_PATTERN.test(value)) {
    throw new ApiError(400, "Please choose a valid category.");
  }
  const exists = await Category.exists({ _id: value, isActive: true });
  if (!exists) {
    throw new ApiError(400, "Category not found or not active.");
  }
  return value;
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

const categoryPopulate = { path: "category", select: "name slug" };

// GET /api/providers/services
const listMyServices = asyncHandler(async (req, res) => {
  const profile = await getOrCreateProfile(req.user._id);

  const services = await Service.find({ provider: profile._id })
    .populate(categoryPopulate)
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    message: "Services fetched successfully.",
    data: { services },
  });
});

// POST /api/providers/services
const createService = asyncHandler(async (req, res) => {
  const body = req.body || {};

  for (const field of ["category", "title", "description"]) {
    if (body[field] === undefined) {
      throw new ApiError(400, `${field} is required.`);
    }
  }

  const category = await parseCategoryId(body.category);
  const title = parseTitle(body.title);
  const description = parseDescription(body.description);
  const pricingType = body.pricingType !== undefined ? parsePricingType(body.pricingType) : "fixed";

  let price = 0;
  if (pricingType !== "quote") {
    if (body.price === undefined) {
      throw new ApiError(400, "Price is required for this pricing type.");
    }
    price = parsePrice(body.price);
    if (price <= 0) {
      throw new ApiError(400, "Price must be greater than 0 for this pricing type.");
    }
  }

  const serviceAreas = body.serviceAreas !== undefined ? parseServiceAreas(body.serviceAreas) : [];

  const profile = await getOrCreateProfile(req.user._id);

  const count = await Service.countDocuments({ provider: profile._id });
  if (count >= MAX_SERVICES_PER_PROVIDER) {
    throw new ApiError(400, `You can have up to ${MAX_SERVICES_PER_PROVIDER} services.`);
  }

  const service = await Service.create({
    provider: profile._id,
    category,
    title,
    description,
    pricingType,
    price,
    serviceAreas,
  });

  await service.populate(categoryPopulate);

  res.status(201).json({
    success: true,
    message: "Service created successfully.",
    data: { service },
  });
});

// GET /api/providers/services/:id
const getMyService = asyncHandler(async (req, res) => {
  const profile = await getOrCreateProfile(req.user._id);

  const service = await Service.findOne({ _id: req.params.id, provider: profile._id }).populate(
    categoryPopulate
  );

  if (!service) {
    throw new ApiError(404, "Service not found.");
  }

  res.status(200).json({
    success: true,
    message: "Service fetched successfully.",
    data: { service },
  });
});

// PUT /api/providers/services/:id
const updateService = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const profile = await getOrCreateProfile(req.user._id);

  // Ownership: the service must belong to this provider
  const service = await Service.findOne({ _id: req.params.id, provider: profile._id });

  if (!service) {
    throw new ApiError(404, "Service not found.");
  }

  let changed = false;

  if (body.category !== undefined) {
    service.category = await parseCategoryId(body.category);
    changed = true;
  }
  if (body.title !== undefined) {
    service.title = parseTitle(body.title);
    changed = true;
  }
  if (body.description !== undefined) {
    service.description = parseDescription(body.description);
    changed = true;
  }
  if (body.pricingType !== undefined) {
    service.pricingType = parsePricingType(body.pricingType);
    changed = true;
  }
  if (body.price !== undefined) {
    service.price = parsePrice(body.price);
    changed = true;
  }
  if (body.serviceAreas !== undefined) {
    service.serviceAreas = parseServiceAreas(body.serviceAreas);
    changed = true;
  }

  if (!changed) {
    throw new ApiError(400, "No valid fields to update.");
  }

  // Check the final combination of pricing type and price
  if (service.pricingType === "quote") {
    service.price = 0;
  } else if (!(service.price > 0)) {
    throw new ApiError(400, "Price must be greater than 0 for this pricing type.");
  }

  await service.save();
  await service.populate(categoryPopulate);

  res.status(200).json({
    success: true,
    message: "Service updated successfully.",
    data: { service },
  });
});

// PATCH /api/providers/services/:id/status
const setServiceStatus = asyncHandler(async (req, res) => {
  const body = req.body || {};

  if (typeof body.isActive !== "boolean") {
    throw new ApiError(400, "isActive must be true or false.");
  }

  const profile = await getOrCreateProfile(req.user._id);

  const service = await Service.findOneAndUpdate(
    { _id: req.params.id, provider: profile._id },
    { $set: { isActive: body.isActive } },
    { new: true, runValidators: true }
  ).populate(categoryPopulate);

  if (!service) {
    throw new ApiError(404, "Service not found.");
  }

  res.status(200).json({
    success: true,
    message: body.isActive ? "Service activated." : "Service deactivated.",
    data: { service },
  });
});

module.exports = {
  listMyServices,
  createService,
  getMyService,
  updateService,
  setServiceStatus,
};