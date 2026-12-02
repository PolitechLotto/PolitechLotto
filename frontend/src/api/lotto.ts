// lotto service. Each function mocks one endpoint from POL-48; request and response
// shapes follow the implemented routers (lotto/src/lotto/handlers/models.py) or, for
// endpoints not built yet, the ticket.

import { sha256Hex } from "#/lib/sha256";
import { mutate, newId, query } from "./mockDb";
import { getSession, requireAdmin } from "./session";
import {
	ApiError,
	type Game as DbGame,
	type GameSchedule,
	type GameStatus,
	type GameType,
	type MockDb,
} from "./types";

/** A game as the API returns it (no `game_schedule_id`). */
export type Game = Omit<DbGame, "game_schedule_id">;

export interface PrizeTierBody {
	hits: number;
	fixed_prize: number;
}

/** `GET /game-types` item: the game type with its prize tiers. */
export interface GameTypeWithTiers extends GameType {
	prize_tiers: PrizeTierBody[];
}

export interface GameTypeSummary {
	id: string;
	name: string;
	number_pool_size: number;
	number_pick_count: number;
}

/** `GET /games/{id}`: the game with a summary of its game type. */
export interface GameDetails extends Game {
	game_type: GameTypeSummary;
}

export interface GamesPage {
	games: Game[];
	total: number;
	limit: number;
	offset: number;
}

/** Body of `POST /game-types` and `PUT /game-types/{id}`. */
export interface GameTypeBody {
	name: string;
	description: string;
	number_pool_size: number;
	number_pick_count: number;
	ticket_price: number;
	default_jackpot: number;
	prize_tiers: PrizeTierBody[];
}

export interface ListGamesParams {
	status?: GameStatus;
	game_type_id?: string;
	/** ISO timestamps, filter on `scheduled_at`. */
	from?: string;
	to?: string;
	/** 1..100, default 20. */
	limit?: number;
	offset?: number;
}

export interface NumberStatistics {
	games_count: number;
	numbers: { number: number; count: number }[];
}

function toApiGame({ game_schedule_id: _, ...game }: DbGame): Game {
	// Seed and winning numbers stay secret until the draw.
	return game.status === "finished"
		? game
		: { ...game, seed: null, winning_numbers: null };
}

function withTiers(db: MockDb, gt: GameType): GameTypeWithTiers {
	return {
		...gt,
		prize_tiers: db.lotto.prize_tiers
			.filter((t) => t.game_type_id === gt.id)
			.sort((a, b) => a.hits - b.hits)
			.map(({ hits, fixed_prize }) => ({ hits, fixed_prize })),
	};
}

function findGameType(db: MockDb, id: string): GameType {
	const gt = db.lotto.game_types.find((t) => t.id === id);
	if (!gt) throw new ApiError(404, "Nie znaleziono rodzaju gry.");
	return gt;
}

function validateGameType(body: GameTypeBody): void {
	if (
		body.number_pick_count < 1 ||
		body.number_pick_count > body.number_pool_size
	) {
		throw new ApiError(
			422,
			"Liczb do wytypowania nie może być więcej niż liczb w puli.",
		);
	}
	if (body.prize_tiers.length === 0) {
		throw new ApiError(422, "Dodaj co najmniej jeden próg wygranej.");
	}
	if (
		body.prize_tiers.some((t) => t.hits < 1 || t.hits > body.number_pick_count)
	) {
		throw new ApiError(
			422,
			"Próg wygranej nie może wymagać więcej trafień, niż typuje gracz.",
		);
	}
	if (
		new Set(body.prize_tiers.map((t) => t.hits)).size !==
		body.prize_tiers.length
	) {
		throw new ApiError(422, "Progi wygranej nie mogą się powtarzać.");
	}
}

/** GET /api/lotto/v1/game-types (POL-76). `include_inactive` is admin only. */
export function listGameTypes(
	params: { include_inactive?: boolean } = {},
): Promise<GameTypeWithTiers[]> {
	return query((db) => {
		if (params.include_inactive && getSession().role !== "admin") {
			throw new ApiError(403, "Brak uprawnień.");
		}
		return db.lotto.game_types
			.filter((gt) => params.include_inactive || gt.is_active)
			.map((gt) => withTiers(db, gt));
	});
}

/** GET /api/lotto/v1/game-types/{game_type_id} (POL-77). Inactive types are returned too. */
export function getGameType(id: string): Promise<GameTypeWithTiers> {
	return query((db) => withTiers(db, findGameType(db, id)));
}

/** POST /api/lotto/v1/game-types (POL-78). Admin only. */
export function createGameType(body: GameTypeBody): Promise<GameTypeWithTiers> {
	return mutate((db) => {
		requireAdmin();
		validateGameType(body);
		const { prize_tiers, ...fields } = body;
		const gameType: GameType = { id: newId(), ...fields, is_active: true };
		db.lotto.game_types.push(gameType);
		for (const tier of prize_tiers) {
			db.lotto.prize_tiers.push({
				id: newId(),
				game_type_id: gameType.id,
				...tier,
			});
		}
		return withTiers(db, gameType);
	});
}

/** PUT /api/lotto/v1/game-types/{game_type_id} (POL-79). Admin only; replaces all tiers. */
export function updateGameType(
	id: string,
	body: GameTypeBody,
): Promise<GameTypeWithTiers> {
	return mutate((db) => {
		requireAdmin();
		validateGameType(body);
		const gameType = findGameType(db, id);
		const { prize_tiers, ...fields } = body;
		Object.assign(gameType, fields);
		db.lotto.prize_tiers = db.lotto.prize_tiers.filter(
			(t) => t.game_type_id !== id,
		);
		for (const tier of prize_tiers) {
			db.lotto.prize_tiers.push({ id: newId(), game_type_id: id, ...tier });
		}
		return withTiers(db, gameType);
	});
}

/** POST /api/lotto/v1/game-types/{game_type_id}:disable (POL-80). Also disables its schedules. */
export function disableGameType(id: string): Promise<GameTypeWithTiers> {
	return mutate((db) => {
		requireAdmin();
		const gameType = findGameType(db, id);
		if (!gameType.is_active) {
			throw new ApiError(409, "Ten rodzaj gry jest już wyłączony.");
		}
		gameType.is_active = false;
		for (const s of db.lotto.game_schedules) {
			if (s.game_type_id === id) s.is_active = false;
		}
		return withTiers(db, gameType);
	});
}

/** GET /api/lotto/v1/game-schedules (POL-81). Admin only. */
export function listGameSchedules(
	params: { game_type_id?: string; is_active?: boolean } = {},
): Promise<GameSchedule[]> {
	return query((db) => {
		requireAdmin();
		return db.lotto.game_schedules
			.filter(
				(s) => !params.game_type_id || s.game_type_id === params.game_type_id,
			)
			.filter(
				(s) =>
					params.is_active === undefined || s.is_active === params.is_active,
			);
	});
}

function validateSchedule(
	interval_minutes: number,
	next_game_at: string,
): void {
	if (interval_minutes < 1) {
		throw new ApiError(
			422,
			"Odstęp między losowaniami musi wynosić co najmniej minutę.",
		);
	}
	if (Date.parse(next_game_at) <= Date.now()) {
		throw new ApiError(422, "Następne losowanie musi być w przyszłości.");
	}
}

/** POST /api/lotto/v1/game-schedules (POL-82). Admin only. */
export function createGameSchedule(body: {
	game_type_id: string;
	interval_minutes: number;
	next_game_at: string;
}): Promise<GameSchedule> {
	return mutate((db) => {
		requireAdmin();
		const gameType = findGameType(db, body.game_type_id);
		if (!gameType.is_active) {
			throw new ApiError(422, "Ten rodzaj gry jest wyłączony.");
		}
		validateSchedule(body.interval_minutes, body.next_game_at);
		const schedule: GameSchedule = { id: newId(), ...body, is_active: true };
		db.lotto.game_schedules.push(schedule);
		return schedule;
	});
}

/** PUT /api/lotto/v1/game-schedules/{game_schedule_id} (POL-83). Admin only. */
export function updateGameSchedule(
	id: string,
	body: { interval_minutes: number; next_game_at: string },
): Promise<GameSchedule> {
	return mutate((db) => {
		requireAdmin();
		const schedule = db.lotto.game_schedules.find((s) => s.id === id);
		if (!schedule) throw new ApiError(404, "Nie znaleziono harmonogramu.");
		validateSchedule(body.interval_minutes, body.next_game_at);
		Object.assign(schedule, body);
		return schedule;
	});
}

/** POST /api/lotto/v1/game-schedules/{game_schedule_id}:disable (POL-84). Admin only. */
export function disableGameSchedule(id: string): Promise<GameSchedule> {
	return mutate((db) => {
		requireAdmin();
		const schedule = db.lotto.game_schedules.find((s) => s.id === id);
		if (!schedule) throw new ApiError(404, "Nie znaleziono harmonogramu.");
		if (!schedule.is_active) {
			throw new ApiError(409, "Ten harmonogram jest już wyłączony.");
		}
		schedule.is_active = false;
		return schedule;
	});
}

/**
 * GET /api/lotto/v1/games (POL-85). Sorted by `scheduled_at`: ascending for
 * `scheduled`, descending otherwise.
 */
export function listGames(params: ListGamesParams = {}): Promise<GamesPage> {
	const limit = Math.min(Math.max(params.limit ?? 20, 1), 100);
	const offset = params.offset ?? 0;
	return query((db) => {
		const ascending = params.status === "scheduled";
		const games = db.lotto.games
			.filter((g) => !params.status || g.status === params.status)
			.filter(
				(g) => !params.game_type_id || g.game_type_id === params.game_type_id,
			)
			.filter((g) => !params.from || g.scheduled_at >= params.from)
			.filter((g) => !params.to || g.scheduled_at <= params.to)
			.sort((a, b) => {
				const diff = Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at);
				return ascending ? diff : -diff;
			});
		return {
			games: games.slice(offset, offset + limit).map(toApiGame),
			total: games.length,
			limit,
			offset,
		};
	});
}

/** GET /api/lotto/v1/games/{game_id} (POL-86). */
export function getGame(id: string): Promise<GameDetails> {
	return query((db) => {
		const game = db.lotto.games.find((g) => g.id === id);
		if (!game) throw new ApiError(404, "Nie znaleziono gry.");
		const {
			id: gtId,
			name,
			number_pool_size,
			number_pick_count,
		} = findGameType(db, game.game_type_id);
		return {
			...toApiGame(game),
			game_type: { id: gtId, name, number_pool_size, number_pick_count },
		};
	});
}

/**
 * POST /api/lotto/v1/games (POL-87). Admin only. `ticket_price` and `jackpot`
 * default to the game type's values. The seed stays secret; only its SHA-256 is public.
 */
export async function createGame(body: {
	game_type_id: string;
	scheduled_at: string;
	name?: string;
	ticket_price?: number;
	jackpot?: number;
}): Promise<Game> {
	const seed = newId().replace(/-/g, "");
	const seedHash = await sha256Hex(seed);
	return mutate((db) => {
		requireAdmin();
		const gameType = findGameType(db, body.game_type_id);
		if (!gameType.is_active) {
			throw new ApiError(422, "Ten rodzaj gry jest wyłączony.");
		}
		if (Date.parse(body.scheduled_at) <= Date.now()) {
			throw new ApiError(422, "Losowanie musi odbyć się w przyszłości.");
		}
		if ((body.ticket_price ?? 0) < 0 || (body.jackpot ?? 0) < 0) {
			throw new ApiError(422, "Cena i pula nie mogą być ujemne.");
		}
		const count = db.lotto.games.filter(
			(g) => g.game_type_id === gameType.id,
		).length;
		const game: DbGame = {
			id: newId(),
			game_type_id: gameType.id,
			game_schedule_id: null,
			name: body.name ?? `${gameType.name} #${count + 1}`,
			ticket_price: body.ticket_price ?? gameType.ticket_price,
			jackpot: body.jackpot ?? gameType.default_jackpot,
			status: "scheduled",
			scheduled_at: new Date(body.scheduled_at).toISOString(),
			started_at: null,
			finished_at: null,
			seed_hash: seedHash,
			seed: null,
			winning_numbers: null,
		};
		db.lotto.games.push(game);
		return toApiGame(game);
	});
}

/**
 * POST /api/lotto/v1/games/{game_id}:cancel (POL-88). Admin only. Betting and
 * wallet refund the coupons when they get `game.cancelled`; the mock does it here.
 */
export function cancelGame(id: string): Promise<Game> {
	return mutate((db) => {
		requireAdmin();
		const game = db.lotto.games.find((g) => g.id === id);
		if (!game) throw new ApiError(404, "Nie znaleziono gry.");
		if (game.status !== "scheduled") {
			throw new ApiError(409, "Odwołać można tylko zaplanowane losowanie.");
		}
		game.status = "cancelled";
		for (const coupon of db.betting.coupons.filter((c) => c.game_id === id)) {
			coupon.status = "refunded";
			const wallet = db.wallet.wallets.find(
				(w) => w.user_id === coupon.user_id,
			);
			if (!wallet) continue;
			wallet.balance += coupon.price;
			db.wallet.transactions.push({
				id: newId(),
				user_id: coupon.user_id,
				amount: coupon.price,
				balance_after: wallet.balance,
				type: "refund",
				reference_id: coupon.id,
				created_at: new Date().toISOString(),
			});
		}
		return toApiGame(game);
	});
}

/**
 * GET /api/lotto/v1/statistics/numbers (POL-89). Public in the ticket; the frontend
 * shows it to admins only.
 */
export function getNumberStatistics(params: {
	game_type_id: string;
	from?: string;
	to?: string;
}): Promise<NumberStatistics> {
	return query((db) => {
		const gt = findGameType(db, params.game_type_id);
		const games = db.lotto.games.filter(
			(g) =>
				g.game_type_id === gt.id &&
				g.status === "finished" &&
				g.winning_numbers &&
				(!params.from || g.scheduled_at >= params.from) &&
				(!params.to || g.scheduled_at <= params.to),
		);
		const counts = new Array<number>(gt.number_pool_size).fill(0);
		for (const g of games) {
			for (const n of g.winning_numbers ?? []) counts[n - 1] += 1;
		}
		return {
			games_count: games.length,
			numbers: counts.map((count, i) => ({ number: i + 1, count })),
		};
	});
}
