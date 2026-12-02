import api from "./api";

// POST /api/contact (public, limited to 5 messages per hour per IP)
export async function sendContactMessage({ name, email, subject, message }) {
  const response = await api.post("/contact", {
    name,
    email,
    subject,
    message,
  });
  return response.data.data;
}