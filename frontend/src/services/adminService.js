import api from "./api";

// ---- Overview ----

// GET /api/admin/analytics -> counts for the admin overview.
export async function getAdminAnalytics() {
  const response = await api.get("/admin/analytics");
  return response.data.data;
}

// ---- Users ----

// GET /api/admin/users?role=&accountStatus=&q=&page=&limit=
// Returns { users[], pagination }.
export async function getAdminUsers(params) {
  const response = await api.get("/admin/users", { params });
  return response.data.data;
}

// GET /api/admin/users/:id -> one user object.
export async function getAdminUserById(id) {
  const response = await api.get(`/admin/users/${id}`);
  return response.data.data.user;
}

// PATCH /api/admin/users/:id/status  body { status: "active" | "suspended" }
// Returns the updated user object.
export async function setAdminUserStatus(id, status) {
  const response = await api.patch(`/admin/users/${id}/status`, { status });
  return response.data.data.user;
}

// ---- Provider verification ----

// GET /api/admin/verifications?status=pending|approved|rejected|all&page=&limit=
// Returns { verifications[], pagination }.
export async function getAdminVerifications(params) {
  const response = await api.get("/admin/verifications", { params });
  return response.data.data;
}

// GET /api/admin/verifications/:id -> one verification (with provider summary).
export async function getAdminVerificationById(id) {
  const response = await api.get(`/admin/verifications/${id}`);
  return response.data.data.verification;
}

// PATCH /api/admin/verifications/:id/review
// decision: "approved" | "rejected". remarks are required for "rejected".
// Returns the updated verification (without the provider summary).
export async function reviewAdminVerification(id, decision, remarks) {
  const response = await api.patch(`/admin/verifications/${id}/review`, {
    decision,
    remarks,
  });
  return response.data.data.verification;
}

// ---- Categories ----

// GET /api/admin/categories -> array of ALL categories (active and inactive).
export async function getAdminCategories() {
  const response = await api.get("/admin/categories");
  return response.data.data.categories;
}

// POST /api/admin/categories  body { name, slug?, description?, displayOrder? }
export async function createAdminCategory(payload) {
  const response = await api.post("/admin/categories", payload);
  return response.data.data.category;
}

// PUT /api/admin/categories/:id  body: any of { name, description, displayOrder }
export async function updateAdminCategory(id, payload) {
  const response = await api.put(`/admin/categories/${id}`, payload);
  return response.data.data.category;
}

// PATCH /api/admin/categories/:id/status  body { isActive: true | false }
export async function setAdminCategoryStatus(id, isActive) {
  const response = await api.patch(`/admin/categories/${id}/status`, {
    isActive,
  });
  return response.data.data.category;
}

// ---- Services ----

// GET /api/admin/services?status=all|active|inactive&q=&page=&limit=
// Returns { services[], pagination }.
export async function getAdminServices(params) {
  const response = await api.get("/admin/services", { params });
  return response.data.data;
}

// PATCH /api/admin/services/:id/status  body { isActive: true | false }
// Returns the updated service.
export async function setAdminServiceStatus(id, isActive) {
  const response = await api.patch(`/admin/services/${id}/status`, {
    isActive,
  });
  return response.data.data.service;
}

// ---- Reviews ----

// GET /api/admin/reviews?status=all|pending|approved|rejected|hidden&page=&limit=
// Returns { reviews[], pagination }.
export async function getAdminReviews(params) {
  const response = await api.get("/admin/reviews", { params });
  return response.data.data;
}

// PATCH /api/admin/reviews/:id/moderate  body { status: "approved" | "rejected" | "hidden" }
// Returns { id, moderationStatus, moderatedAt } only.
export async function moderateAdminReview(id, status) {
  const response = await api.patch(`/admin/reviews/${id}/moderate`, { status });
  return response.data.data.review;
}

// ---- Reports ----

// GET /api/admin/reports?status=all|pending|under_review|resolved|dismissed&page=&limit=
// Returns { reports[], pagination }.
export async function getAdminReports(params) {
  const response = await api.get("/admin/reports", { params });
  return response.data.data;
}

// GET /api/admin/reports/:id -> one report (with reportedContent summary).
export async function getAdminReportById(id) {
  const response = await api.get(`/admin/reports/${id}`);
  return response.data.data.report;
}

// PATCH /api/admin/reports/:id/review
// status: "under_review" | "resolved" | "dismissed".
// remarks (at least 3 characters) are required for "resolved" and "dismissed".
// Returns the updated report (without the reportedContent summary).
export async function reviewAdminReport(id, status, remarks) {
  const body = { status };
  if (remarks) body.remarks = remarks;
  const response = await api.patch(`/admin/reports/${id}/review`, body);
  return response.data.data.report;
}

// ---- Bookings (read only) ----

// GET /api/admin/bookings?status=all|pending|accepted|rejected|completed|cancelled&page=&limit=
// Returns { bookings[], pagination }.
export async function getAdminBookings(params) {
  const response = await api.get("/admin/bookings", { params });
  return response.data.data;
}

// GET /api/admin/bookings/:id -> one booking with full details.
export async function getAdminBookingById(id) {
  const response = await api.get(`/admin/bookings/${id}`);
  return response.data.data.booking;
}

// ---- Contact messages ----

// GET /api/admin/contact-messages?status=all|new|in_progress|resolved|closed&page=&limit=
// Returns { messages[], pagination } (message text is cut to 150 characters).
export async function getAdminContactMessages(params) {
  const response = await api.get("/admin/contact-messages", { params });
  return response.data.data;
}

// GET /api/admin/contact-messages/:id -> one message with the full text.
export async function getAdminContactMessageById(id) {
  const response = await api.get(`/admin/contact-messages/${id}`);
  return response.data.data.message;
}

// PATCH /api/admin/contact-messages/:id  body { status?, adminNote? } (at least one)
// Returns the updated message.
export async function updateAdminContactMessage(id, payload) {
  const response = await api.patch(`/admin/contact-messages/${id}`, payload);
  return response.data.data.message;
}