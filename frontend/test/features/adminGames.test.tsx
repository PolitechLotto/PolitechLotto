import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { setSession } from "#/api/session";
import { db, renderAt, stubBrowser } from "../app";

beforeAll(() => {
	stubBrowser();
	setSession({ role: "admin", userId: db.meta.current_user_ids.admin });
});

describe("admin games list", () => {
	it("lists the game types", async () => {
		await renderAt("/admin/games");
		const table = await screen.findByRole("grid", { name: "Rodzaje gier" });

		expect(
			await within(table).findByText(db.lotto.game_types[0].name, undefined, {
				timeout: 3000,
			}),
		).toBeInTheDocument();
	});
});

describe("new game type", () => {
	it("goes back to the games list after creating a game type", async () => {
		const router = await renderAt("/admin/games/new");
		// Paste: typing re-renders the whole form per key and nears the timeout.
		await userEvent.click(await screen.findByLabelText("Nazwa"));
		await userEvent.paste("Test Lotto");

		await userEvent.click(
			screen.getByRole("button", { name: "Utwórz rodzaj gry" }),
		);

		await vi.waitFor(
			() => expect(router.state.location.pathname).toBe("/admin/games"),
			{ timeout: 3000 },
		);
	});
});
