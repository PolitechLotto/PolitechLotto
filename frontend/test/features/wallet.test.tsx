import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { setSession } from "#/api/session";
import { formatPoints } from "#/lib/format";
import { db, renderAt, stubBrowser } from "../app";

const playerId = db.meta.current_user_ids.player;
const wallet = db.wallet.wallets.find((w) => w.user_id === playerId);

beforeAll(() => {
	stubBrowser();
	setSession({ role: "player", userId: playerId });
});

const typeCells = () => {
	const table = screen.getByRole("grid", { name: "Historia transakcji" });
	return within(table)
		.getAllByRole("row")
		.slice(1)
		.map((row) => within(row).getAllByRole("gridcell")[0]?.textContent);
};

describe("wallet page", () => {
	it("shows the current balance", async () => {
		await renderAt("/wallet");

		expect(
			await screen.findAllByText(
				formatPoints(wallet?.balance ?? 0),
				undefined,
				{
					timeout: 3000,
				},
			),
		).not.toHaveLength(0);
	});

	it("filters the history by transaction type", async () => {
		await renderAt("/wallet");
		await screen.findAllByText("Zakup kuponu", undefined, { timeout: 3000 });

		await userEvent.click(screen.getByRole("button", { name: /Źródło/ }));
		await userEvent.click(
			await screen.findByRole("option", { name: "Bonus powitalny" }),
		);
		const expected = ["Bonus powitalny"];

		await vi.waitFor(() => expect(typeCells()).toEqual(expected), {
			timeout: 3000,
		});
	});
});
