// auth service. Each function mocks one endpoint from POL-47; shapes follow the
// auth router on the pol-47 branch (auth/src/auth/handlers/handlers_v1.py).
// The real app keeps the tokens; the mock session only remembers who is logged in.

import { getDb, mutate, newId, nowIso, query } from "./mockDb";
import {
	clearSession,
	requireAdmin,
	requireUserId,
	setSession,
} from "./session";
import { ApiError, isOnline, type Role } from "./types";

export const DEMO_PASSWORD_HINT =
	"dowolnym hasłem o długości co najmniej 8 znaków";

/** `TokenOut`. */
export interface Tokens {
	access_token: string;
	refresh_token: string;
	token_type: "bearer";
	expires_in: number;
}

/** `UserOut`: returned by POST /users. */
export interface Account {
	id: string;
	email: string;
	username: string;
	role: Role;
	created_at: string;
}

/** `CurrentUserOut`: returned by GET /users/me. */
export interface CurrentUser extends Account {
	last_login_at: string | null;
}

/** `PublicUserOut`: returned by GET /users/{user_id}. */
export interface PublicUser {
	id: string;
	username: string;
	last_login_at: string | null;
	is_online: boolean;
}

/** `UserNameOut`: returned by GET /users:batchGet. */
export interface UserName {
	id: string;
	username: string;
}

/**
 * POST /api/auth/v1/token (POL-68). OAuth2 password form; `username` may also be
 * an email. In the mockup any password with 8+ characters is accepted.
 */
export async function login(form: {
	username: string;
	password: string;
}): Promise<Tokens> {
	const user = await mutate((db) => {
		const found = db.auth.users.find(
			(u) =>
				u.deleted_at === null &&
				(u.username === form.username || u.email === form.username),
		);
		if (!found || form.password.length < 8) {
			throw new ApiError(401, "Błędna nazwa użytkownika, e-mail lub hasło.");
		}
		found.last_login_at = nowIso();
		found.last_seen_at = nowIso();
		return found;
	});
	setSession({ role: user.role, userId: user.id });
	return {
		access_token: `mock-access-${user.id}`,
		refresh_token: `mock-refresh-${user.id}`,
		token_type: "bearer",
		expires_in: 900,
	};
}

/** POST /api/auth/v1/token:revoke (POL-70). Logs out; returns 204. */
export async function revokeToken(): Promise<void> {
	requireUserId();
	clearSession();
}

/**
 * POST /api/auth/v1/users (POL-67). Registers a player; does not log in. The
 * wallet service gives the signup bonus on user.registered; the mock does it here.
 */
export function register(body: {
	email: string;
	username: string;
	password: string;
}): Promise<Account> {
	return mutate((db) => {
		const taken = db.auth.users.find(
			(u) =>
				u.deleted_at === null &&
				(u.email === body.email.toLowerCase() || u.username === body.username),
		);
		if (taken) {
			throw new ApiError(
				409,
				taken.email === body.email.toLowerCase()
					? "Ten e-mail jest już zarejestrowany."
					: "Ta nazwa użytkownika jest już zajęta.",
			);
		}
		const created = {
			id: newId(),
			email: body.email.toLowerCase(),
			username: body.username,
			role: "player" as const,
			created_at: nowIso(),
		};
		db.auth.users.push({
			...created,
			last_login_at: null,
			last_seen_at: null,
			deleted_at: null,
		});
		db.wallet.wallets.push({
			user_id: created.id,
			balance: 1000,
			total_won: 0,
			updated_at: nowIso(),
		});
		db.wallet.transactions.push({
			id: newId(),
			user_id: created.id,
			amount: 1000,
			balance_after: 1000,
			type: "signup_bonus",
			reference_id: null,
			created_at: nowIso(),
		});
		return created;
	});
}

/** GET /api/auth/v1/users/me (POL-71). */
export function getMe(): Promise<CurrentUser> {
	const userId = requireUserId();
	return query((db) => {
		const user = db.auth.users.find((u) => u.id === userId);
		if (!user || user.deleted_at) {
			throw new ApiError(404, "Nie znaleziono użytkownika.");
		}
		const { id, email, username, role, created_at, last_login_at } = user;
		return { id, email, username, role, created_at, last_login_at };
	});
}

/** GET /api/auth/v1/users/{user_id} (POL-72). Public profile. */
export function getUser(userId: string): Promise<PublicUser> {
	return query((db) => {
		const user = db.auth.users.find(
			(u) => u.id === userId && u.deleted_at === null,
		);
		if (!user) throw new ApiError(404, "Nie znaleziono gracza.");
		return {
			id: user.id,
			username: user.username,
			last_login_at: user.last_login_at,
			is_online: isOnline(user.last_seen_at),
		};
	});
}

/**
 * GET /api/auth/v1/users:batchGet?ids= (POL-73). Public, max 200 IDs. Unknown and
 * deleted IDs are skipped.
 */
export function batchGetUsers(ids: string[]): Promise<UserName[]> {
	return query((db) => {
		if (ids.length > 200)
			throw new ApiError(422, "Najwyżej 200 identyfikatorów.");
		const wanted = new Set(ids);
		return db.auth.users
			.filter((u) => wanted.has(u.id) && u.deleted_at === null)
			.map(({ id, username }) => ({ id, username }));
	});
}

/** DELETE /api/auth/v1/users/{user_id} (POL-75). Admin only; returns 204. */
export function deleteUser(userId: string): Promise<void> {
	return mutate((db) => {
		requireAdmin();
		const user = db.auth.users.find((u) => u.id === userId);
		if (!user || user.deleted_at) {
			throw new ApiError(404, "Nie znaleziono użytkownika.");
		}
		user.deleted_at = nowIso();
	});
}

/** Demo helper for the role switcher (not an endpoint): the seeded player and admin. */
export async function getDemoUserIds() {
	const db = await getDb();
	return db.meta.current_user_ids;
}
