const express = require("express");
const {
  listActiveCategories,
  getCategoryBySlug,
} = require("../controllers/categoryController");

const router = express.Router();

router.get("/", listActiveCategories);
router.get("/:slug", getCategoryBySlug);

module.exports = router;