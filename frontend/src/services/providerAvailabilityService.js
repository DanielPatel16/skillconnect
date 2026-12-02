import api from "./api";

// GET /api/providers/availability -> availability
// { weeklySchedule: [{ day, isAvailable, timeSlots: [{ startTime, endTime }] }],
//   blockedDates: ["YYYY-MM-DD"], timezone }
export async function getMyAvailability() {
  const response = await api.get("/providers/availability");
  return response.data.data.availability;
}

// PUT /api/providers/availability -> availability
// payload: { weeklySchedule, blockedDates }
export async function updateMyAvailability(payload) {
  const response = await api.put("/providers/availability", payload);
  return response.data.data.availability;
}