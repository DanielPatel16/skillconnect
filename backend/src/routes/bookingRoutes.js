const express = require("express");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const {
  createBooking,
  getMyBookings,
  getProviderBookings,
  getBookingById,
  acceptBooking,
  rejectBooking,
  cancelBooking,
  completeBooking,
  updateBookingPayment,
} = require("../controllers/bookingController");

const router = express.Router();

router.post("/", protect, authorizeRoles("customer"), createBooking);
router.get("/my", protect, authorizeRoles("customer"), getMyBookings);
router.get("/provider", protect, authorizeRoles("provider"), getProviderBookings);
router.get("/:id", protect, getBookingById);

router.patch("/:id/accept", protect, authorizeRoles("provider"), acceptBooking);
router.patch("/:id/reject", protect, authorizeRoles("provider"), rejectBooking);
router.patch("/:id/cancel", protect, authorizeRoles("customer", "provider"), cancelBooking);
router.patch("/:id/complete", protect, authorizeRoles("provider"), completeBooking);
router.patch("/:id/payment", protect, authorizeRoles("provider"), updateBookingPayment);

module.exports = router;