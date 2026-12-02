import api from "./api";

const EMPTY_RESULT = {
  summary: {
    averageRating: 0,
    totalReviews: 0,
    breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  },
  reviews: [],
  pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
};

// GET /api/reviews/received -> { summary, reviews, pagination }
// params: page, limit
// The server answers 404 when the provider has no profile yet. That simply
// means "no reviews", so it is returned as an empty result.
export async function getReceivedReviews(params = {}) {
  try {
    const response = await api.get("/reviews/received", { params });
    return response.data.data;
  } catch (error) {
    if (error.response && error.response.status === 404) {
      return EMPTY_RESULT;
    }
    throw error;
  }
}