// Base URL of the backend API.
// Defaults to "/api", which is proxied to the backend by the Vite dev server
// (see vite.config.ts) and by nginx in the Docker image (see nginx.conf).
// Override at build time with VITE_API_URL, e.g. VITE_API_URL=https://api.example.com
export const API_URL: string = import.meta.env.VITE_API_URL || "/api";
