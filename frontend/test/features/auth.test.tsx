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
import { setSession } from "#/api/session";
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

// Pastes instead of typing: one input event instead of a re-render per key,
// which kept these tests close to the 5 s timeout.
async function fill(label: string, value: string) {
	await userEvent.click(await screen.findByLabelText(label));
	await userEvent.paste(value);
}

describe("login page", () => {
	it("shows an error for wrong credentials", async () => {
		await renderAt("/login");
		await fill("Nazwa użytkownika lub e-mail", "nobody_here");
		await fill("Hasło", "longenough");

		await userEvent.click(screen.getByRole("button", { name: "Zaloguj się" }));

		expect(
			await screen.findByText(
				"Błędna nazwa użytkownika, e-mail lub hasło.",
				undefined,
				{
					timeout: 3000,
				},
			),
		).toBeInTheDocument();
	});

	it("takes a player to the dashboard after logging in", async () => {
		const router = await renderAt("/login");
		await fill("Nazwa użytkownika lub e-mail", "demo_player");
		await fill("Hasło", "longenough");

		await userEvent.click(screen.getByRole("button", { name: "Zaloguj się" }));

		await vi.waitFor(
			() => expect(router.state.location.pathname).toBe("/dashboard"),
			{ timeout: 3000 },
		);
	});
});

describe("registration page", () => {
	it("shows an error for a taken username", async () => {
		await renderAt("/register");
		await fill("E-mail", "someone.new@example.com");
		await fill("Nazwa użytkownika", "demo_player");
		await fill("Hasło", "longenough");

		await userEvent.click(screen.getByRole("button", { name: "Załóż konto" }));

		expect(
			await screen.findByText(
				"Ta nazwa użytkownika jest już zajęta.",
				undefined,
				{
					timeout: 3000,
				},
			),
		).toBeInTheDocument();
	});
});
