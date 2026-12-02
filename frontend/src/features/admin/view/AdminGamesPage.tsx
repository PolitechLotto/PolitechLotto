import { ButtonLink } from "#/components/AppLink";
import { type Column, DataTable } from "#/components/DataTable";
import { GameList } from "#/components/GameList";
import { PageHeader, Section } from "#/components/Page";
import { StatusChip } from "#/components/StatusChip";
import type { GameTypeDetails } from "#/features/games/hooks";
import { useAdminGameTypes, useUpcomingGames } from "#/features/games/hooks";
import { formatInterval, formatPoints } from "#/lib/format";

const columns: Column<GameTypeDetails>[] = [
	{
		key: "name",
		label: "Rodzaj gry",
		isRowHeader: true,
		sortValue: (gt) => gt.name,
		render: (gt) => (
			<div>
				<span className="block font-medium">{gt.name}</span>
				<span className="text-xs text-muted">{gt.description}</span>
			</div>
		),
	},
	{
		key: "rules",
		label: "Zasady",
		render: (gt) => `${gt.number_pick_count} z ${gt.number_pool_size}`,
	},
	{
		key: "price",
		label: "Kupon",
		align: "end",
		sortValue: (gt) => gt.ticket_price,
		render: (gt) => formatPoints(gt.ticket_price),
	},
	{
		key: "jackpot",
		label: "Pula",
		align: "end",
		sortValue: (gt) => gt.default_jackpot,
		render: (gt) => formatPoints(gt.default_jackpot),
	},
	{
		key: "schedule",
		label: "Harmonogram",
		render: (gt) =>
			gt.schedule
				? formatInterval(gt.schedule.interval_minutes)
				: "Jednorazowa",
	},
	{
		key: "status",
		label: "Status",
		sortValue: (gt) => (gt.is_active ? 0 : 1),
		render: (gt) => (
			<StatusChip status={gt.is_active ? "active_type" : "inactive"} />
		),
	},
	{
		key: "actions",
		label: "",
		align: "end",
		render: (gt) => (
			<ButtonLink
				to="/admin/games/$gameTypeId"
				params={{ gameTypeId: gt.id }}
				variant="outline"
				size="sm"
			>
				Edytuj
			</ButtonLink>
		),
	},
];

export function AdminGamesPage() {
	const gameTypes = useAdminGameTypes();
	const upcoming = useUpcomingGames();
	return (
		<>
			<PageHeader
				title="Gry"
				description="Rodzaje gier, ich zasady i harmonogramy."
				actions={
					<>
						<ButtonLink to="/admin/games/plan" variant="outline">
							Zaplanuj losowanie
						</ButtonLink>
						<ButtonLink to="/admin/games/new">Nowy rodzaj gry</ButtonLink>
					</>
				}
			/>
			<Section title="Rodzaje gier">
				<DataTable
					ariaLabel="Rodzaje gier"
					columns={columns}
					rows={gameTypes.data}
					getRowId={(gt) => gt.id}
					isLoading={gameTypes.isLoading}
				/>
			</Section>
			<Section title="Najbliższe losowania">
				<GameList games={upcoming.data} isLoading={upcoming.isLoading} />
			</Section>
		</>
	);
}
