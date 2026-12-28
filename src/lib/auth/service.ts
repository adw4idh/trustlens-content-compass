const API_BASE = "http://127.0.0.1:8002";
const TOKEN_KEY = "trustlens_access_token";

export interface AuthUser {
  id: number;
  email: string;
  role: string;
  is_active: boolean;
  created_at?: string;
}

interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: AuthUser;
}

interface ApiError {
  detail?: string;
}

function getErrorMessage(data: ApiError, fallback: string): string {
  if (typeof data.detail === "string") {
    return data.detail;
  }

  return fallback;
}

async function readResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      getErrorMessage(data as ApiError, `Request failed (${response.status})`)
    );
  }

  return data as T;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;

  return localStorage.getItem(TOKEN_KEY);
}

function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function register(
  email: string,
  password: string
): Promise<AuthUser> {
  const response = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  const data = await readResponse<{ user: AuthUser }>(response);

  return data.user;
}

export async function login(
  email: string,
  password: string
): Promise<AuthUser> {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  const data = await readResponse<AuthResponse>(response);

  saveToken(data.access_token);

  return data.user;
}

export async function getCurrentUser(): Promise<AuthUser> {
  const token = getToken();

  if (!token) {
    throw new Error("Please log in to continue.");
  }

  const response = await fetch(`${API_BASE}/auth/me`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  try {
    const data = await readResponse<{ user: AuthUser }>(response);
    return data.user;
  } catch (error) {
    if (response.status === 401) {
      clearToken();
    }

    throw error;
  }
}

export async function logout(): Promise<void> {
  const token = getToken();

  try {
    if (token) {
      await fetch(`${API_BASE}/auth/logout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    }
  } finally {
    clearToken();
  }
}

export async function authenticatedFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = getToken();

  if (!token) {
    throw new Error("Please log in to continue.");
  }

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);

  return fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
}
