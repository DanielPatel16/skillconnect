const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const protect = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.token;

  if (!token) {
    throw new ApiError(401, "Authentication required.");
  }

  if (!process.env.JWT_SECRET) {
    throw new ApiError(500, "Server authentication configuration error.");
  }

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    throw new ApiError(401, "Invalid or expired session.");
  }

  const user = await User.findById(decoded.id);

  if (!user) {
    throw new ApiError(401, "User account not found.");
  }

  if (user.accountStatus !== "active") {
    throw new ApiError(403, "Your account is not active.");
  }

  req.user = user;

  next();
});

// Usage: router.get("/something", protect, authorizeRoles("admin"), handler)
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required."));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, "You do not have permission to access this resource.")
      );
    }

    next();
  };
};

module.exports = {
  protect,
  authorizeRoles,
};