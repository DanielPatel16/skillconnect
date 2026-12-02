const express = require("express");
const { getProviderAvailability } = require("../controllers/availabilityController");

const router = express.Router();

router.get("/provider/:providerId", getProviderAvailability);

module.exports = router;