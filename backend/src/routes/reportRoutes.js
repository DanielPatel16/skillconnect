const express = require("express");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const { createReport, getMyReports } = require("../controllers/reportController");

const router = express.Router();

// Customers and providers can report. Admins review reports instead.
router.use(protect, authorizeRoles("customer", "provider"));

router.post("/", createReport);
router.get("/my", getMyReports);

module.exports = router;