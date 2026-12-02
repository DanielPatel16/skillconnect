import axios from "axios";

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "http://localhost:5000/api",
  withCredentials: true, // needed so the login cookie is sent
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

// Turn any error into one simple, friendly message.
export function getErrorMessage(error) {
  if (error.response && error.response.data && error.response.data.message) {
    return error.response.data.message;
  }
  if (error.code === "ECONNABORTED") {
    return "The request took too long. Please try again.";
  }
  if (!error.response) {
    return "Cannot reach the server. Please check your connection and try again.";
  }
  return "Something went wrong. Please try again.";
}

// Put the server address in front of uploaded image urls.
export function fileUrl(path) {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  const origin = process.env.REACT_APP_API_ORIGIN || "http://localhost:5000";
  return `${origin}${path}`;
}

export default api;