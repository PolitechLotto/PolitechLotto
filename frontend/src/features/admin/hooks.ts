import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import {
	type DailySummaryRow,
	type GameStatsRow,
	getReport,
	listPlayers,
	listReports,
	type OnlineStatus,
	type ReportType,
} from "#/api/admin";
import { deleteUser } from "#/api/auth";
import { adjustWallet } from "#/api/wallet";
import { useGameTypes } from "#/features/games/hooks";

/** A game stats report row with the game type name (from GET /lotto/v1/game-types). */
export type GameStatsRowWithName = GameStatsRow & { game_type_name: string };

export const adminKeys = {
	players: (params: object) => ["admin", "players", params] as const,
	latestReport: (type: ReportType) =>
		["admin", "reports", type, "latest"] as const,
};

/** GET /admin/v1/players. */
export const usePlayers = (params: {
	status: OnlineStatus;
	limit: number;
	offset: number;
}) =>
	useQuery({
		queryKey: adminKeys.players(params),
		queryFn: () => listPlayers(params),
		placeholderData: keepPreviousData,
	});

/** The newest report of a type: GET /admin/v1/reports?type=&limit=1, then GET /reports/{id}. */
async function latestReport(type: ReportType) {
	const { items } = await listReports({ type, limit: 1 });
	return items[0] ? getReport(items[0].id) : null;
}

const isDailyRow = (row: object): row is DailySummaryRow => "day" in row;
const isGameStatsRow = (row: object): row is GameStatsRow =>
	"coupons_sold" in row;

/**
 * Data for the statistics page: the newest daily summary and game stats reports.
 * The page filters the daily rows by the picked date range; generating a report per
 * range (POST /reports) is an open question in POL-102.
 */
export function useStatistics() {
	const daily = useQuery({
		queryKey: adminKeys.latestReport("daily_summary"),
		queryFn: () => latestReport("daily_summary"),
	});
	const games = useQuery({
		queryKey: adminKeys.latestReport("game_stats"),
		queryFn: () => latestReport("game_stats"),
	});
	const gameTypes = useGameTypes({ includeInactive: true });
	const nameOf = (id: string) =>
		gameTypes.data?.find((gt) => gt.id === id)?.name ?? "Nieznana";
	return {
		data:
			daily.data !== undefined && games.data !== undefined && gameTypes.data
				? {
						period_from: daily.data?.period_from ?? "",
						period_to: daily.data?.period_to ?? "",
						daily: (daily.data?.rows ?? [])
							.filter(isDailyRow)
							.sort((a, b) => a.day.localeCompare(b.day)),
						games: (games.data?.rows ?? []).filter(isGameStatsRow).map(
							(row): GameStatsRowWithName => ({
								...row,
								game_type_name: nameOf(row.game_type_id),
							}),
						),
					}
				: undefined,
		isLoading: daily.isLoading || games.isLoading || gameTypes.isLoading,
		error: daily.error ?? games.error,
	};
}

/** POST /wallet/v1/wallets/{id}:adjust. */
export function useAdjustPoints() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: {
			userId: string;
			amount: number;
			description: string;
		}) =>
			adjustWallet(input.userId, {
				amount: input.amount,
				description: input.description,
			}),
		onSuccess: () => queryClient.invalidateQueries(),
	});
}

/** DELETE /auth/v1/users/{id}. */
export function useDeletePlayer() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: deleteUser,
		onSuccess: () => queryClient.invalidateQueries(),
	});
}
