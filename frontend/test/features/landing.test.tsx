import { screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { setSession } from "#/api/session";
import { renderAt, stubBrowser } from "../app";

beforeAll(() => {
	stubBrowser();
	setSession({ role: "guest", userId: null });
});

describe("landing page", () => {
	it("invites a guest to register", async () => {
		await renderAt("/");

		expect(
			await screen.findByRole("link", {
				name: "Załóż konto i odbierz 1000 pkt",
			}),
		).toHaveAttribute("href", "/register");
	});

	it("links to the leaderboard", async () => {
		await renderAt("/");

		expect(
			await screen.findByRole("link", { name: "Zobacz ranking" }),
		).toHaveAttribute("href", "/leaderboard");
	});

	it("lists the upcoming games", async () => {
		await renderAt("/");

		const playLinks = await screen.findAllByRole(
			"link",
			{ name: "Zagraj →" },
			{ timeout: 3000 },
		);

		expect(playLinks.length).toBeGreaterThan(0);
	});
});
