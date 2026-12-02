import api from "./api";

// GET /api/bookings/my -> { bookings, pagination }
// params: status, page, limit
export async function getMyBookings(params = {}) {
  const response = await api.get("/bookings/my", { params });
  return response.data.data;
}

// GET /api/bookings/:id -> booking
export async function getBookingById(id) {
  const response = await api.get(`/bookings/${encodeURIComponent(id)}`);
  return response.data.data.booking;
}

// POST /api/bookings -> booking
// payload: { serviceId, date, startTime, endTime, location, details, payment }
export async function createBooking(payload) {
  const response = await api.post("/bookings", payload);
  return response.data.data.booking;
}

// PATCH /api/bookings/:id/cancel -> booking
export async function cancelBooking(id, reason) {
  const response = await api.patch(
    `/bookings/${encodeURIComponent(id)}/cancel`,
    { reason }
  );
  return response.data.data.booking;
}