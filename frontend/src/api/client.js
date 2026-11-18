import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('eyvora_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    if (status === 401) {
      // Token invalid/expired: clear local auth state markers.
      localStorage.removeItem('eyvora_token');
      localStorage.removeItem('eyvora_user');
    }
    const message =
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      (typeof error?.response?.data === 'string' ? error.response.data : null) ||
      error?.message ||
      'Something went wrong. Please try again.';
    return Promise.reject({ ...error, message, status, data: error?.response?.data });
  }
);

export const getErrorMessage = (err, fallback = 'Something went wrong. Please try again.') =>
  err?.message || err?.response?.data?.message || fallback;

export default api;
