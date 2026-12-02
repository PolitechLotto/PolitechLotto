import { screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { setSession } from "#/api/session";
import { db, renderAt, stubBrowser } from "../app";

beforeAll(() => {
	stubBrowser();
	setSession({ role: "admin", userId: db.meta.current_user_ids.admin });
});

describe("statistics page", () => {
	it("shows the number of draws once the report loads", async () => {
		await renderAt("/admin/statistics");

		expect(
			await screen.findByText(/^Liczba losowań: \d/, undefined, {
				timeout: 3000,
			}),
		).toBeInTheDocument();
	});
});
