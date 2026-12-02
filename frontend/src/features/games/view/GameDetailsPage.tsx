import { Breadcrumbs, Card, Skeleton } from "@heroui/react";
import { getRouteApi } from "@tanstack/react-router";
import { useSession } from "#/api/session";
import { Countdown } from "#/components/Countdown";
import { Feedback } from "#/components/FormFields";
import { PageHeader, StatTile } from "#/components/Page";
import { StatusChip } from "#/components/StatusChip";
import { DrawCoupons } from "#/features/coupons/components/DrawCoupons";
import { GameCoupons } from "#/features/coupons/components/GameCoupons";
import { BuyCoupon } from "#/features/games/components/BuyCoupon";
import { DrawDetails } from "#/features/games/components/DrawDetails";
import { DrawStatistics } from "#/features/games/components/DrawStatistics";
import { FairnessCheck } from "#/features/games/components/FairnessCheck";
import { PrizeTable } from "#/features/games/components/PrizeTable";
import type { GameWithType } from "#/features/games/hooks";
import { useGame } from "#/features/games/hooks";
import { formatDateTime, formatPoints } from "#/lib/format";

const routeApi = getRouteApi("/games/$gameId");

export function GameDetailsPage() {
	const { gameId } = routeApi.useParams();
	const session = useSession();
	const { data: game, isLoading, error } = useGame(gameId);

	if (error) {
		return <Feedback status="danger" title="Ta gra nie istnieje." />;
	}
	if (isLoading || !game) {
		return (
			<div className="flex flex-col gap-4">
				<Skeleton className="h-10 w-72 rounded-lg" />
				<Skeleton className="h-64 rounded-2xl" />
			</div>
		);
	}

	return (
		<>
			<Breadcrumbs className="mb-4">
				<Breadcrumbs.Item
					href={session.role === "admin" ? "/admin/games" : "/"}
				>
					Gry
				</Breadcrumbs.Item>
				<Breadcrumbs.Item>{game.name}</Breadcrumbs.Item>
			</Breadcrumbs>
			<PageHeader
				title={game.name}
				description={
					<span className="flex items-center gap-2">
						{game.game_type.name} · {formatDateTime(game.scheduled_at)}
						<StatusChip status={game.status} />
					</span>
				}
			/>

			<div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
				<div className="flex flex-col gap-8">
					{game.status === "scheduled" && <BeforeDraw game={game} />}
					{game.status === "finished" && <AfterDraw game={game} />}
					{game.status === "cancelled" && (
						<Feedback status="warning" title="To losowanie zostało odwołane.">
							Wszystkie kupony kupione na to losowanie wróciły do portfeli
							graczy.
						</Feedback>
					)}
				</div>
				<aside className="flex flex-col gap-8">
					<PrizeTable gameTypeId={game.game_type_id} jackpot={game.jackpot} />
				</aside>
			</div>

			{session.role === "player" && <GameCoupons game={game} />}
			{game.status === "finished" && <DrawCoupons game={game} />}
		</>
	);
}

function BeforeDraw({ game }: { game: GameWithType }) {
	return (
		<>
			<div className="grid gap-4 sm:grid-cols-3">
				<StatTile
					label="Losowanie za"
					value={<Countdown to={game.scheduled_at} />}
					hint={formatDateTime(game.scheduled_at)}
				/>
				<StatTile label="Pula" value={formatPoints(game.jackpot)} />
				<StatTile label="Cena kuponu" value={formatPoints(game.ticket_price)} />
			</div>
			<BuyCoupon game={game} />
			<Card>
				<Card.Header>
					<Card.Title>Hash</Card.Title>
				</Card.Header>
				<Card.Content>
					<code className="break-all rounded-lg bg-default p-3 text-xs">
						{game.seed_hash}
					</code>
				</Card.Content>
			</Card>
		</>
	);
}

function AfterDraw({ game }: { game: GameWithType }) {
	return (
		<>
			<DrawDetails game={game} />
			<DrawStatistics game={game} />
			<FairnessCheck game={game} />
		</>
	);
}
