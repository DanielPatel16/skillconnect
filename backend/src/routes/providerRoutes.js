const express = require("express");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const { uploadPortfolioImages } = require("../middleware/uploadMiddleware");
const {
  becomeProvider,
  getMyProfile,
  updateMyProfile,
} = require("../controllers/providerController");
const {
  submitVerification,
  getMyVerification,
} = require("../controllers/verificationController");
const {
  listMyServices,
  createService,
  getMyService,
  updateService,
  setServiceStatus,
} = require("../controllers/serviceController");
const {
  getMyAvailability,
  updateMyAvailability,
} = require("../controllers/availabilityController");
const {
  listMyPortfolio,
  createPortfolio,
  getMyPortfolio,
  updatePortfolio,
  deletePortfolio,
  addPortfolioImages,
  removePortfolioImage,
} = require("../controllers/portfolioController");

const router = express.Router();

router.use(protect);

// Only customers can switch to a provider account
router.post("/become", authorizeRoles("customer"), becomeProvider);

// Only providers can manage a provider profile
router
  .route("/profile")
  .get(authorizeRoles("provider"), getMyProfile)
  .put(authorizeRoles("provider"), updateMyProfile);

// Provider verification (provider only)
router
  .route("/verification")
  .get(authorizeRoles("provider"), getMyVerification)
  .post(authorizeRoles("provider"), submitVerification);

// Provider services (provider only)
router
  .route("/services")
  .get(authorizeRoles("provider"), listMyServices)
  .post(authorizeRoles("provider"), createService);

router
  .route("/services/:id")
  .get(authorizeRoles("provider"), getMyService)
  .put(authorizeRoles("provider"), updateService);

router.patch("/services/:id/status", authorizeRoles("provider"), setServiceStatus);

// Provider availability (provider only)
router
  .route("/availability")
  .get(authorizeRoles("provider"), getMyAvailability)
  .put(authorizeRoles("provider"), updateMyAvailability);

// Provider portfolio (provider only; role check runs before the upload)
router
  .route("/portfolio")
  .get(authorizeRoles("provider"), listMyPortfolio)
  .post(authorizeRoles("provider"), uploadPortfolioImages, createPortfolio);

router
  .route("/portfolio/:id")
  .get(authorizeRoles("provider"), getMyPortfolio)
  .put(authorizeRoles("provider"), updatePortfolio)
  .delete(authorizeRoles("provider"), deletePortfolio);

router.post(
  "/portfolio/:id/images",
  authorizeRoles("provider"),
  uploadPortfolioImages,
  addPortfolioImages
);

router.delete(
  "/portfolio/:id/images/:imageId",
  authorizeRoles("provider"),
  removePortfolioImage
);

module.exports = router;