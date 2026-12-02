const Review = require("../models/Review");
const ProviderProfile = require("../models/ProviderProfile");

// Recalculate a provider's rating from approved reviews and save it.
// Call this after every review is created, edited or moderated.
const recalculateProviderRating = async (providerId) => {
  const [result] = await Review.aggregate([
    { $match: { provider: providerId, moderationStatus: "approved" } },
    {
      $group: {
        _id: null,
        average: { $avg: "$rating" },
        count: { $sum: 1 },
      },
    },
  ]);

  const totalReviews = result ? result.count : 0;
  const averageRating = result ? Math.round(result.average * 10) / 10 : 0;

  await ProviderProfile.updateOne(
    { _id: providerId },
    { $set: { averageRating, totalReviews } }
  );

  return { averageRating, totalReviews };
};

module.exports = { recalculateProviderRating };