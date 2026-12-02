// wallet service. Each function mocks one endpoint from POL-49. The service is not
// built yet, so shapes follow the tickets (POL-91..96).

import { query } from "./mockDb";
import { requireUserId } from "./session";
import { ApiError, type Wallet } from "./types";

export type { Wallet };

/** GET /api/wallet/v1/wallets/me (POL-91). */
export function getMyWallet(): Promise<Wallet> {
	const userId = requireUserId();
	return query((db) => {
		const wallet = db.wallet.wallets.find((w) => w.user_id === userId);
		if (!wallet) throw new ApiError(404, "Nie znaleziono portfela.");
		return wallet;
	});
}
