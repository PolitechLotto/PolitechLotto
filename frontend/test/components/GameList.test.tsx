import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { GameList } from "#/components/GameList";
import type { GameWithType } from "#/features/games/hooks";
import { formatPoints } from "#/lib/format";

const game: GameWithType = {
	id: "game-1",
	game_type_id: "type-1",
	name: "Mini Lotto #12",
	ticket_price: 20,
	jackpot: 5000,
	status: "scheduled",
	scheduled_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
	started_at: null,
	finished_at: null,
	seed_hash: "hash",
	seed: null,
	winning_numbers: null,
	game_type: {
		id: "type-1",
		name: "Mini Lotto",
		number_pool_size: 42,
		number_pick_count: 5,
	},
};

async function renderWithRouter(ui: ReactNode) {
	const router = createRouter({
		routeTree: createRootRoute({ component: () => ui }),
		history: createMemoryHistory({ initialEntries: ["/"] }),
	});
	render(<RouterProvider router={router} />);
	await router.load();
}

describe("GameCard", () => {
	it("shows the jackpot of a scheduled game", async () => {
		await renderWithRouter(<GameList games={[game]} />);

		expect(screen.getByText(formatPoints(5000))).toBeInTheDocument();
	});

	it("shows the ticket price of a scheduled game", async () => {
		await renderWithRouter(<GameList games={[game]} />);

		expect(screen.getByText(formatPoints(20))).toBeInTheDocument();
	});

	it("shows a countdown to the draw of a scheduled game", async () => {
		await renderWithRouter(<GameList games={[game]} />);

		expect(screen.getByText(/^59 min/)).toBeInTheDocument();
	});

	it("shows the status of the game", async () => {
		await renderWithRouter(<GameList games={[game]} />);

		expect(screen.getByText("Nadchodząca")).toBeInTheDocument();
	});

	it("links to the game details page", async () => {
		await renderWithRouter(<GameList games={[game]} />);

		expect(screen.getByRole("link", { name: "Zagraj →" })).toHaveAttribute(
			"href",
			"/games/game-1",
		);
	});

	it("shows the winning numbers of a finished game", async () => {
		const finished: GameWithType = {
			...game,
			status: "finished",
			winning_numbers: [3, 14, 15, 27, 40],
		};
		const expected = ["3", "14", "15", "27", "40"];

		await renderWithRouter(<GameList games={[finished]} />);
		const balls = within(screen.getByRole("list", { name: "Liczby" }))
			.getAllByRole("listitem")
			.map((ball) => ball.textContent);

		expect(balls).toEqual(expected);
	});

	it("says that a cancelled game was refunded", async () => {
		const cancelled: GameWithType = { ...game, status: "cancelled" };

		await renderWithRouter(<GameList games={[cancelled]} />);

		expect(
			screen.getByText("Losowanie odwołane. Kupony zostały zwrócone."),
		).toBeInTheDocument();
	});
});

describe("GameList", () => {
	it("shows the empty text when there are no games", async () => {
		await renderWithRouter(<GameList games={[]} emptyText="Brak gier." />);

		expect(screen.getByText("Brak gier.")).toBeInTheDocument();
	});

	it("shows placeholders while loading", async () => {
		const { container } = render(
			<GameList games={undefined} isLoading skeletonCount={2} />,
		);

		expect(container.querySelector("[aria-busy='true']")).toBeInTheDocument();
	});
});
