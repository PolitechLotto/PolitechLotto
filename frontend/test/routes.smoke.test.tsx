// Renders every page against the real mock data, as a guest, a player and an admin.
// Catches pages that crash, and checks that the route guards redirect.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { setSession } from "#/api/session";
import type { MockDb } from "#/api/types";
import { routeTree } from "#/routeTree.gen";

const db = JSON.parse(
	readFileSync(resolve(__dirname, "../public/mock/db.json"), "utf8"),
) as MockDb;
const ids = db.meta.current_user_ids;
const someGame = db.lotto.games.find((g) => g.status === "finished");
const someGameType = db.lotto.game_types[0];

beforeAll(() => {
	vi.stubGlobal("fetch", async () => new Response(JSON.stringify(db)));
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
	vi.stubGlobal("scrollTo", () => {});
	vi.stubGlobal("matchMedia", () => ({
		matches: false,
		addEventListener() {},
		removeEventListener() {},
	}));
});

async function renderAt(path: string) {
	// Same defaults as main.tsx: a 404 from the mock API should not be retried.
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	const router = createRouter({
		routeTree,
		context: { queryClient },
		history: createMemoryHistory({ initialEntries: [path] }),
	});
	render(
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router} />
		</QueryClientProvider>,
	);
	await router.load();
	return router;
}

const heading = (name: string | RegExp) =>
	screen.findByRole("heading", { level: 1, name }, { timeout: 3000 });

describe("as a guest", () => {
	beforeAll(() => setSession({ role: "guest", userId: null }));

	it.each([
		["/", /Dołącz do gry z PolitechLotto!/],
		["/login", "Zaloguj się"],
		["/register", "Załóż konto"],
		["/leaderboard", "Ranking"],
		[`/games/${someGame?.id}`, someGame?.name ?? ""],
		[`/players/${ids.player}`, "demo_player"],
		["/players/nobody_here", "Nie znaleziono gracza"],
	])("opens %s", async (path, title) => {
		await renderAt(path);

		expect(await heading(title)).toBeInTheDocument();
	});

	it("is sent to /login from a player page", async () => {
		const router = await renderAt("/wallet");

		expect(router.state.location.pathname).toBe("/login");
	});

	it("is sent to /login from an admin page", async () => {
		const router = await renderAt("/admin/players");

		expect(router.state.location.pathname).toBe("/login");
	});

	it("sees the not found page on an unknown path", async () => {
		await renderAt("/nothing-here");

		expect(await heading("Nie znaleziono strony")).toBeInTheDocument();
	});
});

describe("as a player", () => {
	beforeAll(() => setSession({ role: "player", userId: ids.player }));

	it.each([
		["/dashboard", "Cześć, demo_player"],
		["/wallet", "Portfel"],
		["/profile", "Mój profil"],
	])("opens %s", async (path, title) => {
		await renderAt(path);

		expect(await heading(title)).toBeInTheDocument();
	});

	it("is sent to / from an admin page", async () => {
		const router = await renderAt("/admin/players");

		expect(router.state.location.pathname).toBe("/");
	});

	it("is sent to / from the login page", async () => {
		const router = await renderAt("/login");

		expect(router.state.location.pathname).toBe("/");
	});
});

describe("as an admin", () => {
	beforeAll(() => setSession({ role: "admin", userId: ids.admin }));

	it.each([
		["/admin/games", "Gry"],
		["/admin/games/new", "Nowy rodzaj gry"],
		[`/admin/games/${someGameType.id}`, `Edycja: ${someGameType.name}`],
		["/admin/games/plan", "Zaplanuj losowanie"],
		["/admin/players", "Gracze"],
		["/admin/statistics", "Statystyki"],
	])("opens %s", async (path, title) => {
		await renderAt(path);

		expect(await heading(title)).toBeInTheDocument();
	});

	it("is sent from /admin to /admin/games", async () => {
		const router = await renderAt("/admin");

		expect(router.state.location.pathname).toBe("/admin/games");
	});

	it("is sent to the admin panel from a player page", async () => {
		const router = await renderAt("/dashboard");

		expect(router.state.location.pathname).toBe("/admin/games");
	});
});
