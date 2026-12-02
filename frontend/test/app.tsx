// Renders the whole app at a path, on top of the mock data, for page tests.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { vi } from "vitest";
import type { MockDb } from "#/api/types";
import { routeTree } from "#/routeTree.gen";

export const db = JSON.parse(
	readFileSync(resolve(__dirname, "../public/mock/db.json"), "utf8"),
) as MockDb;

/** Serves the mock data and stubs the browser APIs jsdom does not have. */
export function stubBrowser() {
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
	// HeroUI waits for animations when switching tabs; jsdom has none.
	Element.prototype.getAnimations ??= () => [];
	vi.stubGlobal("matchMedia", () => ({
		matches: false,
		addEventListener() {},
		removeEventListener() {},
	}));
}

export async function renderAt(path: string) {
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
