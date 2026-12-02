// betting service. Each function mocks one endpoint from POL-51; request and response
// shapes follow betting/src/betting/routers/api_v1.py and handlers_v1.py.
// Coupon lists return `{ items }` only, with no `total`.

import { mutate, newId, nowIso, query } from "./mockDb";
import { requireUserId } from "./session";
import { ApiError, type CouponStatus, type Coupon as DbCoupon } from "./types";

/** `CouponResponse`: one of the caller's coupons. */
export type Coupon = Omit<DbCoupon, "user_id">;

/** `GameCouponResponse`: a coupon as everyone sees it in a game's coupon table. */
export interface GameCoupon {
	id: string;
	created_at: string;
	user_id: string;
	/** Hidden (null) until the game is drawn. */
	numbers: number[] | null;
	is_quick_pick: boolean;
	status: CouponStatus;
	hits: number | null;
	points_won: number | null;
}

export interface ItemsPage<T> {
	items: T[];
}

/** Body of POST /coupons: either the numbers or a quick pick, never both. */
export type CreateCouponBody =
	| { game_id: string; numbers: number[] }
	| { game_id: string; is_quick_pick: true };

export interface ListCouponsParams {
	/** Defaults to the caller. Other players' active coupons are not returned. */
	user_id?: string;
	game_type_id?: string;
	status?: CouponStatus;
	/** ISO timestamps, filter on `created_at`. */
	from?: string;
	to?: string;
	/** 1..200, default 50. */
	limit?: number;
	offset?: number;
}

const toCoupon = ({ user_id: _, ...coupon }: DbCoupon): Coupon => coupon;

function page<T>(items: T[], limit = 50, offset = 0): ItemsPage<T> {
	return { items: items.slice(offset, offset + Math.min(limit, 200)) };
}

function quickPick(pickCount: number, poolSize: number): number[] {
	const picked = new Set<number>();
	while (picked.size < pickCount) {
		picked.add(1 + Math.floor(Math.random() * poolSize));
	}
	return [...picked].sort((a, b) => a - b);
}

/**
 * POST /api/betting/v1/coupons (POL-103). With `is_quick_pick` the service picks
 * the numbers. The wallet charge is an internal call; the mock does it here.
 */
export function createCoupon(body: CreateCouponBody): Promise<Coupon> {
	const userId = requireUserId();
	return mutate((db) => {
		const game = db.lotto.games.find((g) => g.id === body.game_id);
		if (!game) throw new ApiError(404, "Nie znaleziono gry.");
		if (
			game.status !== "scheduled" ||
			Date.parse(game.scheduled_at) <= Date.now()
		) {
			throw new ApiError(422, "Ta gra nie przyjmuje już kuponów.");
		}
		const gt = db.lotto.game_types.find((t) => t.id === game.game_type_id);
		if (!gt) throw new ApiError(404, "Nie znaleziono rodzaju gry.");
		const numbers =
			"numbers" in body
				? body.numbers
				: quickPick(gt.number_pick_count, gt.number_pool_size);
		if (
			new Set(numbers).size !== gt.number_pick_count ||
			numbers.length !== gt.number_pick_count ||
			numbers.some((n) => n < 1 || n > gt.number_pool_size)
		) {
			throw new ApiError(
				422,
				`Wytypuj dokładnie ${gt.number_pick_count} różnych liczb od 1 do ${gt.number_pool_size}.`,
			);
		}
		const wallet = db.wallet.wallets.find((w) => w.user_id === userId);
		if (!wallet || wallet.balance < game.ticket_price) {
			throw new ApiError(409, "Masz za mało punktów w portfelu.");
		}
		const coupon: DbCoupon = {
			id: newId(),
			user_id: userId,
			game_id: game.id,
			game_type_id: gt.id,
			numbers: [...numbers].sort((a, b) => a - b),
			is_quick_pick: !("numbers" in body),
			price: game.ticket_price,
			status: "active",
			hits: null,
			points_won: null,
			created_at: nowIso(),
		};
		db.betting.coupons.push(coupon);
		wallet.balance -= game.ticket_price;
		wallet.updated_at = nowIso();
		db.wallet.transactions.push({
			id: newId(),
			user_id: userId,
			amount: -game.ticket_price,
			balance_after: wallet.balance,
			type: "purchase",
			reference_id: coupon.id,
			created_at: nowIso(),
		});
		return toCoupon(coupon);
	});
}

/**
 * GET /api/betting/v1/coupons (POL-104). Logged-in callers only. Newest first;
 * active coupons are returned only to their owner.
 */
export function listCoupons(
	params: ListCouponsParams = {},
): Promise<ItemsPage<Coupon>> {
	const callerId = requireUserId();
	return query((db) => {
		if (params.from && params.to && params.from > params.to) {
			throw new ApiError(422, "Początek zakresu nie może być po jego końcu.");
		}
		const userId = params.user_id ?? callerId;
		const items = db.betting.coupons
			.filter((c) => c.user_id === userId)
			.filter((c) => userId === callerId || c.status !== "active")
			.filter(
				(c) => !params.game_type_id || c.game_type_id === params.game_type_id,
			)
			.filter((c) => !params.status || c.status === params.status)
			.filter((c) => !params.from || c.created_at >= params.from)
			.filter((c) => !params.to || c.created_at <= params.to)
			.sort((a, b) => b.created_at.localeCompare(a.created_at))
			.map(toCoupon);
		return page(items, params.limit, params.offset);
	});
}

/**
 * GET /api/betting/v1/games/{game_id}/coupons (POL-106). Public. Winners first
 * (by `points_won`), then by purchase time; numbers hidden until the draw.
 */
export function listGameCoupons(
	gameId: string,
	params: { status?: CouponStatus; limit?: number; offset?: number } = {},
): Promise<ItemsPage<GameCoupon>> {
	return query((db) => {
		const items = db.betting.coupons
			.filter((c) => c.game_id === gameId)
			.filter((c) => !params.status || c.status === params.status)
			.sort(
				(a, b) =>
					Number(b.status === "won") - Number(a.status === "won") ||
					(b.points_won ?? 0) - (a.points_won ?? 0) ||
					a.created_at.localeCompare(b.created_at),
			)
			.map(
				(c): GameCoupon => ({
					id: c.id,
					created_at: c.created_at,
					user_id: c.user_id,
					numbers: c.status === "active" ? null : c.numbers,
					is_quick_pick: c.is_quick_pick,
					status: c.status,
					hits: c.hits,
					points_won: c.points_won,
				}),
			);
		return page(items, params.limit, params.offset);
	});
}

/**
 * GET /api/betting/v1/statistics/coupon-counts?user_ids= (POL-107). Public, max
 * 200 IDs. Refunded coupons do not count.
 */
export function countCoupons(
	userIds: string[],
): Promise<{ user_id: string; coupons_count: number }[]> {
	return query((db) => {
		if (userIds.length > 200) {
			throw new ApiError(422, "Najwyżej 200 identyfikatorów.");
		}
		return userIds.map((id) => ({
			user_id: id,
			coupons_count: db.betting.coupons.filter(
				(c) => c.user_id === id && c.status !== "refunded",
			).length,
		}));
	});
}
