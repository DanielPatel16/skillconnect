const Category = require("../models/Category");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PUBLIC_FIELDS = "name slug description icon image displayOrder";

const readText = (value, label) => {
  if (typeof value !== "string") {
    throw new ApiError(400, `${label} must be text.`);
  }
  return value.trim();
};

// "Electrical Services" -> "electrical-services"
const slugify = (text) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const parseName = (value) => {
  const name = readText(value, "Name");
  if (name.length < 2 || name.length > 80) {
    throw new ApiError(400, "Name must be between 2 and 80 characters.");
  }
  return name;
};

const parseSlug = (value) => {
  const slug = readText(value, "Slug").toLowerCase();
  if (slug.length > 80 || !SLUG_PATTERN.test(slug)) {
    throw new ApiError(
      400,
      "Slug can only contain lowercase letters, numbers and single hyphens."
    );
  }
  return slug;
};

const parseDescription = (value) => {
  const description = readText(value, "Description");
  if (description.length > 500) {
    throw new ApiError(400, "Description cannot exceed 500 characters.");
  }
  return description;
};

const parseIcon = (value) => {
  const icon = readText(value, "Icon");
  if (icon.length > 50) {
    throw new ApiError(400, "Icon cannot exceed 50 characters.");
  }
  return icon;
};

const parseDisplayOrder = (value) => {
  if (!Number.isInteger(value) || value < 0 || value > 9999) {
    throw new ApiError(400, "Display order must be a whole number from 0 to 9999.");
  }
  return value;
};

/* ---------- Public ---------- */

// GET /api/categories
const listActiveCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true })
    .select(PUBLIC_FIELDS)
    .sort({ displayOrder: 1, name: 1 });

  res.status(200).json({
    success: true,
    message: "Categories fetched successfully.",
    data: { categories },
  });
});

// GET /api/categories/:slug
const getCategoryBySlug = asyncHandler(async (req, res) => {
  const category = await Category.findOne({
    slug: req.params.slug.toLowerCase(),
    isActive: true,
  }).select(PUBLIC_FIELDS);

  if (!category) {
    throw new ApiError(404, "Category not found.");
  }

  res.status(200).json({
    success: true,
    message: "Category fetched successfully.",
    data: { category },
  });
});

/* ---------- Admin ---------- */

// GET /api/admin/categories
const listAllCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find().sort({ displayOrder: 1, name: 1 });

  res.status(200).json({
    success: true,
    message: "Categories fetched successfully.",
    data: { categories },
  });
});

// POST /api/admin/categories
const createCategory = asyncHandler(async (req, res) => {
  const body = req.body || {};

  if (body.name === undefined) {
    throw new ApiError(400, "Category name is required.");
  }

  const name = parseName(body.name);
  const slug = body.slug !== undefined ? parseSlug(body.slug) : slugify(name);

  if (!slug) {
    throw new ApiError(400, "Name must contain letters or numbers.");
  }

  const fields = { name, slug };
  if (body.description !== undefined) fields.description = parseDescription(body.description);
  if (body.icon !== undefined) fields.icon = parseIcon(body.icon);
  if (body.displayOrder !== undefined) fields.displayOrder = parseDisplayOrder(body.displayOrder);

  // A duplicate slug is turned into a 409 by the error middleware
  const category = await Category.create(fields);

  res.status(201).json({
    success: true,
    message: "Category created successfully.",
    data: { category },
  });
});

// PUT /api/admin/categories/:id
const updateCategory = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const updates = {};

  if (body.name !== undefined) updates.name = parseName(body.name);
  if (body.slug !== undefined) updates.slug = parseSlug(body.slug);
  if (body.description !== undefined) updates.description = parseDescription(body.description);
  if (body.icon !== undefined) updates.icon = parseIcon(body.icon);
  if (body.displayOrder !== undefined) updates.displayOrder = parseDisplayOrder(body.displayOrder);

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, "No valid fields to update.");
  }

  const category = await Category.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!category) {
    throw new ApiError(404, "Category not found.");
  }

  res.status(200).json({
    success: true,
    message: "Category updated successfully.",
    data: { category },
  });
});

// PATCH /api/admin/categories/:id/status
const setCategoryStatus = asyncHandler(async (req, res) => {
  const body = req.body || {};

  if (typeof body.isActive !== "boolean") {
    throw new ApiError(400, "isActive must be true or false.");
  }

  const category = await Category.findByIdAndUpdate(
    req.params.id,
    { $set: { isActive: body.isActive } },
    { new: true, runValidators: true }
  );

  if (!category) {
    throw new ApiError(404, "Category not found.");
  }

  res.status(200).json({
    success: true,
    message: body.isActive ? "Category activated." : "Category deactivated.",
    data: { category },
  });
});

module.exports = {
  listActiveCategories,
  getCategoryBySlug,
  listAllCategories,
  createCategory,
  updateCategory,
  setCategoryStatus,
};