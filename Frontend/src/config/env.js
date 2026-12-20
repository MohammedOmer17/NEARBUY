const DEPLOYED_BACKEND_URL = 'https://nearbuy-1-2zao.onrender.com'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV ? '/api' : DEPLOYED_BACKEND_URL)
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || (
  import.meta.env.DEV
    ? (typeof window !== 'undefined' && window.location.hostname === 'localhost' ? 'http://localhost:3000' : '')
    : DEPLOYED_BACKEND_URL
)
