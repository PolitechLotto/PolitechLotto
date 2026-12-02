// The mock API follows the backend contracts (routers and Linear tickets), so the
// frontend cannot rely on behaviour the real endpoints will not have.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createCoupon, listCoupons, listGameCoupons } from "#/api/betting";
import { createGame, listGames, listGameTypes } from "#/api/lotto";
import { setSession } from "#/api/session";
import type { MockDb } from "#/api/types";

const db = JSON.parse(
	readFileSync(resolve(__dirname, "../../public/mock/db.json"), "utf8"),
) as MockDb;
const { player, admin } = db.meta.current_user_ids;
const asPlayer = () => setSession({ role: "player", userId: player });
const asAdmin = () => setSession({ role: "admin", userId: admin });

/** A scheduled game that already has coupons. */
const openGame = db.lotto.games.find(
	(g) =>
		g.status === "scheduled" &&
		db.betting.coupons.some((c) => c.game_id === g.id),
);
/** Another player, who looks at the demo player's coupons (some of them active). */
const otherPlayer = db.auth.users.find(
	(u) => u.role === "player" && u.id !== player,
)?.id;

beforeAll(() => {
	vi.stubGlobal("fetch", async () => new Response(JSON.stringify(db)));
});

describe("GET /betting/v1/games/{id}/coupons", () => {
	it("hides the numbers of coupons before the draw", async () => {
		const result = await listGameCoupons(openGame?.id ?? "");
		const expected = result.items.map(() => null);

		expect(result.items.map((c) => c.numbers)).toEqual(expected);
	});
});

describe("GET /betting/v1/coupons", () => {
	it("does not return another player's active coupons", async () => {
		setSession({ role: "player", userId: otherPlayer ?? null });
		const expected: string[] = [];

		const result = await listCoupons({ user_id: player, limit: 200 });

		expect(
			result.items.filter((c) => c.status === "active").map((c) => c.id),
		).toEqual(expected);
	});
});

describe("POST /betting/v1/coupons", () => {
	it("picks the numbers itself for a quick pick", async () => {
		asPlayer();
		const gameType = db.lotto.game_types.find(
			(t) => t.id === openGame?.game_type_id,
		);
		const expected = gameType?.number_pick_count;

		const coupon = await createCoupon({
			game_id: openGame?.id ?? "",
			is_quick_pick: true,
		});

		expect(new Set(coupon.numbers).size).toBe(expected);
	});
});

describe("GET /lotto/v1/games", () => {
	it("returns a page with games, total, limit and offset", async () => {
		const expected = ["games", "limit", "offset", "total"];

		const result = await listGames({ status: "finished", limit: 5 });

		expect(Object.keys(result).sort()).toEqual(expected);
	});
});

describe("GET /lotto/v1/game-types", () => {
	it("refuses include_inactive for a player with 403", async () => {
		asPlayer();
		const expected = { status: 403 };

		const result = listGameTypes({ include_inactive: true });

		await expect(result).rejects.toMatchObject(expected);
	});
});

describe("POST /lotto/v1/games", () => {
	it("refuses a player with 403", async () => {
		asPlayer();
		const expected = { status: 403 };

		const result = createGame({
			game_type_id: db.lotto.game_types[0].id,
			scheduled_at: new Date(Date.now() + 86_400_000).toISOString(),
		});

		await expect(result).rejects.toMatchObject(expected);
	});

	it("copies the price and jackpot from the game type when they are not sent", async () => {
		asAdmin();
		const gameType = db.lotto.game_types[0];
		const expected = {
			ticket_price: gameType.ticket_price,
			jackpot: gameType.default_jackpot,
		};

		const game = await createGame({
			game_type_id: gameType.id,
			scheduled_at: new Date(Date.now() + 86_400_000).toISOString(),
		});

		expect(game).toMatchObject(expected);
	});
});
