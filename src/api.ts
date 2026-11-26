import axios from "axios";

export const API_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "https://kara-8bl6.vercel.app";

const API = axios.create({ baseURL: API_URL });

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// A stored token that the server rejects (expired, account removed or banned) ends the session.
API.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const hadToken = !!localStorage.getItem("token");
    const isAuthCall = /\/api\/(login|register|auth\/)/.test(err.config?.url || "");
    if (hadToken && !isAuthCall && (status === 401 || (status === 403 && /banned|suspended/i.test(err.response?.data?.message || "")))) {
      localStorage.removeItem("token");
      window.dispatchEvent(new CustomEvent("auth:expired"));
    }
    return Promise.reject(err);
  }
);

export default API;
