// auth service. Each function mocks one endpoint from POL-47; shapes follow the
// auth router on the pol-47 branch (auth/src/auth/handlers/handlers_v1.py).
// The real app keeps the tokens; the mock session only remembers who is logged in.

import { getDb, query } from "./mockDb";
import { clearSession, requireUserId } from "./session";
import { ApiError, type Role } from "./types";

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

/** POST /api/auth/v1/token:revoke (POL-70). Logs out; returns 204. */
export async function revokeToken(): Promise<void> {
	requireUserId();
	clearSession();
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

/** Demo helper for the role switcher (not an endpoint): the seeded player and admin. */
export async function getDemoUserIds() {
	const db = await getDb();
	return db.meta.current_user_ids;
}
