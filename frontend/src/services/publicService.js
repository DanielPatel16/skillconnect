import api from "./api";

// Remove empty values so the URL stays clean (for example no "?q=&city=")
const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) =>
        value !== undefined && value !== null && String(value).trim() !== ""
    )
  );

// GET /api/categories -> array of categories
export async function getCategories() {
  const response = await api.get("/categories");
  return response.data.data.categories;
}

// GET /api/categories/:slug -> one category
export async function getCategoryBySlug(slug) {
  const response = await api.get(`/categories/${encodeURIComponent(slug)}`);
  return response.data.data.category;
}

// GET /api/services -> { services, pagination }
// params: q, category, city, minPrice, maxPrice, pricingType, sort, page, limit
export async function getServices(params) {
  const response = await api.get("/services", {
    params: cleanParams(params),
  });
  return response.data.data;
}

// GET /api/services/:id -> one service with provider summary
export async function getServiceById(id) {
  const response = await api.get(`/services/${encodeURIComponent(id)}`);
  return response.data.data.service;
}

// GET /api/availability/provider/:providerId
// -> { weeklySchedule, blockedDates, timezone, isAvailable }
export async function getProviderAvailability(providerId) {
  const response = await api.get(
    `/availability/provider/${encodeURIComponent(providerId)}`
  );
  return response.data.data.availability;
}

// GET /api/portfolio/provider/:providerId -> array of portfolio items
export async function getProviderPortfolio(providerId) {
  const response = await api.get(
    `/portfolio/provider/${encodeURIComponent(providerId)}`
  );
  return response.data.data.portfolios;
}

// GET /api/reviews/provider/:providerId -> { summary, reviews, pagination }
// params: page, limit
export async function getProviderReviews(providerId, params) {
  const response = await api.get(
    `/reviews/provider/${encodeURIComponent(providerId)}`,
    { params: cleanParams(params) }
  );
  return response.data.data;
}