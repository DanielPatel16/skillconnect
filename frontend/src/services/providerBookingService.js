import api from "./api";

// GET /api/bookings/provider -> { bookings, pagination }
// params: status, page, limit
export async function getProviderBookings(params = {}) {
  const response = await api.get("/bookings/provider", { params });
  return response.data.data;
}

// GET /api/bookings/:id -> booking (works for the provider of that booking)
export async function getProviderBookingById(id) {
  const response = await api.get(`/bookings/${encodeURIComponent(id)}`);
  return response.data.data.booking;
}

// PATCH /api/bookings/:id/accept -> booking
export async function acceptBooking(id) {
  const response = await api.patch(`/bookings/${encodeURIComponent(id)}/accept`);
  return response.data.data.booking;
}

// PATCH /api/bookings/:id/reject -> booking (reason is required, 3-500)
export async function rejectBooking(id, reason) {
  const response = await api.patch(
    `/bookings/${encodeURIComponent(id)}/reject`,
    { reason }
  );
  return response.data.data.booking;
}

// PATCH /api/bookings/:id/cancel -> booking (provider: accepted only, reason required)
export async function cancelBookingAsProvider(id, reason) {
  const response = await api.patch(
    `/bookings/${encodeURIComponent(id)}/cancel`,
    { reason }
  );
  return response.data.data.booking;
}

// PATCH /api/bookings/:id/complete -> booking (accepted only, after the start time)
export async function completeBooking(id) {
  const response = await api.patch(
    `/bookings/${encodeURIComponent(id)}/complete`
  );
  return response.data.data.booking;
}

// PATCH /api/bookings/:id/payment -> booking
// payload: { method, note, status } (offline payment note only)
export async function updateBookingPayment(id, payload) {
  const response = await api.patch(
    `/bookings/${encodeURIComponent(id)}/payment`,
    payload
  );
  return response.data.data.booking;
}