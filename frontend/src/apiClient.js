import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? "http://localhost:5000" : "");

const api = axios.create({ baseURL: baseURL.replace(/\/$/, "") });

export default api;
