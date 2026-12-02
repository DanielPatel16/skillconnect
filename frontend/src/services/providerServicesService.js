import api from "./api";

// GET /api/providers/services -> { services }
export async function getMyServices() {
  const response = await api.get("/providers/services");
  return response.data.data;
}

// GET /api/providers/services/:id -> service
export async function getMyService(id) {
  const response = await api.get(
    `/providers/services/${encodeURIComponent(id)}`
  );
  return response.data.data.service;
}

// POST /api/providers/services -> service
// payload: { category, title, description, pricingType, price, serviceAreas }
export async function createMyService(payload) {
  const response = await api.post("/providers/services", payload);
  return response.data.data.service;
}

// PUT /api/providers/services/:id -> service
export async function updateMyService(id, payload) {
  const response = await api.put(
    `/providers/services/${encodeURIComponent(id)}`,
    payload
  );
  return response.data.data.service;
}

// PATCH /api/providers/services/:id/status -> service
export async function setMyServiceStatus(id, isActive) {
  const response = await api.patch(
    `/providers/services/${encodeURIComponent(id)}/status`,
    { isActive }
  );
  return response.data.data.service;
}