import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getSession, setSession } from "#/api/session";
import type { MockDb } from "#/api/types";
import { routeTree } from "#/routeTree.gen";

const db = JSON.parse(
	readFileSync(resolve(__dirname, "../../public/mock/db.json"), "utf8"),
) as MockDb;

beforeAll(() => {
	vi.stubGlobal("fetch", async () => new Response(JSON.stringify(db)));
	vi.stubGlobal("scrollTo", () => {});
	vi.stubGlobal("matchMedia", () => ({
		matches: false,
		addEventListener() {},
		removeEventListener() {},
	}));
});

beforeEach(() => setSession({ role: "guest", userId: null }));

async function renderAt(path: string) {
	const router = createRouter({
		routeTree,
		context: { queryClient: new QueryClient() },
		history: createMemoryHistory({ initialEntries: [path] }),
	});
	render(
		<QueryClientProvider client={new QueryClient()}>
			<RouterProvider router={router} />
		</QueryClientProvider>,
	);
	await router.load();
	return router;
}

describe("Footer", () => {
	it("logs in as the seeded player from the test session switcher", async () => {
		await renderAt("/");
		const expected = {
			role: "player",
			userId: db.meta.current_user_ids.player,
		};

		await userEvent.click(await screen.findByRole("radio", { name: "Gracz" }));

		await vi.waitFor(() => expect(getSession()).toEqual(expected));
	});

	it("takes the seeded admin to the admin panel", async () => {
		const router = await renderAt("/");

		await userEvent.click(
			await screen.findByRole("radio", { name: "Administrator" }),
		);

		await vi.waitFor(() =>
			expect(router.state.location.pathname).toBe("/admin/games"),
		);
	});
});
