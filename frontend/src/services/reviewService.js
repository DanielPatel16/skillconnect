import api from "./api";
import { getMyBookings } from "./bookingService";

const PAGE_SIZE = 50; // the server's maximum
const MAX_PAGES = 20; // safety stop

// GET /api/reviews/my -> { reviews, pagination }
export async function getMyReviews(params = {}) {
  const response = await api.get("/reviews/my", { params });
  return response.data.data;
}

// POST /api/reviews -> review
export async function createReview({ bookingId, rating, comment }) {
  const response = await api.post("/reviews", { bookingId, rating, comment });
  return response.data.data.review;
}

// PUT /api/reviews/:id -> review
export async function updateReview(id, { rating, comment }) {
  const response = await api.put(`/reviews/${encodeURIComponent(id)}`, {
    rating,
    comment,
  });
  return response.data.data.review;
}

// Reads every page so no booking or review is missed
async function loadAllPages(fetchPage, key) {
  const items = [];
  let page = 1;

  while (page <= MAX_PAGES) {
    const data = await fetchPage({ page, limit: PAGE_SIZE });
    items.push(...data[key]);
    if (page >= data.pagination.totalPages) break;
    page += 1;
  }

  return items;
}

export function getAllMyReviews() {
  return loadAllPages(getMyReviews, "reviews");
}

export function getAllCompletedBookings() {
  return loadAllPages(
    (params) => getMyBookings({ status: "completed", ...params }),
    "bookings"
  );
}