// Base HTTP client for the backend. Every request goes to /api on the same origin:
// the gateway in production, the Vite dev proxy in development (see vite.config.ts).
// The service modules in src/api/ call this once POL-53 replaces their mock data.

import { getAccessToken } from "./session";
import { ApiError } from "./types";

export const API_BASE = "/api";

export type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
	method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
	/** Added to the URL; `null` and `undefined` values are left out. */
	query?: Record<string, QueryValue | QueryValue[]>;
	/** Sent as JSON. */
	body?: unknown;
	headers?: Record<string, string>;
	/** Pass TanStack Query's `signal` so that cancelled queries abort the request. */
	signal?: AbortSignal;
}

/** Builds `/api<path>?<query>`. `path` starts with the service, e.g. `/wallet/v1/wallets/me`. */
export function buildUrl(
	path: string,
	query?: RequestOptions["query"],
): string {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(query ?? {})) {
		for (const item of Array.isArray(value) ? value : [value]) {
			if (item !== null && item !== undefined) params.append(key, String(item));
		}
	}
	const search = params.toString();
	return `${API_BASE}${path}${search ? `?${search}` : ""}`;
}

/**
 * Reads the error message from a failed response. Services (FastAPI) and the gateway
 * answer `{ "detail": "..." }`; validation errors answer `{ "detail": [{ "msg": "..." }] }`.
 */
async function errorMessage(response: Response): Promise<string> {
	const fallback = `${response.status} ${response.statusText}`.trim();
	let data: unknown;
	try {
		data = await response.json();
	} catch {
		return fallback;
	}
	const detail = (data as { detail?: unknown } | null)?.detail;
	if (typeof detail === "string" && detail) return detail;
	if (Array.isArray(detail)) {
		const messages = detail
			.map((item) => (item as { msg?: unknown } | null)?.msg)
			.filter((msg): msg is string => typeof msg === "string");
		if (messages.length) return messages.join("; ");
	}
	return fallback;
}

/**
 * Calls the backend and returns the parsed JSON body (`undefined` for an empty body).
 * Attaches the access token when one is stored. Throws `ApiError` for a non-2xx status.
 */
export async function http<T>(
	path: string,
	options: RequestOptions = {},
): Promise<T> {
	const { method = "GET", query, body, signal } = options;
	const headers: Record<string, string> = {
		Accept: "application/json",
		...options.headers,
	};
	const token = getAccessToken();
	if (token) headers.Authorization = `Bearer ${token}`;
	if (body !== undefined) headers["Content-Type"] = "application/json";

	const response = await fetch(buildUrl(path, query), {
		method,
		headers,
		body: body === undefined ? undefined : JSON.stringify(body),
		signal,
	});

	if (!response.ok) {
		throw new ApiError(response.status, await errorMessage(response));
	}
	const text = await response.text();
	return (text ? JSON.parse(text) : undefined) as T;
}

type Options = Omit<RequestOptions, "method" | "body">;

export const api = {
	get: <T>(path: string, options?: Options) => http<T>(path, options),
	post: <T>(path: string, body?: unknown, options?: Options) =>
		http<T>(path, { ...options, method: "POST", body }),
	put: <T>(path: string, body?: unknown, options?: Options) =>
		http<T>(path, { ...options, method: "PUT", body }),
	patch: <T>(path: string, body?: unknown, options?: Options) =>
		http<T>(path, { ...options, method: "PATCH", body }),
	delete: <T>(path: string, options?: Options) =>
		http<T>(path, { ...options, method: "DELETE" }),
};
