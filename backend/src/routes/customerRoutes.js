const express = require("express");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const {
  getMyProfile,
  updateMyProfile,
} = require("../controllers/customerController");

const router = express.Router();

// Every route in this file is for logged-in customers only
router.use(protect, authorizeRoles("customer"));

router.route("/profile").get(getMyProfile).put(updateMyProfile);

module.exports = router;