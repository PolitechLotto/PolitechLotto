import {
	keepPreviousData,
	useMutation,
	useQueries,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import {
	type Coupon,
	createCoupon,
	type GameCoupon,
	listCoupons,
	listGameCoupons,
} from "#/api/betting";
import { getGame, getGameType } from "#/api/lotto";
import { useSession } from "#/api/session";
import type { CouponStatus } from "#/api/types";
import { gameKeys } from "#/features/games/hooks";
import { useUsernames } from "#/features/players/hooks";

/** A coupon with the name and date of its game, for coupon tables. */
export type CouponWithGame = Coupon & {
	game_name: string;
	game_type_name: string;
	game_scheduled_at: string;
};

export interface CouponQuery {
	/** Another player's ID; omitted for the caller's own coupons. */
	userId?: string;
	gameTypeId?: string;
	status?: CouponStatus;
	/** ISO timestamp: only coupons bought after it. */
	from?: string;
	limit: number;
	offset: number;
}

export const couponKeys = {
	list: (callerId: string | null, query: CouponQuery) =>
		["betting", "coupons", callerId, query] as const,
	game: (gameId: string, params: object) =>
		["betting", "games", gameId, "coupons", params] as const,
	results: (gameId: string) => ["betting", "games", gameId, "results"] as const,
};

/**
 * Betting list endpoints return `{ items }` without a total. Asking for one row
 * more than the page size tells whether a next page exists; the returned `total`
 * is just enough for the pager to offer it.
 */
function pageOf<T>(items: T[] | undefined, limit: number, offset: number) {
	if (!items) return undefined;
	const hasMore = items.length > limit;
	return {
		items: items.slice(0, limit),
		total: offset + Math.min(items.length, limit) + (hasMore ? 1 : 0),
	};
}

/** Adds game names to coupons: one GET /lotto/v1/games/{id} per distinct game (cached). */
function useWithGames(coupons: Coupon[] | undefined) {
	const gameIds = [...new Set((coupons ?? []).map((c) => c.game_id))];
	const games = useQueries({
		queries: gameIds.map((id) => ({
			queryKey: gameKeys.game(id),
			queryFn: () => getGame(id),
		})),
	});
	if (!coupons || games.some((g) => g.isLoading)) return undefined;
	const byId = new Map(
		games.flatMap((g) => (g.data ? [[g.data.id, g.data]] : [])),
	);
	return coupons.map((c): CouponWithGame => {
		const game = byId.get(c.game_id);
		return {
			...c,
			game_name: game?.name ?? "Nieznana gra",
			game_type_name: game?.game_type.name ?? "",
			game_scheduled_at: game?.scheduled_at ?? c.created_at,
		};
	});
}

/**
 * GET /betting/v1/coupons, joined with game names. Needs a logged-in caller;
 * another player's active coupons are not returned by the endpoint.
 */
export function useCoupons(query: CouponQuery) {
	const session = useSession();
	const coupons = useQuery({
		queryKey: couponKeys.list(session.userId, query),
		queryFn: () =>
			listCoupons({
				user_id: query.userId,
				game_type_id: query.gameTypeId,
				status: query.status,
				from: query.from,
				limit: query.limit + 1,
				offset: query.offset,
			}),
		enabled: session.userId !== null,
		placeholderData: keepPreviousData,
	});
	const page = pageOf(coupons.data?.items, query.limit, query.offset);
	const items = useWithGames(page?.items);
	return {
		data: page && items ? { items, total: page.total } : undefined,
		isLoading: coupons.isLoading || (page !== undefined && !items),
		error: coupons.error,
	};
}

/**
 * The caller's coupons for one game. GET /coupons has no `game_id` filter, so this
 * asks for the game type's coupons bought before the draw and keeps this game's.
 */
export function useMyGameCoupons(game: {
	id: string;
	game_type_id: string;
	scheduled_at: string;
}) {
	const session = useSession();
	const coupons = useQuery({
		queryKey: couponKeys.list(session.userId, {
			gameTypeId: game.game_type_id,
			limit: 200,
			offset: 0,
		}),
		queryFn: () =>
			listCoupons({
				game_type_id: game.game_type_id,
				to: game.scheduled_at,
				limit: 200,
			}),
		enabled: session.role === "player",
		select: (data) => data.items.filter((c) => c.game_id === game.id),
	});
	const items = useWithGames(coupons.data);
	return { data: items, isLoading: coupons.isLoading };
}

/** POST /betting/v1/coupons. */
export function useCreateCoupon() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: createCoupon,
		onSuccess: () => queryClient.invalidateQueries(),
	});
}

export type GameCouponWithName = GameCoupon & { username: string };

/** GET /betting/v1/games/{id}/coupons, one page, with usernames. Winners come first. */
export function useGameCoupons(
	gameId: string,
	params: { limit: number; offset: number },
) {
	const coupons = useQuery({
		queryKey: couponKeys.game(gameId, params),
		queryFn: () =>
			listGameCoupons(gameId, {
				limit: params.limit + 1,
				offset: params.offset,
			}),
		placeholderData: keepPreviousData,
	});
	const page = pageOf(coupons.data?.items, params.limit, params.offset);
	const names = useUsernames(page?.items.map((c) => c.user_id) ?? []);
	return {
		data:
			page && !names.isLoading
				? {
						items: page.items.map(
							(c): GameCouponWithName => ({
								...c,
								username: names.nameOf(c.user_id),
							}),
						),
						total: page.total,
					}
				: undefined,
		isLoading: coupons.isLoading || names.isLoading,
	};
}

export interface Winner {
	user_id: string;
	username: string;
	points_won: number;
}

/**
 * The best winner of each game: GET /games/{id}/coupons?status=won&limit=1 per game
 * (the endpoint sorts winners by points). There is no batch endpoint.
 */
export function useWinners(gameIds: string[]) {
	const results = useQueries({
		queries: gameIds.map((id) => ({
			queryKey: couponKeys.game(id, { status: "won", limit: 1 }),
			queryFn: () => listGameCoupons(id, { status: "won", limit: 1 }),
		})),
	});
	const best = new Map(
		results.flatMap((r, i) => {
			const coupon = r.data?.items[0];
			return coupon ? [[gameIds[i], coupon] as const] : [];
		}),
	);
	const names = useUsernames([...best.values()].map((c) => c.user_id));
	const isLoading = results.some((r) => r.isLoading) || names.isLoading;
	return {
		isLoading,
		winnerOf: (gameId: string): Winner | null | undefined => {
			if (isLoading) return undefined;
			const coupon = best.get(gameId);
			return coupon
				? {
						user_id: coupon.user_id,
						username: names.nameOf(coupon.user_id),
						points_won: coupon.points_won ?? 0,
					}
				: null;
		},
	};
}

export interface DrawResults {
	coupons_count: number;
	players_count: number;
	/** The coupon that won the most, or null when nobody won. */
	top_winner: Winner | null;
	points_paid: number;
	/** Every prize tier of the game type, best first, with how many coupons won it. */
	tiers: { hits: number; winners: number; points_won: number }[];
	/** How many coupons picked each winning number. */
	winning_number_hits: { number: number; count: number }[];
}

/** Reads every page of GET /games/{id}/coupons (200 per page). */
async function listAllGameCoupons(gameId: string): Promise<GameCoupon[]> {
	const all: GameCoupon[] = [];
	for (let offset = 0; ; offset += 200) {
		const { items } = await listGameCoupons(gameId, { limit: 200, offset });
		all.push(...items);
		if (items.length < 200) return all;
	}
}

/**
 * Statistics of a finished draw. No endpoint returns them, so they are worked out
 * from all the draw's coupons (GET /games/{id}/coupons) and the game type's prize
 * tiers (GET /game-types/{id}). Pass `enabled: false` before the draw.
 */
export function useDrawResults(
	game: { id: string; game_type_id: string; winning_numbers: number[] | null },
	enabled: boolean,
) {
	const coupons = useQuery({
		queryKey: couponKeys.results(game.id),
		queryFn: () => listAllGameCoupons(game.id),
		enabled,
	});
	const gameType = useQuery({
		queryKey: gameKeys.type(game.game_type_id),
		queryFn: () => getGameType(game.game_type_id),
		enabled,
	});
	const counted = (coupons.data ?? []).filter((c) => c.status !== "refunded");
	const best = counted.find((c) => c.status === "won");
	const names = useUsernames(best ? [best.user_id] : []);
	if (!coupons.data || !gameType.data || names.isLoading) {
		return { data: undefined };
	}
	const data: DrawResults = {
		coupons_count: counted.length,
		players_count: new Set(counted.map((c) => c.user_id)).size,
		top_winner: best
			? {
					user_id: best.user_id,
					username: names.nameOf(best.user_id),
					points_won: best.points_won ?? 0,
				}
			: null,
		points_paid: counted.reduce((sum, c) => sum + (c.points_won ?? 0), 0),
		tiers: [...gameType.data.prize_tiers]
			.sort((a, b) => b.hits - a.hits)
			.map((t) => {
				const won = counted.filter((c) => c.hits === t.hits);
				return {
					hits: t.hits,
					winners: won.length,
					points_won: won.reduce((sum, c) => sum + (c.points_won ?? 0), 0),
				};
			}),
		winning_number_hits: (game.winning_numbers ?? []).map((number) => ({
			number,
			count: counted.filter((c) => c.numbers?.includes(number)).length,
		})),
	};
	return { data };
}
