import { AppLink } from "#/components/AppLink";
import { type Column, DataTable } from "#/components/DataTable";
import { NumberBalls } from "#/components/NumberBalls";
import { useWinners } from "#/features/coupons/hooks";
import type { GameWithType } from "#/features/games/hooks";
import { useGames } from "#/features/games/hooks";
import { formatDateTime, formatPoints } from "#/lib/format";

/** Finished draws with their best winner. */
export function ResultsTable({ limit = 20 }: { limit?: number }) {
	const games = useGames({ status: "finished", limit });
	const winners = useWinners((games.data ?? []).map((g) => g.id));

	const columns: Column<GameWithType>[] = [
		{
			key: "game",
			label: "Losowanie",
			isRowHeader: true,
			sortValue: (g) => g.scheduled_at,
			render: (g) => (
				<AppLink
					to="/games/$gameId"
					params={{ gameId: g.id }}
					className="flex-col items-start text-foreground"
				>
					<span className="block font-medium">{g.name}</span>
					<span className="text-xs text-muted">
						{formatDateTime(g.scheduled_at)}
					</span>
				</AppLink>
			),
		},
		{
			key: "type",
			label: "Rodzaj",
			render: (g) =>
				`${g.game_type.number_pick_count} z ${g.game_type.number_pool_size}`,
		},
		{
			key: "numbers",
			label: "Wylosowane liczby",
			render: (g) => (
				<NumberBalls numbers={g.winning_numbers ?? []} size="sm" />
			),
		},
		{
			key: "winner",
			label: "Zwycięzca",
			render: (g) => {
				const w = winners.winnerOf(g.id);
				if (w === undefined) return "…";
				return w ? (
					<AppLink
						to="/players/$userId"
						params={{ userId: w.user_id }}
						className="text-foreground"
					>
						{w.username}
					</AppLink>
				) : (
					<span className="text-muted">Brak</span>
				);
			},
		},
		{
			key: "prize",
			label: "Wygrana",
			align: "end",
			sortValue: (g) => winners.winnerOf(g.id)?.points_won ?? 0,
			render: (g) => {
				const w = winners.winnerOf(g.id);
				return w ? (
					<span className="font-semibold tabular-nums">
						{formatPoints(w.points_won)}
					</span>
				) : (
					"–"
				);
			},
		},
	];

	return (
		<DataTable
			ariaLabel="Wyniki losowań"
			columns={columns}
			rows={games.data}
			getRowId={(g) => g.id}
			isLoading={games.isLoading}
			emptyText="Nie było jeszcze żadnych losowań."
		/>
	);
}
