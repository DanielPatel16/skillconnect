
const express = require("express");
const rateLimit = require("express-rate-limit");

const {
  register,
  login,
  logout,
  getCurrentUser,
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts. Please try again later.",
    data: null,
  },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
    data: null,
  },
});

// Register a new customer or provider
router.post("/register", registerLimiter, register);

// Login
router.post("/login", loginLimiter, login);

// Logout
router.post("/logout", logout);

// Get currently logged-in user
router.get("/me", protect, getCurrentUser);

module.exports = router;
