import { toast } from "@heroui/react";
import { AppLink } from "#/components/AppLink";
import { ConfirmButton } from "#/components/ConfirmButton";
import { type Column, DataTable } from "#/components/DataTable";
import { Feedback } from "#/components/FormFields";
import { Section } from "#/components/Page";
import type { GameWithType } from "#/features/games/hooks";
import { useCancelGame, useGames } from "#/features/games/hooks";
import { formatDateTime, formatPoints } from "#/lib/format";

export function ScheduledDraws({ gameTypeId }: { gameTypeId: string }) {
	const games = useGames({
		game_type_id: gameTypeId,
		status: "scheduled",
		limit: 100,
	});
	const cancel = useCancelGame();

	const columns: Column<GameWithType>[] = [
		{
			key: "name",
			label: "Losowanie",
			isRowHeader: true,
			render: (g) => (
				<AppLink
					to="/games/$gameId"
					params={{ gameId: g.id }}
					className="text-foreground"
				>
					{g.name}
				</AppLink>
			),
		},
		{
			key: "when",
			label: "Termin",
			render: (g) => formatDateTime(g.scheduled_at),
		},
		{
			key: "jackpot",
			label: "Pula",
			align: "end",
			render: (g) => formatPoints(g.jackpot),
		},
		{
			key: "actions",
			label: "",
			align: "end",
			render: (g) => (
				<ConfirmButton
					size="sm"
					variant="danger-soft"
					isLoading={cancel.isPending && cancel.variables === g.id}
					title={`Odwołać ${g.name}?`}
					description="Wszystkie kupony kupione na to losowanie zostaną zwrócone graczom. Tej operacji nie można cofnąć."
					confirmLabel="Odwołaj losowanie"
					onConfirm={() =>
						cancel.mutate(g.id, {
							onSuccess: () =>
								toast.warning(`Odwołano ${g.name}.`, {
									description: "Kupony zostały zwrócone.",
								}),
						})
					}
				>
					Odwołaj
				</ConfirmButton>
			),
		},
	];

	return (
		<Section title="Zaplanowane losowania">
			{cancel.error && (
				<div className="mb-4">
					<Feedback status="danger" title={cancel.error.message} />
				</div>
			)}
			<DataTable
				ariaLabel="Zaplanowane losowania"
				columns={columns}
				rows={games.data}
				getRowId={(g) => g.id}
				isLoading={games.isLoading}
				emptyText="Ten rodzaj gry nie ma zaplanowanych losowań."
			/>
		</Section>
	);
}
