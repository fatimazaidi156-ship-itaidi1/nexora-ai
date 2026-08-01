'use client';

/**
 * Thin fetch wrapper around the Nexora AI backend (Modules 1-3). Handles
 * attaching the JWT access token, unwrapping the `{ success, data }`
 * response envelope, and normalizing errors. Tokens are persisted in
 * localStorage — fine for this reference frontend; a hardened production
 * deployment should move to httpOnly cookies + a server-side session.
 */

function resolveApiBase(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_BASE;
  if (envUrl) {
    const cleanUrl = envUrl.replace(/\/+$/, '');
    return cleanUrl.endsWith('/api/v1') ? cleanUrl : `${cleanUrl}/api/v1`;
  }
  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:3000/api/v1';
  }
  return '/api/v1';
}

const API_BASE = resolveApiBase();

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  tenantId: string | null;
}

function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('nexora_access_token');
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('nexora_user');
  return raw ? JSON.parse(raw) : null;
}

export function storeSession(user: AuthUser, tokens: AuthTokens) {
  localStorage.setItem('nexora_access_token', tokens.accessToken);
  localStorage.setItem('nexora_refresh_token', tokens.refreshToken);
  localStorage.setItem('nexora_user', JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem('nexora_access_token');
  localStorage.removeItem('nexora_refresh_token');
  localStorage.removeItem('nexora_user');
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const isFormData = options.body instanceof FormData;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(json.message || `Request failed (${res.status})`, res.status);
  }

  return (json.data !== undefined ? json.data : json) as T;
}

// ---------- Auth ----------

export async function login(email: string, password: string) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json();
  if (!res.ok) throw new ApiError(json.message || 'Login failed', res.status);
  const { user, tokens } = json.data;
  storeSession(user, tokens);
  return user as AuthUser;
}

export interface SignupInput {
  name: string;
  subdomain: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export async function signup(input: SignupInput) {
  const res = await fetch(`${API_BASE}/tenants/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  const json = await res.json();
  if (!res.ok) throw new ApiError(json.message || 'Signup failed', res.status);
  return json.data;
}

export { API_BASE };
