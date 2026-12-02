import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { getSession, setSession } from "#/api/session";
import type { MockDb } from "#/api/types";
import { formatPoints } from "#/lib/format";
import { routeTree } from "#/routeTree.gen";

const db = JSON.parse(
	readFileSync(resolve(__dirname, "../../public/mock/db.json"), "utf8"),
) as MockDb;
const ids = db.meta.current_user_ids;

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

const navLinks = async () => {
	const nav = await screen.findByRole("navigation", {
		name: "Główna nawigacja",
	});
	return within(nav)
		.getAllByRole("listitem")
		.map((item) => item.textContent);
};

describe("as a guest", () => {
	beforeAll(() => setSession({ role: "guest", userId: null }));

	it("shows the guest links", async () => {
		await renderAt("/");
		const expected = ["Gry", "Ranking"];

		expect(await navLinks()).toEqual(expected);
	});

	it("shows a login button", async () => {
		await renderAt("/");

		expect(
			await screen.findByRole("link", { name: "Zaloguj się" }),
		).toBeInTheDocument();
	});
});

describe("as a player", () => {
	beforeAll(() => setSession({ role: "player", userId: ids.player }));

	it("shows the player links", async () => {
		await renderAt("/dashboard");
		const expected = ["Pulpit", "Ranking", "Portfel", "Profil"];

		expect(await navLinks()).toEqual(expected);
	});

	it("shows the wallet balance", async () => {
		await renderAt("/dashboard");
		const balance = db.wallet.wallets.find((w) => w.user_id === ids.player);
		const expected = formatPoints(balance?.balance ?? 0);

		const link = await screen.findByRole("link", { name: "Stan portfela" });

		await vi.waitFor(() => expect(link).toHaveTextContent(expected), {
			timeout: 3000,
		});
	});
});

describe("as an admin", () => {
	beforeAll(() => setSession({ role: "admin", userId: ids.admin }));

	it("shows the admin links", async () => {
		await renderAt("/admin/games");
		const expected = ["Gry", "Gracze", "Statystyki", "Ranking"];

		expect(await navLinks()).toEqual(expected);
	});
});

describe("logging out", () => {
	beforeAll(() => setSession({ role: "player", userId: ids.player }));

	it("ends the session", async () => {
		await renderAt("/dashboard");
		const expected = { role: "guest", userId: null };

		await userEvent.click(
			await screen.findByRole("button", { name: "Menu konta" }),
		);
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Wyloguj się" }),
		);

		await vi.waitFor(() => expect(getSession()).toEqual(expected));
	});
});

describe("theme toggle", () => {
	beforeAll(() => setSession({ role: "guest", userId: null }));

	it("saves the chosen theme in localStorage", async () => {
		await renderAt("/");

		await userEvent.click(
			await screen.findByRole("button", { name: "Włącz tryb ciemny" }),
		);

		expect(localStorage.getItem("politechlotto.theme")).toBe("dark");
	});
});
