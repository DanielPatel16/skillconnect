const express = require("express");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const {
  getFavorites,
  addProviderFavorite,
  removeProviderFavorite,
  addServiceFavorite,
  removeServiceFavorite,
} = require("../controllers/favoriteController");

const router = express.Router();

// Favorites are for customers only
router.use(protect, authorizeRoles("customer"));

router.get("/", getFavorites);

router
  .route("/providers/:providerId")
  .post(addProviderFavorite)
  .delete(removeProviderFavorite);

router
  .route("/services/:serviceId")
  .post(addServiceFavorite)
  .delete(removeServiceFavorite);

module.exports = router;