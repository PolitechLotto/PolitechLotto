import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import { setSession } from "#/api/session";
import { db, renderAt, stubBrowser } from "../app";

beforeAll(() => {
	stubBrowser();
	setSession({ role: "admin", userId: db.meta.current_user_ids.admin });
});

describe("managing players", () => {
	it("asks for confirmation before deleting an account", async () => {
		await renderAt("/admin/players");
		const [deleteButton] = await screen.findAllByRole(
			"button",
			{ name: "Usuń" },
			{ timeout: 3000 },
		);

		await userEvent.click(deleteButton);

		expect(
			await screen.findByRole("alertdialog", { name: /^Usunąć konto/ }),
		).toBeInTheDocument();
	});

	it("opens a dialog to adjust points", async () => {
		await renderAt("/admin/players");
		const [adjustButton] = await screen.findAllByRole(
			"button",
			{ name: "Zmień punkty" },
			{ timeout: 3000 },
		);

		await userEvent.click(adjustButton);

		expect(
			await screen.findByRole("heading", { name: /^Zmień punkty:/ }),
		).toBeInTheDocument();
	});
});
