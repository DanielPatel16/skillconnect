const Service = require("../models/Service");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const LIST_STATUSES = ["all", "active", "inactive"];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Fills in the category and the provider's name and account status.
const populateService = (query) =>
  query
    .populate({ path: "category", select: "name slug isActive" })
    .populate({
      path: "provider",
      select: "user",
      populate: { path: "user", select: "name accountStatus" },
    });

// Admin view of a service (names only, no emails).
// "isPublic" is true only when the service, its category and the provider's
// account are all active (the same rule the public site uses).
const formatAdminService = (service) => {
  const category = service.category || null;
  const profile = service.provider || null;
  const user = profile && profile.user ? profile.user : null;

  const categoryActive = category ? category.isActive === true : false;
  const providerActive = user ? user.accountStatus === "active" : false;

  return {
    id: service._id,
    title: service.title,
    description: (service.description || "").slice(0, 200),
    pricingType: service.pricingType,
    price: service.price,
    currency: service.currency,
    isActive: service.isActive,
    isPublic: service.isActive === true && categoryActive && providerActive,
    category: category
      ? {
          id: category._id,
          name: category.name,
          isActive: category.isActive,
        }
      : null,
    provider: user
      ? {
          id: profile._id,
          userId: user._id,
          name: user.name,
          accountStatus: user.accountStatus,
        }
      : null,
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
  };
};

// GET /api/admin/services?status=all|active|inactive&q=&page=&limit=
const listServices = asyncHandler(async (req, res) => {
  const status = req.query.status === undefined ? "all" : req.query.status;

  if (typeof status !== "string" || !LIST_STATUSES.includes(status)) {
    throw new ApiError(400, "Status must be all, active or inactive.");
  }

  const filter = {};
  if (status === "active") filter.isActive = true;
  if (status === "inactive") filter.isActive = false;

  if (req.query.q !== undefined) {
    if (typeof req.query.q !== "string" || req.query.q.trim().length > 50) {
      throw new ApiError(400, "Search text must be plain text up to 50 characters.");
    }
    const q = req.query.q.trim();
    if (q) filter.title = new RegExp(escapeRegex(q), "i");
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

  const [services, total] = await Promise.all([
    populateService(
      Service.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ).lean(),
    Service.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    message: "Services fetched successfully.",
    data: {
      services: services.map(formatAdminService),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
  });
});

// PATCH /api/admin/services/:id/status   body: { isActive: true | false }
const setServiceStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!OBJECT_ID_PATTERN.test(id)) {
    throw new ApiError(404, "Service not found.");
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};

  if (typeof body.isActive !== "boolean") {
    throw new ApiError(400, "isActive must be true or false.");
  }

  // The filter stops a double click or a repeat of the same status.
  const service = await populateService(
    Service.findOneAndUpdate(
      { _id: id, isActive: !body.isActive },
      { $set: { isActive: body.isActive } },
      { new: true }
    )
  ).lean();

  if (!service) {
    const exists = await Service.exists({ _id: id });
    if (!exists) {
      throw new ApiError(404, "Service not found.");
    }
    throw new ApiError(
      409,
      body.isActive ? "This service is already active." : "This service is already inactive."
    );
  }

  res.status(200).json({
    success: true,
    message: body.isActive ? "Service activated." : "Service deactivated.",
    data: { service: formatAdminService(service) },
  });
});

module.exports = { listServices, setServiceStatus };