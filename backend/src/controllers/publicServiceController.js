const mongoose = require("mongoose");
const Service = require("../models/Service");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const PRICING_TYPES = ["fixed", "hourly", "starting_from", "quote"];
const SORTS = ["relevance", "newest", "price_asc", "price_desc"];
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_PRICE = 10000000;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Query values must be plain text (blocks ?q[$ne]=x and repeated ?q=a&q=b)
const readQueryText = (value, label, max) => {
  if (typeof value !== "string") {
    throw new ApiError(400, `${label} must be text.`);
  }
  const text = value.trim();
  if (text.length > max) {
    throw new ApiError(400, `${label} cannot exceed ${max} characters.`);
  }
  return text;
};

const readQueryPrice = (value, label) => {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ApiError(400, `${label} must be a number.`);
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > MAX_PRICE) {
    throw new ApiError(400, `${label} must be a number between 0 and ${MAX_PRICE}.`);
  }
  return number;
};

// Join each service with its provider, the provider's account and its category,
// and keep only services that are allowed to be public.
const joinStages = [
  {
    $lookup: {
      from: "providerprofiles",
      localField: "provider",
      foreignField: "_id",
      as: "providerDoc",
    },
  },
  { $unwind: "$providerDoc" },
  {
    $lookup: {
      from: "users",
      localField: "providerDoc.user",
      foreignField: "_id",
      as: "userDoc",
    },
  },
  { $unwind: "$userDoc" },
  { $match: { "userDoc.accountStatus": "active", "userDoc.role": "provider" } },
  {
    $lookup: {
      from: "categories",
      localField: "category",
      foreignField: "_id",
      as: "categoryDoc",
    },
  },
  { $unwind: "$categoryDoc" },
  { $match: { "categoryDoc.isActive": true } },
];

// Only these fields are ever sent to the public (no email, no ids of accounts)
const categoryShape = {
  _id: "$categoryDoc._id",
  name: "$categoryDoc.name",
  slug: "$categoryDoc.slug",
};

const listProject = {
  $project: {
    _id: 1,
    title: 1,
    description: { $substrCP: ["$description", 0, 200] },
    pricingType: 1,
    price: 1,
    currency: 1,
    serviceAreas: 1,
    createdAt: 1,
    category: categoryShape,
    provider: {
      _id: "$providerDoc._id",
      name: "$userDoc.name",
      profileImage: "$providerDoc.profileImage",
      city: "$providerDoc.location.city",
      state: "$providerDoc.location.state",
      experienceYears: "$providerDoc.experienceYears",
      isVerified: { $eq: ["$providerDoc.verificationStatus", "verified"] },
      averageRating: "$providerDoc.averageRating",
      totalReviews: "$providerDoc.totalReviews",
      isAvailable: "$providerDoc.isAvailable",
    },
  },
};

const detailProject = {
  $project: {
    _id: 1,
    title: 1,
    description: 1,
    pricingType: 1,
    price: 1,
    currency: 1,
    serviceAreas: 1,
    createdAt: 1,
    updatedAt: 1,
    category: categoryShape,
    provider: {
      _id: "$providerDoc._id",
      name: "$userDoc.name",
      bio: "$providerDoc.bio",
      profileImage: "$providerDoc.profileImage",
      skills: "$providerDoc.skills",
      experienceYears: "$providerDoc.experienceYears",
      location: {
        city: "$providerDoc.location.city",
        state: "$providerDoc.location.state",
      },
      serviceAreas: "$providerDoc.serviceAreas",
      isVerified: { $eq: ["$providerDoc.verificationStatus", "verified"] },
      averageRating: "$providerDoc.averageRating",
      totalReviews: "$providerDoc.totalReviews",
      isAvailable: "$providerDoc.isAvailable",
    },
  },
};

// GET /api/services
const listServices = asyncHandler(async (req, res) => {
  const query = req.query;
  const match = { isActive: true };

  // Text search
  let q = "";
  if (query.q !== undefined) {
    q = readQueryText(query.q, "Search text", 100);
    if (q) match.$text = { $search: q };
  }

  // Pricing type
  if (query.pricingType !== undefined) {
    if (typeof query.pricingType !== "string" || !PRICING_TYPES.includes(query.pricingType)) {
      throw new ApiError(400, "pricingType must be fixed, hourly, starting_from or quote.");
    }
    match.pricingType = query.pricingType;
  }

  // Price range
  const priceRange = {};
  if (query.minPrice !== undefined) priceRange.$gte = readQueryPrice(query.minPrice, "minPrice");
  if (query.maxPrice !== undefined) priceRange.$lte = readQueryPrice(query.maxPrice, "maxPrice");
  if (priceRange.$gte !== undefined && priceRange.$lte !== undefined && priceRange.$gte > priceRange.$lte) {
    throw new ApiError(400, "minPrice cannot be greater than maxPrice.");
  }
  if (Object.keys(priceRange).length > 0) match.price = priceRange;

  // Category slug
  let categorySlug = "";
  if (query.category !== undefined) {
    categorySlug = readQueryText(query.category, "Category", 80).toLowerCase();
    if (!SLUG_PATTERN.test(categorySlug)) {
      throw new ApiError(400, "Category must be a valid slug.");
    }
  }

  // City
  let city = "";
  if (query.city !== undefined) {
    city = readQueryText(query.city, "City", 80);
  }

  // Sorting
  const sortKey = query.sort !== undefined ? query.sort : q ? "relevance" : "newest";
  if (typeof sortKey !== "string" || !SORTS.includes(sortKey)) {
    throw new ApiError(400, "sort must be relevance, newest, price_asc or price_desc.");
  }
  if (sortKey === "relevance" && !q) {
    throw new ApiError(400, "Sorting by relevance needs a search text (q).");
  }

  let sort;
  if (sortKey === "price_asc") sort = { price: 1, _id: 1 };
  else if (sortKey === "price_desc") sort = { price: -1, _id: 1 };
  else if (sortKey === "relevance") sort = { score: -1, _id: 1 };
  else sort = { createdAt: -1, _id: 1 };

  // Pagination
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 12, 1), 50);

  // Build the pipeline ($text must be in the very first $match)
  const pipeline = [{ $match: match }];
  if (q) pipeline.push({ $addFields: { score: { $meta: "textScore" } } });
  pipeline.push(...joinStages);

  if (categorySlug) {
    pipeline.push({ $match: { "categoryDoc.slug": categorySlug } });
  }

  if (city) {
    const cityRegex = new RegExp(`^${escapeRegex(city)}$`, "i");
    pipeline.push({
      $match: {
        $or: [
          { serviceAreas: cityRegex },
          { "providerDoc.location.city": cityRegex },
          { "providerDoc.serviceAreas.city": cityRegex },
        ],
      },
    });
  }

  pipeline.push({
    $facet: {
      items: [{ $sort: sort }, { $skip: (page - 1) * limit }, { $limit: limit }, listProject],
      total: [{ $count: "count" }],
    },
  });

  const [result] = await Service.aggregate(pipeline);
  const total = result.total[0]?.count || 0;

  res.status(200).json({
    success: true,
    message: "Services fetched successfully.",
    data: {
      services: result.items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
  });
});

// GET /api/services/:id
const getServiceById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!OBJECT_ID_PATTERN.test(id)) {
    throw new ApiError(400, "Invalid ID format.");
  }

  const [service] = await Service.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(id), isActive: true } },
    ...joinStages,
    detailProject,
  ]);

  if (!service) {
    throw new ApiError(404, "Service not found.");
  }

  res.status(200).json({
    success: true,
    message: "Service fetched successfully.",
    data: { service },
  });
});

module.exports = { listServices, getServiceById };