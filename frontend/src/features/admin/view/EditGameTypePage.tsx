import { Breadcrumbs, Skeleton, toast } from "@heroui/react";
import { getRouteApi } from "@tanstack/react-router";
import { Feedback } from "#/components/FormFields";
import { PageHeader } from "#/components/Page";
import { ScheduledDraws } from "#/features/admin/components/ScheduledDraws";
import {
	GameTypeForm,
	toInput,
} from "#/features/games/components/GameTypeForm";
import { useAdminGameType, useSaveGameType } from "#/features/games/hooks";

const routeApi = getRouteApi("/admin/games/$gameTypeId");

export function EditGameTypePage() {
	const { gameTypeId } = routeApi.useParams();
	const gameType = useAdminGameType(gameTypeId);
	const save = useSaveGameType(gameType.data);

	if (gameType.error || (!gameType.isLoading && !gameType.data))
		return <Feedback status="danger" title="Ten rodzaj gry nie istnieje." />;

	const name = gameType.data?.name;

	return (
		<>
			<Breadcrumbs className="mb-4">
				<Breadcrumbs.Item href="/admin/games">Gry</Breadcrumbs.Item>
				<Breadcrumbs.Item>{name ?? "…"}</Breadcrumbs.Item>
			</Breadcrumbs>
			<PageHeader title={name ? `Edycja: ${name}` : "Edycja rodzaju gry"} />
			{gameType.data ? (
				<GameTypeForm
					key={JSON.stringify(gameType.data)}
					initial={toInput(gameType.data)}
					submitLabel="Zapisz zmiany"
					isSaving={save.isPending}
					error={save.error}
					onSubmit={(input) =>
						save.mutate(input, {
							onSuccess: () =>
								toast.success("Zapisano zmiany.", {
									description: "Nowe losowania będą używać tych ustawień.",
								}),
						})
					}
				/>
			) : (
				<Skeleton className="h-96 rounded-2xl" />
			)}
			<div className="mt-10">
				<ScheduledDraws gameTypeId={gameTypeId} />
			</div>
		</>
	);
}
