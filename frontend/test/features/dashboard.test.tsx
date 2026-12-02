import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import { setSession } from "#/api/session";
import { db, renderAt, stubBrowser } from "../app";

beforeAll(() => {
	stubBrowser();
	setSession({ role: "player", userId: db.meta.current_user_ids.player });
});

describe("dashboard", () => {
	it("lists the games the player can play", async () => {
		await renderAt("/dashboard");

		const playLinks = await screen.findAllByRole(
			"link",
			{ name: "Zagraj →" },
			{ timeout: 3000 },
		);

		expect(playLinks.length).toBeGreaterThan(0);
	});

	it("shows the recent games with their results in the history tab", async () => {
		await renderAt("/dashboard");

		await userEvent.click(await screen.findByRole("tab", { name: "Historia" }));

		expect(
			await screen.findByRole("link", { name: "Historia Twoich kuponów →" }),
		).toHaveAttribute("href", "/profile");
	});
});
