import { screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { setSession } from "#/api/session";
import { db, renderAt, stubBrowser } from "../app";

const playerId = db.meta.current_user_ids.player;
const player = db.auth.users.find((u) => u.id === playerId);

beforeAll(() => {
	stubBrowser();
	setSession({ role: "player", userId: playerId });
});

describe("profile page", () => {
	it("shows the account email", async () => {
		await renderAt("/profile");

		expect(
			await screen.findByText(player?.email ?? "", undefined, {
				timeout: 3000,
			}),
		).toBeInTheDocument();
	});

	it("lists the player's coupons with their status", async () => {
		await renderAt("/profile");
		const table = await screen.findByRole("grid", {
			name: "Historia kuponów",
		});

		const statuses = await within(table).findAllByText(
			/^(Wygrany|Przegrany|Czeka na losowanie|Zwrócony)$/,
			undefined,
			{ timeout: 3000 },
		);

		expect(statuses.length).toBeGreaterThan(0);
	});
});
