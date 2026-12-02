import api from "./api";

// GET /api/customers/profile -> { user: {id,name,email,role}, profile }
export async function getCustomerProfile() {
  const response = await api.get("/customers/profile");
  return response.data.data;
}

// PUT /api/customers/profile
// payload: { name, phone, bio, address: { street, city, state, postalCode, country } }
export async function updateCustomerProfile(payload) {
  const response = await api.put("/customers/profile", payload);
  return response.data.data;
}