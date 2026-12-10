// Mocked auth state. The real app keeps the JWT here; the mockup keeps only who is "logged in".
// Saved in localStorage so a reload keeps the session.

import { useSyncExternalStore } from "react";
import { ApiError } from "./types";

export type SessionRole = "guest" | "player" | "admin";

export interface Session {
	role: SessionRole;
	userId: string | null;
	/** JWT from the auth service, sent by `http.ts` as a bearer token. The mock login sets none. */
	accessToken?: string | null;
}

const STORAGE_KEY = "politechlotto.session";
const GUEST: Session = { role: "guest", userId: null };

function read(): Session {
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		return stored ? (JSON.parse(stored) as Session) : GUEST;
	} catch {
		return GUEST;
	}
}

let current: Session = read();
const listeners = new Set<() => void>();

export function getSession(): Session {
	return current;
}

export function getAccessToken(): string | null {
	return current.accessToken ?? null;
}

export function setSession(next: Session): void {
	current = next;
	localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
	for (const listener of listeners) listener();
}

export function clearSession(): void {
	setSession(GUEST);
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function useSession(): Session {
	return useSyncExternalStore(subscribe, getSession, getSession);
}

/** Throws a 403 like the gateway would, unless an admin is logged in. */
export function requireAdmin(): void {
	if (current.role !== "admin") {
		throw new ApiError(403, "Tylko administrator ma dostęp do tych danych.");
	}
}

/** Returns the logged-in user's ID, or throws a 401 like the gateway would. */
export function requireUserId(): string {
	if (!current.userId) {
		throw new Error("401: nie zalogowano");
	}
	return current.userId;
}
