const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { submitContactMessage } = require("../controllers/contactController");

const router = express.Router();

// 5 messages per hour per IP, to reduce spam.
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many messages sent. Please try again later.",
  },
});

router.post("/", contactLimiter, submitContactMessage);

module.exports = router;