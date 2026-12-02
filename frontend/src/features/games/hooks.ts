import {
	skipToken,
	useMutation,
	useQueries,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import {
	cancelGame,
	createGame,
	createGameSchedule,
	createGameType,
	disableGameSchedule,
	disableGameType,
	type Game,
	type GameTypeBody,
	type GameTypeSummary,
	type GameTypeWithTiers,
	getGame,
	getGameType,
	getNumberStatistics,
	type ListGamesParams,
	listGameSchedules,
	listGames,
	listGameTypes,
	updateGameSchedule,
	updateGameType,
} from "#/api/lotto";
import { useSession } from "#/api/session";
import type { GameSchedule } from "#/api/types";

/** A game with its game type summary: what GET /games/{id} returns, and what lists are joined into. */
export type GameWithType = Game & { game_type: GameTypeSummary };

/** A game type with its recurring schedule, for the admin pages. */
export type GameTypeDetails = GameTypeWithTiers & {
	schedule: GameSchedule | null;
};

/** What the game type form edits: the POST/PUT body plus the schedule and the active flag. */
export type GameTypeFormValues = GameTypeBody & {
	is_active: boolean;
	/** null: no recurring schedule, only one-time draws. */
	interval_minutes: number | null;
};

export const gameKeys = {
	all: ["lotto"] as const,
	types: (includeInactive: boolean) =>
		[...gameKeys.all, "game-types", { includeInactive }] as const,
	type: (id: string) => [...gameKeys.all, "game-type", id] as const,
	schedules: () => [...gameKeys.all, "game-schedules"] as const,
	list: (params: ListGamesParams) =>
		[...gameKeys.all, "games", params] as const,
	game: (id: string) => [...gameKeys.all, "game", id] as const,
	numbers: (gameTypeId: string) =>
		[...gameKeys.all, "statistics", "numbers", gameTypeId] as const,
};

const summary = ({
	id,
	name,
	number_pool_size,
	number_pick_count,
}: GameTypeSummary): GameTypeSummary => ({
	id,
	name,
	number_pool_size,
	number_pick_count,
});

/** GET /game-types. Admins can include inactive types. */
export function useGameTypes({ includeInactive = false } = {}) {
	return useQuery({
		queryKey: gameKeys.types(includeInactive),
		queryFn: () => listGameTypes({ include_inactive: includeInactive }),
	});
}

export const useGameType = (id: string) =>
	useQuery({ queryKey: gameKeys.type(id), queryFn: () => getGameType(id) });

/**
 * Game types by ID, for joining games. The public list has active types only, so
 * types of older games that were disabled are fetched one by one.
 */
function useGameTypeLookup(ids: string[]) {
	const list = useGameTypes();
	const known = new Map<string, GameTypeSummary>(
		(list.data ?? []).map((gt) => [gt.id, summary(gt)]),
	);
	const missing = list.data
		? [...new Set(ids)].filter((id) => !known.has(id))
		: [];
	const extra = useQueries({
		queries: missing.map((id) => ({
			queryKey: gameKeys.type(id),
			queryFn: () => getGameType(id),
		})),
	});
	for (const q of extra) if (q.data) known.set(q.data.id, summary(q.data));
	return {
		lookup: known,
		isLoading: list.isLoading || extra.some((q) => q.isLoading),
	};
}

/** GET /games, each game joined with its game type. */
export function useGames(params: ListGamesParams) {
	const page = useQuery({
		queryKey: gameKeys.list(params),
		queryFn: () => listGames(params),
	});
	const types = useGameTypeLookup(
		page.data?.games.map((g) => g.game_type_id) ?? [],
	);
	const games =
		page.data && !types.isLoading
			? page.data.games.flatMap((g): GameWithType[] => {
					const gameType = types.lookup.get(g.game_type_id);
					return gameType ? [{ ...g, game_type: gameType }] : [];
				})
			: undefined;
	return {
		data: games,
		total: page.data?.total ?? 0,
		isLoading: page.isLoading || types.isLoading,
		error: page.error,
	};
}

/** The next scheduled game of every game type: the earliest of GET /games?status=scheduled per type. */
export function useUpcomingGames() {
	const games = useGames({ status: "scheduled", limit: 100 });
	const seen = new Set<string>();
	const data = games.data?.filter((g) => {
		if (seen.has(g.game_type_id)) return false;
		seen.add(g.game_type_id);
		return true;
	});
	return { ...games, data };
}

/** GET /games/{id}: already includes the game type summary. */
export const useGame = (id: string) =>
	useQuery({ queryKey: gameKeys.game(id), queryFn: () => getGame(id) });

/** GET /statistics/numbers. The endpoint is public; the UI shows it to admins only. */
export function useNumberStatistics(gameTypeId: string | undefined) {
	const session = useSession();
	return useQuery({
		queryKey: gameKeys.numbers(gameTypeId ?? ""),
		queryFn:
			gameTypeId && session.role === "admin"
				? () => getNumberStatistics({ game_type_id: gameTypeId })
				: skipToken,
	});
}

/** GET /game-types?include_inactive=true joined with GET /game-schedules. Admin only. */
export function useAdminGameTypes() {
	const types = useGameTypes({ includeInactive: true });
	const schedules = useQuery({
		queryKey: gameKeys.schedules(),
		queryFn: () => listGameSchedules(),
	});
	const data = types.data?.map(
		(gt): GameTypeDetails => ({
			...gt,
			schedule:
				schedules.data?.find((s) => s.game_type_id === gt.id && s.is_active) ??
				null,
		}),
	);
	return {
		data,
		isLoading: types.isLoading || schedules.isLoading,
		error: types.error ?? schedules.error,
	};
}

/** One game type with its active schedule, for the edit form. */
export function useAdminGameType(id: string) {
	const all = useAdminGameTypes();
	return { ...all, data: all.data?.find((gt) => gt.id === id) };
}

const nextDrawAt = (intervalMinutes: number) =>
	new Date(Date.now() + intervalMinutes * 60_000).toISOString();

/**
 * Saves the game type form. The backend splits this into several calls:
 * POST/PUT /game-types, then POST/PUT/:disable on /game-schedules, then
 * :disable on the game type when it was switched off. There is no endpoint to
 * enable a game type again (open question in POL-80).
 */
export function useSaveGameType(existing?: GameTypeDetails) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async ({
			is_active,
			interval_minutes,
			...body
		}: GameTypeFormValues) => {
			const gameType = existing
				? await updateGameType(existing.id, body)
				: await createGameType(body);
			const schedule = existing?.schedule ?? null;
			if (interval_minutes && schedule) {
				if (interval_minutes !== schedule.interval_minutes) {
					await updateGameSchedule(schedule.id, {
						interval_minutes,
						next_game_at:
							Date.parse(schedule.next_game_at) > Date.now()
								? schedule.next_game_at
								: nextDrawAt(interval_minutes),
					});
				}
			} else if (interval_minutes && gameType.is_active && is_active) {
				await createGameSchedule({
					game_type_id: gameType.id,
					interval_minutes,
					next_game_at: nextDrawAt(interval_minutes),
				});
			} else if (!interval_minutes && schedule) {
				await disableGameSchedule(schedule.id);
			}
			if (!is_active && gameType.is_active) {
				await disableGameType(gameType.id);
			}
			return gameType;
		},
		onSuccess: () => queryClient.invalidateQueries(),
	});
}

export function useCancelGame() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: cancelGame,
		onSuccess: () => queryClient.invalidateQueries(),
	});
}

/** POST /games: a one-time draw. */
export function useCreateGame() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: createGame,
		onSuccess: () => queryClient.invalidateQueries(),
	});
}
