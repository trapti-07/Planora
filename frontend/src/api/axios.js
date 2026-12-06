import axios from 'axios';

export function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/^['"]|['"]$/g, '');
  if (!raw) {
    return '/api';
  }
  const normalized = raw.replace(/\/+$/, '');
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`;
}

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('planora_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && !currentPath.startsWith('/register')) {
        localStorage.removeItem('planora_token');
        localStorage.removeItem('planora_user');
        window.dispatchEvent(new Event('planora:unauthorized'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
