import api from "./api";

// GET /api/favorites -> { providers, services, total }
export async function getFavorites() {
  const response = await api.get("/favorites");
  return response.data.data;
}

export async function addFavoriteService(serviceId) {
  await api.post(`/favorites/services/${encodeURIComponent(serviceId)}`);
}

export async function removeFavoriteService(serviceId) {
  await api.delete(`/favorites/services/${encodeURIComponent(serviceId)}`);
}

export async function addFavoriteProvider(providerId) {
  await api.post(`/favorites/providers/${encodeURIComponent(providerId)}`);
}

export async function removeFavoriteProvider(providerId) {
  await api.delete(`/favorites/providers/${encodeURIComponent(providerId)}`);
}