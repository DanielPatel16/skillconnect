import api from "./api";

// Uploads must be sent as multipart/form-data. The longer timeout is for
// slow connections (up to 5 pictures of 5 MB each).
const multipart = {
  headers: { "Content-Type": "multipart/form-data" },
  timeout: 60000,
};

// GET /api/providers/portfolio -> { portfolios }
export async function getMyPortfolioItems() {
  const response = await api.get("/providers/portfolio");
  return response.data.data;
}

// GET /api/providers/portfolio/:id -> portfolio
export async function getMyPortfolioItem(id) {
  const response = await api.get(
    `/providers/portfolio/${encodeURIComponent(id)}`
  );
  return response.data.data.portfolio;
}

// POST /api/providers/portfolio (FormData: title, description, projectDate, images)
export async function createPortfolioItem(formData) {
  const response = await api.post("/providers/portfolio", formData, multipart);
  return response.data.data.portfolio;
}

// PUT /api/providers/portfolio/:id (JSON: title, description, projectDate, isVisible)
export async function updatePortfolioItem(id, payload) {
  const response = await api.put(
    `/providers/portfolio/${encodeURIComponent(id)}`,
    payload
  );
  return response.data.data.portfolio;
}

// DELETE /api/providers/portfolio/:id
export async function deletePortfolioItem(id) {
  await api.delete(`/providers/portfolio/${encodeURIComponent(id)}`);
}

// POST /api/providers/portfolio/:id/images (FormData: images) -> portfolio
export async function addPortfolioImages(id, formData) {
  const response = await api.post(
    `/providers/portfolio/${encodeURIComponent(id)}/images`,
    formData,
    multipart
  );
  return response.data.data.portfolio;
}

// DELETE /api/providers/portfolio/:id/images/:imageId -> portfolio
export async function removePortfolioImage(id, imageId) {
  const response = await api.delete(
    `/providers/portfolio/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}`
  );
  return response.data.data.portfolio;
}