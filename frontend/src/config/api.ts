declare global {
  interface Window {
    __APP_CONFIG__?: {
      API_BASE_URL?: string;
    };
  }
}

/**
 * Resolves the API base URL from:
 * 1. Runtime container config (window.__APP_CONFIG__.API_BASE_URL)
 * 2. Vite build-time env (import.meta.env.VITE_API_BASE_URL)
 * 3. Empty string (relative same-origin requests, e.g., behind Nginx/Ingress)
 */
export function getApiBaseUrl(): string {
  const runtimeUrl = window.__APP_CONFIG__?.API_BASE_URL?.trim();
  if (runtimeUrl) {
    return runtimeUrl.replace(/\/+$/, '');
  }

  const buildTimeUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  if (buildTimeUrl) {
    return buildTimeUrl.replace(/\/+$/, '');
  }

  return '';
}
