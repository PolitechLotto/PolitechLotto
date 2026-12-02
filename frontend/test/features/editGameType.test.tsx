import { screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { setSession } from "#/api/session";
import { db, renderAt, stubBrowser } from "../app";

const gameType = db.lotto.game_types[0];

beforeAll(() => {
	stubBrowser();
	setSession({ role: "admin", userId: db.meta.current_user_ids.admin });
});

describe("edit game type", () => {
	it("fills the form with the current values", async () => {
		await renderAt(`/admin/games/${gameType.id}`);

		expect(
			await screen.findByLabelText("Nazwa", undefined, { timeout: 3000 }),
		).toHaveValue(gameType.name);
	});
});
