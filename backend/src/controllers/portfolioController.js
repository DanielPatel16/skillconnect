const Portfolio = require("../models/Portfolio");
const ProviderProfile = require("../models/ProviderProfile");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { validateImageFiles, saveImages, removeImages } = require("../utils/imageStorage");

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ITEMS_PER_PROVIDER = 20;
const MAX_IMAGES_PER_ITEM = 10;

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
  if (description.length > 1000) {
    throw new ApiError(400, "Description cannot exceed 1000 characters.");
  }
  return description;
};

// "YYYY-MM-DD" text. null or "" clears the date.
const parseProjectDate = (value) => {
  if (value === null || value === "") {
    return null;
  }
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    throw new ApiError(400, "Project date must be in YYYY-MM-DD format.");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, `${value} is not a real date.`);
  }
  // One day of slack so a project dated "today" in India is never rejected
  if (date.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    throw new ApiError(400, "Project date cannot be in the future.");
  }
  return date;
};

const parseIsVisible = (value) => {
  if (typeof value !== "boolean") {
    throw new ApiError(400, "isVisible must be true or false.");
  }
  return value;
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

// Ownership: an item that is not yours looks like it does not exist (404)
const findOwnItem = async (profileId, itemId) => {
  if (typeof itemId !== "string" || !OBJECT_ID_PATTERN.test(itemId)) {
    throw new ApiError(404, "Portfolio item not found.");
  }
  const item = await Portfolio.findOne({ _id: itemId, provider: profileId });
  if (!item) {
    throw new ApiError(404, "Portfolio item not found.");
  }
  return item;
};

// Clean output: the stored file name (publicId) is never sent
const formatPortfolio = (item, includePrivate) => ({
  id: item._id,
  title: item.title,
  description: item.description,
  images: item.images.map((image) => ({ id: image._id, url: image.url })),
  projectDate: item.projectDate ? item.projectDate.toISOString().slice(0, 10) : null,
  ...(includePrivate ? { isVisible: item.isVisible } : {}),
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
});

// GET /api/providers/portfolio
const listMyPortfolio = asyncHandler(async (req, res) => {
  const profile = await getOrCreateProfile(req.user._id);
  const items = await Portfolio.find({ provider: profile._id }).sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    message: "Portfolio fetched successfully.",
    data: { portfolios: items.map((item) => formatPortfolio(item, true)) },
  });
});

// POST /api/providers/portfolio  (multipart: title, description, projectDate, images)
const createPortfolio = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const files = req.files || [];

  if (body.title === undefined) {
    throw new ApiError(400, "title is required.");
  }
  const title = parseTitle(body.title);
  const description = body.description !== undefined ? parseDescription(body.description) : "";
  const projectDate = body.projectDate !== undefined ? parseProjectDate(body.projectDate) : null;

  if (files.length === 0) {
    throw new ApiError(400, "Please add at least one image.");
  }
  const checkedFiles = validateImageFiles(files);

  const profile = await getOrCreateProfile(req.user._id);

  const count = await Portfolio.countDocuments({ provider: profile._id });
  if (count >= MAX_ITEMS_PER_PROVIDER) {
    throw new ApiError(400, `You can have up to ${MAX_ITEMS_PER_PROVIDER} portfolio items.`);
  }

  const images = await saveImages(checkedFiles);

  let item;
  try {
    item = await Portfolio.create({
      provider: profile._id,
      title,
      description,
      projectDate,
      images,
    });
  } catch (error) {
    await removeImages(images.map((image) => image.publicId));
    throw error;
  }

  res.status(201).json({
    success: true,
    message: "Portfolio item created successfully.",
    data: { portfolio: formatPortfolio(item, true) },
  });
});

// GET /api/providers/portfolio/:id
const getMyPortfolio = asyncHandler(async (req, res) => {
  const profile = await getOrCreateProfile(req.user._id);
  const item = await findOwnItem(profile._id, req.params.id);

  res.status(200).json({
    success: true,
    message: "Portfolio item fetched successfully.",
    data: { portfolio: formatPortfolio(item, true) },
  });
});

// PUT /api/providers/portfolio/:id  (JSON: title, description, projectDate, isVisible)
const updatePortfolio = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const profile = await getOrCreateProfile(req.user._id);
  const item = await findOwnItem(profile._id, req.params.id);

  let changed = false;

  if (body.title !== undefined) {
    item.title = parseTitle(body.title);
    changed = true;
  }
  if (body.description !== undefined) {
    item.description = parseDescription(body.description);
    changed = true;
  }
  if (body.projectDate !== undefined) {
    item.projectDate = parseProjectDate(body.projectDate);
    changed = true;
  }
  if (body.isVisible !== undefined) {
    item.isVisible = parseIsVisible(body.isVisible);
    changed = true;
  }

  if (!changed) {
    throw new ApiError(400, "No valid fields to update.");
  }

  await item.save();

  res.status(200).json({
    success: true,
    message: "Portfolio item updated successfully.",
    data: { portfolio: formatPortfolio(item, true) },
  });
});

// DELETE /api/providers/portfolio/:id
const deletePortfolio = asyncHandler(async (req, res) => {
  const profile = await getOrCreateProfile(req.user._id);
  const item = await findOwnItem(profile._id, req.params.id);

  const fileNames = item.images.map((image) => image.publicId);
  await Portfolio.deleteOne({ _id: item._id });
  await removeImages(fileNames);

  res.status(200).json({
    success: true,
    message: "Portfolio item deleted successfully.",
    data: null,
  });
});

// POST /api/providers/portfolio/:id/images  (multipart: images)
const addPortfolioImages = asyncHandler(async (req, res) => {
  const files = req.files || [];

  if (files.length === 0) {
    throw new ApiError(400, "Please add at least one image.");
  }
  const checkedFiles = validateImageFiles(files);

  const profile = await getOrCreateProfile(req.user._id);
  const item = await findOwnItem(profile._id, req.params.id);

  if (item.images.length + checkedFiles.length > MAX_IMAGES_PER_ITEM) {
    throw new ApiError(400, `A portfolio item can have up to ${MAX_IMAGES_PER_ITEM} images.`);
  }

  const saved = await saveImages(checkedFiles);

  try {
    item.images.push(...saved);
    await item.save();
  } catch (error) {
    await removeImages(saved.map((image) => image.publicId));
    throw error;
  }

  res.status(200).json({
    success: true,
    message: "Images added successfully.",
    data: { portfolio: formatPortfolio(item, true) },
  });
});

// DELETE /api/providers/portfolio/:id/images/:imageId
const removePortfolioImage = asyncHandler(async (req, res) => {
  const { imageId } = req.params;

  if (typeof imageId !== "string" || !OBJECT_ID_PATTERN.test(imageId)) {
    throw new ApiError(404, "Image not found.");
  }

  const profile = await getOrCreateProfile(req.user._id);
  const item = await findOwnItem(profile._id, req.params.id);

  const image = item.images.find((entry) => String(entry._id) === imageId.toLowerCase());
  if (!image) {
    throw new ApiError(404, "Image not found.");
  }

  if (item.images.length <= 1) {
    throw new ApiError(400, "A portfolio item needs at least one image. Delete the item instead.");
  }

  const fileName = image.publicId;
  item.images.pull(image._id);
  await item.save();
  await removeImages([fileName]);

  res.status(200).json({
    success: true,
    message: "Image removed successfully.",
    data: { portfolio: formatPortfolio(item, true) },
  });
});

// GET /api/portfolio/provider/:providerId  (public: visible items only)
const getProviderPortfolio = asyncHandler(async (req, res) => {
  const { providerId } = req.params;

  if (!OBJECT_ID_PATTERN.test(providerId)) {
    throw new ApiError(404, "Provider not found.");
  }

  const profile = await ProviderProfile.findById(providerId).populate({
    path: "user",
    select: "accountStatus",
  });

  if (!profile || !profile.user || profile.user.accountStatus !== "active") {
    throw new ApiError(404, "Provider not found.");
  }

  const items = await Portfolio.find({ provider: profile._id, isVisible: true }).sort({
    createdAt: -1,
  });

  res.status(200).json({
    success: true,
    message: "Portfolio fetched successfully.",
    data: { portfolios: items.map((item) => formatPortfolio(item, false)) },
  });
});

module.exports = {
  listMyPortfolio,
  createPortfolio,
  getMyPortfolio,
  updatePortfolio,
  deletePortfolio,
  addPortfolioImages,
  removePortfolioImage,
  getProviderPortfolio,
};