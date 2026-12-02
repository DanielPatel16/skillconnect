const express = require("express");
const { getProviderPortfolio } = require("../controllers/portfolioController");

const router = express.Router();

router.get("/provider/:providerId", getProviderPortfolio);

module.exports = router;