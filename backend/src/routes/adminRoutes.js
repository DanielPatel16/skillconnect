const express = require("express");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const {
  listVerifications,
  getVerification,
  reviewVerification,
} = require("../controllers/adminVerificationController");
const {
  listAllCategories,
  createCategory,
  updateCategory,
  setCategoryStatus,
} = require("../controllers/categoryController");
const {
  listReviews,
  moderateReview,
} = require("../controllers/adminReviewController");
const {
  listContactMessages,
  getContactMessage,
  updateContactMessage,
} = require("../controllers/adminContactController");
const {
  listUsers,
  getUser,
  setUserStatus,
} = require("../controllers/adminUserController");
const {
  listBookings,
  getBooking,
} = require("../controllers/adminBookingController");
const {
  listReports,
  getReport,
  reviewReport,
} = require("../controllers/adminReportController");
const {
  listServices,
  setServiceStatus,
} = require("../controllers/adminServiceController");
const { getAnalytics } = require("../controllers/adminAnalyticsController");

const router = express.Router();

// Every route in this file is for admins only
router.use(protect, authorizeRoles("admin"));

// Provider verification
router.get("/verifications", listVerifications);
router.get("/verifications/:id", getVerification);
router.patch("/verifications/:id/review", reviewVerification);

// Categories
router.route("/categories").get(listAllCategories).post(createCategory);
router.put("/categories/:id", updateCategory);
router.patch("/categories/:id/status", setCategoryStatus);

// Services (list all, activate / deactivate)
router.get("/services", listServices);
router.patch("/services/:id/status", setServiceStatus);

// Review moderation
router.get("/reviews", listReviews);
router.patch("/reviews/:id/moderate", moderateReview);

// Contact messages
router.get("/contact-messages", listContactMessages);
router.get("/contact-messages/:id", getContactMessage);
router.patch("/contact-messages/:id", updateContactMessage);

// User management
router.get("/users", listUsers);
router.get("/users/:id", getUser);
router.patch("/users/:id/status", setUserStatus);

// Booking monitoring (read only)
router.get("/bookings", listBookings);
router.get("/bookings/:id", getBooking);

// Reports
router.get("/reports", listReports);
router.get("/reports/:id", getReport);
router.patch("/reports/:id/review", reviewReport);

// Analytics
router.get("/analytics", getAnalytics);

module.exports = router;