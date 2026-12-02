const mongoose = require("mongoose");
const Favorite = require("../models/Favorite");
const ProviderProfile = require("../models/ProviderProfile");
const Service = require("../models/Service");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const MAX_FAVORITES = 100;

// Read an id from the URL and make sure it is a valid ObjectId
const readId = (value) => {
  if (typeof value !== "string" || !OBJECT_ID_PATTERN.test(value)) {
    throw new ApiError(400, "Invalid ID format.");
  }
  return new mongoose.Types.ObjectId(value);
};

// A provider is public only when the provider account is active
const providerUserStages = [
  {
    $lookup: {
      from: "users",
      localField: "user",
      foreignField: "_id",
      as: "userDoc",
    },
  },
  { $unwind: "$userDoc" },
  { $match: { "userDoc.accountStatus": "active", "userDoc.role": "provider" } },
];

// A service is public only when the service, its category and the
// provider account are all active (same rule as the public service list)
const serviceJoinStages = [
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

// Checks that apply to adding a favorite (duplicate and limit)
const ensureCanAdd = async (customerId, filter) => {
  const existing = await Favorite.exists({ customer: customerId, ...filter });
  if (existing) {
    throw new ApiError(409, "This item is already in your favorites.");
  }

  const count = await Favorite.countDocuments({ customer: customerId });
  if (count >= MAX_FAVORITES) {
    throw new ApiError(
      409,
      `You can save at most ${MAX_FAVORITES} favorites. Remove one first.`
    );
  }
};

const saveFavorite = async (data) => {
  try {
    return await Favorite.create(data);
  } catch (error) {
    // Two quick clicks can both pass the check; the unique index stops the second
    if (error.code === 11000) {
      throw new ApiError(409, "This item is already in your favorites.");
    }
    throw error;
  }
};

// GET /api/favorites
const getFavorites = asyncHandler(async (req, res) => {
  const favorites = await Favorite.find({ customer: req.user._id })
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  const providerIds = favorites.filter((f) => f.provider).map((f) => f.provider);
  const serviceIds = favorites.filter((f) => f.service).map((f) => f.service);

  const [providerDocs, serviceDocs] = await Promise.all([
    providerIds.length
      ? ProviderProfile.aggregate([
          { $match: { _id: { $in: providerIds } } },
          ...providerUserStages,
          {
            $project: {
              _id: 0,
              id: "$_id",
              name: "$userDoc.name",
              profileImage: 1,
              city: "$location.city",
              state: "$location.state",
              skills: 1,
              experienceYears: 1,
              isVerified: { $eq: ["$verificationStatus", "verified"] },
              averageRating: 1,
              totalReviews: 1,
              isAvailable: 1,
            },
          },
        ])
      : [],
    serviceIds.length
      ? Service.aggregate([
          { $match: { _id: { $in: serviceIds }, isActive: true } },
          ...serviceJoinStages,
          {
            $project: {
              _id: 0,
              id: "$_id",
              title: 1,
              description: { $substrCP: ["$description", 0, 200] },
              pricingType: 1,
              price: 1,
              currency: 1,
              category: {
                id: "$categoryDoc._id",
                name: "$categoryDoc.name",
                slug: "$categoryDoc.slug",
              },
              provider: {
                id: "$providerDoc._id",
                name: "$userDoc.name",
                profileImage: "$providerDoc.profileImage",
                city: "$providerDoc.location.city",
                isVerified: {
                  $eq: ["$providerDoc.verificationStatus", "verified"],
                },
                averageRating: "$providerDoc.averageRating",
                totalReviews: "$providerDoc.totalReviews",
              },
            },
          },
        ])
      : [],
  ]);

  const providerById = new Map(providerDocs.map((d) => [String(d.id), d]));
  const serviceById = new Map(serviceDocs.map((d) => [String(d.id), d]));

  // Keep the saved order (newest first). Items that are no longer public are left out.
  const providers = favorites
    .filter((f) => f.provider)
    .map((f) => {
      const item = providerById.get(String(f.provider));
      return item ? { ...item, favoritedAt: f.createdAt } : null;
    })
    .filter(Boolean);

  const services = favorites
    .filter((f) => f.service)
    .map((f) => {
      const item = serviceById.get(String(f.service));
      return item ? { ...item, favoritedAt: f.createdAt } : null;
    })
    .filter(Boolean);

  res.status(200).json({
    success: true,
    message: "Favorites fetched successfully.",
    data: {
      providers,
      services,
      total: providers.length + services.length,
    },
  });
});

// POST /api/favorites/providers/:providerId
const addProviderFavorite = asyncHandler(async (req, res) => {
  const providerId = readId(req.params.providerId);

  const [provider] = await ProviderProfile.aggregate([
    { $match: { _id: providerId } },
    ...providerUserStages,
    { $project: { _id: 1 } },
  ]);

  if (!provider) {
    throw new ApiError(404, "Provider not found.");
  }

  await ensureCanAdd(req.user._id, { provider: providerId });

  const favorite = await saveFavorite({
    customer: req.user._id,
    provider: providerId,
  });

  res.status(201).json({
    success: true,
    message: "Provider added to favorites.",
    data: {
      favorite: {
        id: favorite._id,
        type: "provider",
        providerId: favorite.provider,
        createdAt: favorite.createdAt,
      },
    },
  });
});

// DELETE /api/favorites/providers/:providerId
const removeProviderFavorite = asyncHandler(async (req, res) => {
  const providerId = readId(req.params.providerId);

  const result = await Favorite.deleteOne({
    customer: req.user._id,
    provider: providerId,
  });

  if (result.deletedCount === 0) {
    throw new ApiError(404, "Favorite not found.");
  }

  res.status(200).json({
    success: true,
    message: "Provider removed from favorites.",
  });
});

// POST /api/favorites/services/:serviceId
const addServiceFavorite = asyncHandler(async (req, res) => {
  const serviceId = readId(req.params.serviceId);

  const [service] = await Service.aggregate([
    { $match: { _id: serviceId, isActive: true } },
    ...serviceJoinStages,
    { $project: { _id: 1 } },
  ]);

  if (!service) {
    throw new ApiError(404, "Service not found.");
  }

  await ensureCanAdd(req.user._id, { service: serviceId });

  const favorite = await saveFavorite({
    customer: req.user._id,
    service: serviceId,
  });

  res.status(201).json({
    success: true,
    message: "Service added to favorites.",
    data: {
      favorite: {
        id: favorite._id,
        type: "service",
        serviceId: favorite.service,
        createdAt: favorite.createdAt,
      },
    },
  });
});

// DELETE /api/favorites/services/:serviceId
const removeServiceFavorite = asyncHandler(async (req, res) => {
  const serviceId = readId(req.params.serviceId);

  const result = await Favorite.deleteOne({
    customer: req.user._id,
    service: serviceId,
  });

  if (result.deletedCount === 0) {
    throw new ApiError(404, "Favorite not found.");
  }

  res.status(200).json({
    success: true,
    message: "Service removed from favorites.",
  });
});

module.exports = {
  getFavorites,
  addProviderFavorite,
  removeProviderFavorite,
  addServiceFavorite,
  removeServiceFavorite,
};