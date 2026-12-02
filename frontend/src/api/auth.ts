// auth service. Each function mocks one endpoint from POL-47; shapes follow the
// auth router on the pol-47 branch (auth/src/auth/handlers/handlers_v1.py).
// The real app keeps the tokens; the mock session only remembers who is logged in.

import { getDb } from "./mockDb";

/** Demo helper for the role switcher (not an endpoint): the seeded player and admin. */
export async function getDemoUserIds() {
	const db = await getDb();
	return db.meta.current_user_ids;
}
