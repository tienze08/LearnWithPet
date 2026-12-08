const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8080").replace(/\/$/, "");

function clearExpiredSession() {
  localStorage.removeItem("vocapet_token");
  localStorage.removeItem("vocapet_refresh_token");
  if (window.location.pathname !== "/login" && window.location.pathname !== "/register") {
    window.location.assign("/login");
  }
}

/** An error answer; `kind` and `retryAfterSeconds` are only set for Gemini's 429 (see the backend's ErrorResponse). */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly kind?: "RATE_LIMIT" | "QUOTA" | "UNKNOWN",
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const request = (token: string | null) =>
    fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        ...(typeof FormData !== "undefined" && options?.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options?.headers,
      },
    });

  let response = await request(localStorage.getItem("vocapet_token"));

  if (response.status === 401 && endpoint !== "/api/auth/refresh") {
    const refreshToken = localStorage.getItem("vocapet_refresh_token");
    if (refreshToken) {
      const refreshResponse = await fetch(`${API_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (refreshResponse.ok) {
        const session = await refreshResponse.json();
        localStorage.setItem("vocapet_token", session.token);
        response = await request(session.token);
      } else {
        clearExpiredSession();
      }
    }
  }

  if (response.status === 401) {
    clearExpiredSession();
  }

  if (response.status === 204) {
    return null as T;
  }

  const text = await response.text();
  let data: { message?: string; kind?: ApiError["kind"]; retryAfterSeconds?: number } | null = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }

  if (!response.ok) {
    throw new ApiError(
      data?.message || `HTTP ${response.status} - Unknown error`,
      response.status,
      data?.kind,
      data?.retryAfterSeconds,
    );
  }

  return data as T;
}

export async function apiFetchBlob(endpoint: string): Promise<Blob> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    headers: { Authorization: `Bearer ${localStorage.getItem("vocapet_token") ?? ""}` },
  });
  if (response.status === 401) clearExpiredSession();
  if (!response.ok) throw new Error(`HTTP ${response.status} - Could not load PDF`);
  return response.blob();
}
