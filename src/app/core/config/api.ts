const isLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

// Alamat dasar API backend (Go + Gin)
export const API_BASE_URL = isLocalhost
  ? 'http://localhost:8080/api/v1'
  : 'https://URL-BACKEND-VERCEL-ANDA.vercel.app/api/v1';