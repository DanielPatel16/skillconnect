const express = require("express");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const {
  createReview,
  updateReview,
  getMyReviews,
  getReceivedReviews,
  getProviderReviews,
} = require("../controllers/reviewController");

const router = express.Router();

// Public
router.get("/provider/:providerId", getProviderReviews);

// Customer
router.get("/my", protect, authorizeRoles("customer"), getMyReviews);
router.post("/", protect, authorizeRoles("customer"), createReview);
router.put("/:id", protect, authorizeRoles("customer"), updateReview);

// Provider
router.get("/received", protect, authorizeRoles("provider"), getReceivedReviews);

module.exports = router;