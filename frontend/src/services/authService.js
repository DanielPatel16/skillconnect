import api from "./api";

// Each function returns the user object (or nothing for logout).
// Errors are thrown so the page can show a friendly message
// with getErrorMessage(error).

export async function registerUser({ name, email, password, role }) {
  const response = await api.post("/auth/register", {
    name,
    email,
    password,
    role,
  });
  return response.data.data.user;
}

export async function loginUser({ email, password }) {
  const response = await api.post("/auth/login", { email, password });
  return response.data.data.user;
}

export async function logoutUser() {
  await api.post("/auth/logout");
}

export async function getCurrentUser() {
  const response = await api.get("/auth/me");
  return response.data.data.user;
}