import api from "./api";

// POST /api/providers/become (customers only)
export async function becomeProvider() {
  const response = await api.post("/providers/become");
  return response.data;
}

// GET /api/providers/profile -> { user, profile }
export async function getMyProviderProfile() {
  const response = await api.get("/providers/profile");
  return response.data.data;
}

// PUT /api/providers/profile -> { user, profile }
// payload: { name, bio, skills, experienceYears, location, serviceAreas, isAvailable }
export async function updateMyProviderProfile(payload) {
  const response = await api.put("/providers/profile", payload);
  return response.data.data;
}

// GET /api/providers/verification -> { status, submittedDetails, remarks, ... }
// status is "not_submitted" when nothing was sent yet.
export async function getMyVerification() {
  const response = await api.get("/providers/verification");
  return response.data.data.verification;
}

// POST /api/providers/verification
// payload: { fullName, businessName, phone, address }
export async function submitMyVerification(payload) {
  const response = await api.post("/providers/verification", payload);
  return response.data.data.verification;
}