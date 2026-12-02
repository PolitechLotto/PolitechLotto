// Stand-in for the backend. Loads public/mock/db.json once and keeps it in memory.
// Writes (buying a coupon, admin edits) change the in-memory copy only: a page reload resets them.
// POL-53 replaces the functions in src/api/<service>.ts with real HTTP calls; pages do not import this file.

import type { MockDb } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Moves every timestamp by the same offset, so that `meta.generated_at` maps to `now`.
 * This keeps upcoming games in the future however old the snapshot is.
 */
export function shiftDates<T>(value: T, offsetMs: number): T {
	if (typeof value === "string") {
		if (ISO_DATETIME.test(value)) {
			return new Date(Date.parse(value) + offsetMs).toISOString() as T;
		}
		if (ISO_DATE.test(value)) {
			const days = Math.round(offsetMs / DAY_MS);
			return new Date(Date.parse(value) + days * DAY_MS)
				.toISOString()
				.slice(0, 10) as T;
		}
		return value;
	}
	if (Array.isArray(value)) {
		return value.map((item) => shiftDates(item, offsetMs)) as T;
	}
	if (value !== null && typeof value === "object") {
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [
				key,
				shiftDates(item, offsetMs),
			]),
		) as T;
	}
	return value;
}

let dbPromise: Promise<MockDb> | null = null;

async function loadDb(): Promise<MockDb> {
	const response = await fetch("/mock/db.json");
	if (!response.ok) {
		throw new Error(`Cannot load mock data: ${response.status}`);
	}
	const raw = (await response.json()) as MockDb;
	const offset = Date.now() - Date.parse(raw.meta.generated_at);
	return shiftDates(raw, offset);
}

export function getDb(): Promise<MockDb> {
	dbPromise ??= loadDb();
	return dbPromise;
}

const LATENCY_MS = 250;

/** Reads from the mock DB with a small delay, so loading states are visible. */
export async function query<T>(read: (db: MockDb) => T): Promise<T> {
	const db = await getDb();
	await new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
	return structuredClone(read(db));
}

/** Changes the mock DB. `write` may throw an ApiError to simulate a 4xx response. */
export const mutate = query;

export function newId(): string {
	return crypto.randomUUID();
}

export function nowIso(): string {
	return new Date().toISOString();
}
