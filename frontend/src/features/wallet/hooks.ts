import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSession } from "#/api/session";
import {
	getLeaderboard,
	getMyWallet,
	type LeaderboardItem,
	type LeaderboardSort,
	listMyTransactions,
	type TransactionParams,
} from "#/api/wallet";
import { useCouponCounts, useUsernames } from "#/features/players/hooks";

export const walletKeys = {
	mine: (userId: string | null) => ["wallet", "me", userId] as const,
	transactions: (userId: string | null, params: TransactionParams) =>
		["wallet", "transactions", userId, params] as const,
	leaderboard: (userId: string | null, sort: LeaderboardSort) =>
		["wallet", "leaderboard", userId, sort] as const,
};

/** GET /wallet/v1/wallets/me. */
export function useMyWallet() {
	const session = useSession();
	return useQuery({
		queryKey: walletKeys.mine(session.userId),
		queryFn: getMyWallet,
		enabled: session.role === "player",
	});
}

/** GET /wallet/v1/wallets/me/transactions. */
export function useMyTransactions(params: TransactionParams) {
	const session = useSession();
	return useQuery({
		queryKey: walletKeys.transactions(session.userId, params),
		queryFn: () => listMyTransactions(params),
		enabled: session.role === "player",
		placeholderData: keepPreviousData,
	});
}

export type LeaderboardEntry = LeaderboardItem & {
	username: string;
	/** "Ilość gier", from betting's coupon counts. */
	coupons_played: number | undefined;
};

/**
 * GET /wallet/v1/leaderboard (top 100), with usernames from auth's batchGet and
 * game counts from betting's coupon-counts.
 */
export function useLeaderboard(sort: LeaderboardSort) {
	const session = useSession();
	const board = useQuery({
		queryKey: walletKeys.leaderboard(session.userId, sort),
		queryFn: () => getLeaderboard({ sort, limit: 100 }),
	});
	const ids = board.data?.items.map((i) => i.user_id) ?? [];
	const names = useUsernames(ids);
	const counts = useCouponCounts(ids);
	const entries =
		board.data && !names.isLoading
			? board.data.items.map(
					(i): LeaderboardEntry => ({
						...i,
						username: names.nameOf(i.user_id),
						coupons_played: counts.countOf(i.user_id),
					}),
				)
			: undefined;
	return {
		data: entries,
		myRank: board.data?.my_rank ?? null,
		isLoading: board.isLoading || names.isLoading,
	};
}
