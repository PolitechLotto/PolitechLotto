// Opens every page route as a guest, a player and an admin,
// and checks that the route guards redirect.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { setSession } from "#/api/session";
import { routeTree } from "#/routeTree.gen";

beforeAll(() => {
	vi.stubGlobal("scrollTo", () => {});
	vi.stubGlobal("matchMedia", () => ({
		matches: false,
		addEventListener() {},
		removeEventListener() {},
	}));
});

async function renderAt(path: string) {
	const queryClient = new QueryClient();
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

const heading = (name: string) =>
	screen.findByRole("heading", { level: 1, name });

describe("as a guest", () => {
	beforeAll(() => setSession({ role: "guest", userId: null }));

	it.each([
		["/", "PolitechLotto"],
		["/login", "Zaloguj się"],
		["/register", "Załóż konto"],
		["/leaderboard", "Ranking"],
		["/games/some-game", "Szczegóły gry"],
		["/players/some-player", "Profil gracza"],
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
	beforeAll(() => setSession({ role: "player", userId: "player-1" }));

	it.each([
		["/dashboard", "Pulpit"],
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
	beforeAll(() => setSession({ role: "admin", userId: "admin-1" }));

	it.each([
		["/admin/games", "Gry"],
		["/admin/games/new", "Nowy rodzaj gry"],
		["/admin/games/some-type", "Edycja rodzaju gry"],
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
