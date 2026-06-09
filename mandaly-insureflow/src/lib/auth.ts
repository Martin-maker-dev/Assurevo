/**
 * Auth abstraction layer.
 *
 * All auth MUTATIONS (sign-in, sign-up, sign-out, password reset, password update)
 * go through the NestJS backend at VITE_API_URL/auth/*.
 *
 * Session state (getUser, getSession, onAuthStateChange) is still managed locally
 * by the Supabase client so that token refresh and PKCE flows continue to work
 * without changes. The supabase client is only imported here; no other file should
 * import it directly for auth purposes.
 */

import { supabase } from "@/integrations/supabase/client";

const API_BASE = import.meta.env.VITE_API_URL as string;

async function authPost<T = unknown>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: unknown;
  try { json = JSON.parse(text); } catch { json = { message: text }; }
  if (!res.ok) {
    throw new Error((json as any)?.message || (json as any)?.error || `HTTP ${res.status}`);
  }
  return json as T;
}

async function authGet<T = unknown>(path: string, token: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const text = await res.text();
  let json: unknown;
  try { json = JSON.parse(text); } catch { json = { message: text }; }
  if (!res.ok) {
    throw new Error((json as any)?.message || (json as any)?.error || `HTTP ${res.status}`);
  }
  return json as T;
}

// --- Session readers (kept local for performance, Supabase manages refresh) ---

export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

export async function getUser() {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function getUserWithError() {
  return supabase.auth.getUser();
}

export function onAuthStateChange(
  callback: Parameters<typeof supabase.auth.onAuthStateChange>[0],
) {
  return supabase.auth.onAuthStateChange(callback);
}

// --- Auth mutations (go through NestJS backend) ---

export async function signIn(email: string, password: string) {
  const result = await authPost<{ user: any; session: any }>("/auth/sign-in", { email, password });
  if (result.session) {
    await supabase.auth.setSession({
      access_token: result.session.access_token,
      refresh_token: result.session.refresh_token,
    });
  }
  return result;
}

export async function signUp(
  email: string,
  password: string,
  options?: { emailRedirectTo?: string; data?: Record<string, unknown> },
) {
  return authPost<{ user: any; session: any }>("/auth/sign-up", {
    email,
    password,
    emailRedirectTo: options?.emailRedirectTo,
    data: options?.data,
  });
}

export async function signOut() {
  const session = await getSession();
  if (session?.access_token) {
    try {
      await fetch(`${API_BASE}/auth/sign-out`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
    } catch {
      // ignore — local sign-out below will handle it
    }
  }
  await supabase.auth.signOut();
}

export async function resetPasswordForEmail(email: string, redirectTo: string) {
  return authPost<{ success: boolean }>("/auth/reset-password", { email, redirectTo });
}

export async function updatePassword(password: string) {
  const session = await getSession();
  if (!session?.access_token) throw new Error("Not authenticated");
  const res = await fetch(`${API_BASE}/auth/update-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ password }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.message || `HTTP ${res.status}`);
  return json;
}

export async function updateUserMeta(updates: { data?: Record<string, unknown>; email?: string }) {
  const session = await getSession();
  if (!session?.access_token) throw new Error("Not authenticated");
  const res = await fetch(`${API_BASE}/auth/update-user`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(updates),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.message || `HTTP ${res.status}`);
  return json;
}

export async function refreshSession(refreshToken: string) {
  return authPost<{ user: any; session: any }>("/auth/refresh", { refresh_token: refreshToken });
}

export async function resend(email: string, type: "signup" | "email_change") {
  return authPost<{ success: boolean }>("/auth/resend", { email, type });
}

export async function verifyOtp(params: {
  token_hash?: string;
  token?: string;
  email?: string;
  type: string;
}) {
  const result = await authPost<{ user: any; session: any }>("/auth/verify-otp", params);
  if (result.session) {
    await supabase.auth.setSession({
      access_token: result.session.access_token,
      refresh_token: result.session.refresh_token,
    });
  }
  return result;
}

export async function exchangeCodeForSession(urlOrCode: string) {
  // PKCE exchange must be done by the Supabase client (it holds the code_verifier in sessionStorage).
  // We delegate directly to it here.
  return supabase.auth.exchangeCodeForSession(urlOrCode);
}

export async function setSession(tokens: { access_token: string; refresh_token: string }) {
  return supabase.auth.setSession(tokens);
}
