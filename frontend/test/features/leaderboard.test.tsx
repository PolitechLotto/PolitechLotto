import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import { setSession } from "#/api/session";
import { db, renderAt, stubBrowser } from "../app";

beforeAll(() => {
	stubBrowser();
	setSession({ role: "player", userId: db.meta.current_user_ids.player });
});

describe("leaderboard", () => {
	it("tells the player their place", async () => {
		await renderAt("/leaderboard");

		expect(
			await screen.findByText(/Obecnie jesteś na/, undefined, {
				timeout: 3000,
			}),
		).toBeInTheDocument();
	});

	it("highlights the player's own row", async () => {
		await renderAt("/leaderboard");

		const name = await screen.findByText("demo_player", undefined, {
			timeout: 3000,
		});

		expect(name.closest("tr")).toHaveClass("bg-accent-soft");
	});

	it("switches to the ranking by current balance", async () => {
		await renderAt("/leaderboard");
		const tab = await screen.findByRole("tab", { name: "Aktualne saldo" });

		await userEvent.click(tab);

		expect(tab).toHaveAttribute("aria-selected", "true");
	});
});
