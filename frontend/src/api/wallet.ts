// wallet service. Each function mocks one endpoint from POL-49. The service is not
// built yet, so shapes follow the tickets (POL-91..96).

import { mutate, newId, nowIso, query } from "./mockDb";
import { getSession, requireAdmin, requireUserId } from "./session";
import {
	ApiError,
	type Transaction as DbTransaction,
	type Page,
	type TransactionType,
	type Wallet,
} from "./types";

export type { Wallet };

export type Transaction = Omit<DbTransaction, "user_id">;

export interface PublicWallet {
	user_id: string;
	balance: number;
	total_won: number;
}

export type LeaderboardSort = "total_won" | "balance";

export interface LeaderboardItem extends PublicWallet {
	rank: number;
}

export interface Leaderboard {
	items: LeaderboardItem[];
	total: number;
	/** The caller's rank; null for guests. */
	my_rank: number | null;
}

export interface TransactionParams {
	type?: TransactionType;
	/** ISO timestamps, filter on `created_at`. */
	from?: string;
	to?: string;
	limit?: number;
	offset?: number;
}

const toTransaction = ({ user_id: _, ...t }: DbTransaction): Transaction => t;

/** GET /api/wallet/v1/wallets/me (POL-91). */
export function getMyWallet(): Promise<Wallet> {
	const userId = requireUserId();
	return query((db) => {
		const wallet = db.wallet.wallets.find((w) => w.user_id === userId);
		if (!wallet) throw new ApiError(404, "Nie znaleziono portfela.");
		return wallet;
	});
}

/** GET /api/wallet/v1/wallets/me/transactions (POL-92). Newest first. */
export function listMyTransactions(
	params: TransactionParams = {},
): Promise<Page<Transaction>> {
	const userId = requireUserId();
	return query((db) => {
		if (params.from && params.to && params.from > params.to) {
			throw new ApiError(422, "Początek zakresu nie może być po jego końcu.");
		}
		const items = db.wallet.transactions
			.filter((t) => t.user_id === userId)
			.filter((t) => !params.type || t.type === params.type)
			.filter((t) => !params.from || t.created_at >= params.from)
			.filter((t) => !params.to || t.created_at <= params.to)
			.sort((a, b) => b.created_at.localeCompare(a.created_at))
			.map(toTransaction);
		const offset = params.offset ?? 0;
		return {
			items: items.slice(offset, offset + (params.limit ?? 50)),
			total: items.length,
		};
	});
}

/** GET /api/wallet/v1/wallets/{user_id} (POL-93). Public. */
export function getWallet(userId: string): Promise<PublicWallet> {
	return query((db) => {
		const wallet = db.wallet.wallets.find((w) => w.user_id === userId);
		if (!wallet) throw new ApiError(404, "Nie znaleziono portfela.");
		const { balance, total_won } = wallet;
		return { user_id: userId, balance, total_won };
	});
}

/**
 * GET /api/wallet/v1/leaderboard (POL-95). Public; `my_rank` is filled in when a
 * player is logged in. Ranks use RANK(), so ties share a place.
 */
export function getLeaderboard(
	params: { sort?: LeaderboardSort; limit?: number; offset?: number } = {},
): Promise<Leaderboard> {
	const sort = params.sort ?? "total_won";
	const callerId = getSession().userId;
	return query((db) => {
		// Deleted users drop out once wallet consumes user.deleted (ticket ambiguity).
		const active = new Set(
			db.auth.users
				.filter((u) => u.deleted_at === null && u.role === "player")
				.map((u) => u.id),
		);
		const sorted = db.wallet.wallets
			.filter((w) => active.has(w.user_id))
			.sort((a, b) => b[sort] - a[sort]);
		const ranked = sorted.map(({ user_id, balance, total_won }) => ({
			rank:
				sorted.filter(
					(w) => w[sort] > (sort === "balance" ? balance : total_won),
				).length + 1,
			user_id,
			balance,
			total_won,
		}));
		const offset = params.offset ?? 0;
		return {
			items: ranked.slice(offset, offset + (params.limit ?? 50)),
			total: ranked.length,
			my_rank: ranked.find((r) => r.user_id === callerId)?.rank ?? null,
		};
	});
}

/** POST /api/wallet/v1/wallets/{user_id}:adjust (POL-96). Admin only. */
export function adjustWallet(
	userId: string,
	body: { amount: number; description: string },
): Promise<{ balance: number; transaction: Transaction }> {
	return mutate((db) => {
		requireAdmin();
		if (body.amount === 0) throw new ApiError(422, "Kwota nie może być zerem.");
		const wallet = db.wallet.wallets.find((w) => w.user_id === userId);
		if (!wallet) throw new ApiError(404, "Nie znaleziono portfela.");
		if (wallet.balance + body.amount < 0) {
			throw new ApiError(422, "Saldo nie może spaść poniżej zera.");
		}
		wallet.balance += body.amount;
		wallet.updated_at = nowIso();
		const transaction: DbTransaction = {
			id: newId(),
			user_id: userId,
			amount: body.amount,
			balance_after: wallet.balance,
			type: "admin_adjustment",
			reference_id: null,
			created_at: nowIso(),
		};
		db.wallet.transactions.push(transaction);
		// The admin service logs this when it gets wallet.adjusted; the mock does it here.
		db.admin.admin_actions.push({
			id: newId(),
			admin_id: db.meta.current_user_ids.admin,
			action: "points_adjusted",
			target_type: "wallet",
			target_id: userId,
			description: body.description,
			created_at: nowIso(),
		});
		return { balance: wallet.balance, transaction: toTransaction(transaction) };
	});
}
