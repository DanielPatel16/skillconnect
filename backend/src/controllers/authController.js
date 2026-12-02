
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const {
  generateToken,
  setTokenCookie,
  clearTokenCookie,
} = require("../utils/tokenUtils");

const { sendResponse } = require("../utils/responseUtils");

// Remove sensitive information before sending user data
const getSafeUser = (user) => {
  const safeUser = user.toObject
    ? user.toObject()
    : { ...user };

  delete safeUser.passwordHash;
  delete safeUser.__v;

  return safeUser;
};

// REGISTER
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  // Validate required fields
  if (!name || !email || !password) {
    throw new ApiError(
      400,
      "Name, email and password are required."
    );
  }

  // Validate name
  const cleanName = name.trim();

  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new ApiError(
      400,
      "Name must contain between 2 and 80 characters."
    );
  }

  // Validate email
  const cleanEmail = email.trim().toLowerCase();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(cleanEmail)) {
    throw new ApiError(400, "Please enter a valid email address.");
  }

  // Validate password
  if (typeof password !== "string" || password.length < 8) {
    throw new ApiError(
      400,
      "Password must contain at least 8 characters."
    );
  }

  if (password.length > 128) {
    throw new ApiError(
      400,
      "Password cannot exceed 128 characters."
    );
  }

  // Public registration cannot create admin accounts
  const selectedRole = role || "customer";

  if (!["customer", "provider"].includes(selectedRole)) {
    throw new ApiError(
      400,
      "Invalid registration role."
    );
  }

  // Check whether email already exists
  const existingUser = await User.findOne({
    email: cleanEmail,
  });

  if (existingUser) {
    throw new ApiError(
      409,
      "An account with this email already exists."
    );
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 12);

  // Create user
  const user = await User.create({
    name: cleanName,
    email: cleanEmail,
    passwordHash,
    role: selectedRole,
  });

  // Generate authentication token
  const token = generateToken(user._id);

  // Store token in HttpOnly cookie
  setTokenCookie(res, token);

  return sendResponse(
    res,
    201,
    "Account registered successfully.",
    {
      user: getSafeUser(user),
    }
  );
});

// LOGIN
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ApiError(
      400,
      "Email and password are required."
    );
  }

  if (typeof email !== "string" || typeof password !== "string") {
    throw new ApiError(400, "Invalid login details.");
  }

  const cleanEmail = email.trim().toLowerCase();

  // passwordHash is normally excluded by the User schema
  const user = await User.findOne({
    email: cleanEmail,
  }).select("+passwordHash");

  if (!user) {
    throw new ApiError(
      401,
      "Invalid email or password."
    );
  }

  // Check password
  const isPasswordCorrect = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!isPasswordCorrect) {
    throw new ApiError(
      401,
      "Invalid email or password."
    );
  }

  // Check account status
  if (user.accountStatus !== "active") {
    throw new ApiError(
      403,
      "Your account is not active. Please contact support."
    );
  }

  // Generate token
  const token = generateToken(user._id);

  // Set authentication cookie
  setTokenCookie(res, token);

  return sendResponse(
    res,
    200,
    "Login successful.",
    {
      user: getSafeUser(user),
    }
  );
});

// LOGOUT
const logout = asyncHandler(async (req, res) => {
  clearTokenCookie(res);

  return sendResponse(
    res,
    200,
    "Logout successful.",
    null
  );
});

// GET CURRENT LOGGED-IN USER
const getCurrentUser = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw new ApiError(
      401,
      "You are not authenticated."
    );
  }

  const user = await User.findById(req.user._id);

  if (!user) {
    throw new ApiError(
      404,
      "User account not found."
    );
  }

  return sendResponse(
    res,
    200,
    "User details fetched successfully.",
    {
      user: getSafeUser(user),
    }
  );
});

module.exports = {
  register,
  login,
  logout,
  getCurrentUser,
};
