import { getSession } from "@/lib/auth";

const API_BASE = import.meta.env.VITE_API_URL as string;

async function getAuthHeaders(): Promise<Record<string, string>> {
  const session = await getSession();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (session?.access_token) {
    headers["Authorization"] = `Bearer ${session.access_token}`;
  }
  return headers;
}

/** Generic backend call. Returns the parsed JSON body or throws. */
export async function apiPost<T = unknown>(
  path: string,
  body?: unknown
): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    const msg =
      (json as any)?.message ||
      (json as any)?.error ||
      `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return json as T;
}

/** GET request to the backend. Returns parsed JSON or throws. */
export async function apiGet<T = unknown>(path: string): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "GET",
    headers,
  });

  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    const msg =
      (json as any)?.message ||
      (json as any)?.error ||
      `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return json as T;
}

/** PATCH request to the backend. */
export async function apiPatch<T = unknown>(
  path: string,
  body?: unknown,
): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "PATCH",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    const msg =
      (json as any)?.message ||
      (json as any)?.error ||
      `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return json as T;
}

/** DELETE request (optional JSON body). */
export async function apiDelete<T = unknown>(
  path: string,
  body?: unknown,
): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "DELETE",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    const msg =
      (json as any)?.message ||
      (json as any)?.error ||
      `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return json as T;
}

/** POST multipart (do not set Content-Type — browser sets boundary). */
export async function apiPostFormData<T = unknown>(
  path: string,
  form: FormData,
): Promise<T> {
  const session = await getSession();
  const headers: Record<string, string> = {};
  if (session?.access_token) {
    headers["Authorization"] = `Bearer ${session.access_token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers,
    body: form,
  });

  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    const msg =
      (json as any)?.message ||
      (json as any)?.error ||
      `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return json as T;
}

/**
 * Opens a streaming SSE connection to the backend. Returns the raw Response
 * so the caller can read the body stream.
 */
export async function apiStream(
  path: string,
  body?: unknown
): Promise<Response> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return res;
}
