const User = require("../models/User");

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
const ROLE_VALUES = ["customer", "provider", "admin"];
const ACCOUNT_STATUS_VALUES = ["active", "suspended", "deactivated"];

const sendError = (res, statusCode, message) => {
  return res.status(statusCode).json({ success: false, message });
};

const parsePositiveInt = (value, fallback, max) => {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const number = parseInt(value, 10);
  if (number < 1) return null;
  return Math.min(number, max);
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  accountStatus: user.accountStatus,
  isEmailVerified: user.isEmailVerified,
  isPhoneVerified: user.isPhoneVerified,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

// GET /api/admin/users
const listUsers = async (req, res, next) => {
  try {
    const { role, accountStatus, q } = req.query;

    if (role !== undefined) {
      if (typeof role !== "string" || (role !== "all" && !ROLE_VALUES.includes(role))) {
        return sendError(res, 400, "Role must be one of: all, customer, provider, admin");
      }
    }

    if (accountStatus !== undefined) {
      if (
        typeof accountStatus !== "string" ||
        (accountStatus !== "all" && !ACCOUNT_STATUS_VALUES.includes(accountStatus))
      ) {
        return sendError(
          res,
          400,
          "Account status must be one of: all, active, suspended, deactivated"
        );
      }
    }

    if (q !== undefined && (typeof q !== "string" || q.trim().length > 50)) {
      return sendError(res, 400, "Search text must be plain text up to 50 characters");
    }

    const page = parsePositiveInt(req.query.page, 1, 100000);
    const limit = parsePositiveInt(req.query.limit, 10, 50);

    if (page === null || limit === null) {
      return sendError(res, 400, "Page and limit must be positive whole numbers");
    }

    const filter = {};

    if (role && role !== "all") filter.role = role;
    if (accountStatus && accountStatus !== "all") filter.accountStatus = accountStatus;

    if (q && q.trim()) {
      const pattern = new RegExp(escapeRegex(q.trim()), "i");
      filter.$or = [{ name: pattern }, { email: pattern }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        users: users.map(formatUser),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/admin/users/:id
const getUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!OBJECT_ID_REGEX.test(id)) {
      return sendError(res, 404, "User not found");
    }

    const user = await User.findById(id).lean();

    if (!user) {
      return sendError(res, 404, "User not found");
    }

    return res.status(200).json({
      success: true,
      data: { user: formatUser(user) },
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/admin/users/:id/status
// Body: { status: "active" | "suspended" }
const setUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!OBJECT_ID_REGEX.test(id)) {
      return sendError(res, 404, "User not found");
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const { status } = body;

    if (typeof status !== "string" || !["active", "suspended"].includes(status)) {
      return sendError(res, 400, "Status must be either active or suspended");
    }

    const user = await User.findById(id).lean();

    if (!user) {
      return sendError(res, 404, "User not found");
    }

    // An admin can never change their own account.
    if (String(user._id) === String(req.user._id || req.user.id)) {
      return sendError(res, 400, "You cannot change your own account status");
    }

    // Admin accounts are not managed through this API.
    if (user.role === "admin") {
      return sendError(res, 403, "Admin accounts cannot be suspended or reactivated here");
    }

    // The user chose to deactivate; an admin cannot undo that.
    if (user.accountStatus === "deactivated") {
      return sendError(res, 409, "This account was deactivated by the user");
    }

    if (user.accountStatus === status) {
      return sendError(res, 409, `Account is already ${status}`);
    }

    // Guarded by the current status so a double click cannot apply twice.
    const updated = await User.findOneAndUpdate(
      { _id: id, accountStatus: user.accountStatus },
      { $set: { accountStatus: status } },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return sendError(res, 409, "Account status changed, please refresh and try again");
    }

    return res.status(200).json({
      success: true,
      message: status === "suspended" ? "User suspended" : "User reactivated",
      data: { user: formatUser(updated) },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { listUsers, getUser, setUserStatus };