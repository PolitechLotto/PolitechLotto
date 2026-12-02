import { useQuery } from "@tanstack/react-query";
import { batchGetUsers, getUser } from "#/api/auth";
import { countCoupons, listCoupons } from "#/api/betting";
import { useSession } from "#/api/session";
import { getWallet } from "#/api/wallet";

export const playerKeys = {
	user: (userId: string) => ["auth", "users", userId] as const,
	usernames: (ids: string[]) => ["auth", "users:batchGet", ids] as const,
	wallet: (userId: string) => ["wallet", "wallets", userId] as const,
	couponCounts: (ids: string[]) =>
		["betting", "statistics", "coupon-counts", ids] as const,
	wins: (userId: string) => ["betting", "coupons", userId, "won"] as const,
};

/**
 * Usernames by user ID, from GET /auth/v1/users:batchGet. Betting and wallet return
 * only user IDs, so every list that shows names goes through this.
 */
export function useUsernames(ids: string[]) {
	const unique = [...new Set(ids)].sort();
	const query = useQuery({
		queryKey: playerKeys.usernames(unique),
		queryFn: () => batchGetUsers(unique),
		enabled: unique.length > 0,
	});
	const names = new Map((query.data ?? []).map((u) => [u.id, u.username]));
	return {
		/** "Usunięty gracz" for IDs auth skipped (deleted users). */
		nameOf: (id: string) => names.get(id) ?? "Usunięty gracz",
		isLoading: query.isLoading,
	};
}

/** GET /betting/v1/statistics/coupon-counts for the given users. */
export function useCouponCounts(ids: string[]) {
	const unique = [...new Set(ids)].sort();
	const query = useQuery({
		queryKey: playerKeys.couponCounts(unique),
		queryFn: () => countCoupons(unique),
		enabled: unique.length > 0,
	});
	const counts = new Map(
		(query.data ?? []).map((c) => [c.user_id, c.coupons_count]),
	);
	return {
		countOf: (id: string) => counts.get(id),
		isLoading: query.isLoading,
	};
}

export interface PlayerWins {
	won: number;
	biggest: number;
}

/**
 * A player's public profile: GET /auth/v1/users/{id}, GET /wallet/v1/wallets/{id}
 * and the coupon count. Wins come from GET /betting/v1/coupons?status=won, which
 * needs a logged-in caller, so guests get `wins: undefined`.
 */
export function usePlayerProfile(userId: string) {
	const session = useSession();
	const user = useQuery({
		queryKey: playerKeys.user(userId),
		queryFn: () => getUser(userId),
	});
	const wallet = useQuery({
		queryKey: playerKeys.wallet(userId),
		queryFn: () => getWallet(userId),
	});
	const counts = useCouponCounts([userId]);
	const wins = useQuery({
		queryKey: playerKeys.wins(userId),
		queryFn: async (): Promise<PlayerWins> => {
			const { items } = await listCoupons({
				user_id: userId,
				status: "won",
				limit: 200,
			});
			return {
				won: items.length,
				biggest: Math.max(0, ...items.map((c) => c.points_won ?? 0)),
			};
		},
		enabled: session.userId !== null,
	});
	return {
		user: user.data,
		wallet: wallet.data,
		couponsPlayed: counts.countOf(userId),
		wins: wins.data,
		error: user.error,
		isLoading: user.isLoading,
	};
}
