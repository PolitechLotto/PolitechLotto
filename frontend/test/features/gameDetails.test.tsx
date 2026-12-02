import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import { setSession } from "#/api/session";
import { db, renderAt, stubBrowser } from "../app";

const ids = db.meta.current_user_ids;
const finishedGame = db.lotto.games.find((g) => g.status === "finished");
const scheduledGame = db.lotto.games.find(
	(g) => g.status === "scheduled" && g.game_schedule_id !== null,
);

const heading = (name: string) =>
	screen.findByRole("heading", { level: 1, name }, { timeout: 3000 });

beforeAll(() => stubBrowser());

describe("buying a coupon", () => {
	beforeAll(() => setSession({ role: "player", userId: ids.player }));

	it("shows a confirmation after a quick pick purchase", async () => {
		await renderAt(`/games/${scheduledGame?.id}`);
		await heading(scheduledGame?.name ?? "");

		await userEvent.click(
			screen.getByRole("button", { name: "Chybił trafił" }),
		);
		await userEvent.click(
			await screen.findByRole("button", { name: /^Kup za/ }),
		);

		expect(
			await screen.findByText("Kupon kupiony. Powodzenia!", undefined, {
				timeout: 3000,
			}),
		).toBeInTheDocument();
	});
});

describe("game statistics", () => {
	beforeAll(() => setSession({ role: "player", userId: ids.player }));

	it("shows the statistics of a finished draw", async () => {
		await renderAt(`/games/${finishedGame?.id}`);

		expect(
			await screen.findByText("Statystyki losowania", undefined, {
				timeout: 3000,
			}),
		).toBeInTheDocument();
	});

	it("shows no statistics before the draw", async () => {
		await renderAt(`/games/${scheduledGame?.id}`);
		await heading(scheduledGame?.name ?? "");

		expect(screen.queryByText("Statystyki losowania")).toBeNull();
	});
});

describe("finished draw", () => {
	beforeAll(() => setSession({ role: "guest", userId: null }));

	it("lists every coupon of the draw", async () => {
		await renderAt(`/games/${finishedGame?.id}`);

		expect(
			await screen.findByRole(
				"heading",
				{ name: "Kupony w tym losowaniu" },
				{ timeout: 3000 },
			),
		).toBeInTheDocument();
	});
});
