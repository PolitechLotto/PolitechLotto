import { Card, Skeleton } from "@heroui/react";
import type { GameWithType } from "#/features/games/hooks";
import { formatDateTime, formatPoints } from "#/lib/format";
import { AppLink } from "./AppLink";
import { Countdown } from "./Countdown";
import { NumberBalls } from "./NumberBalls";
import { StatusChip } from "./StatusChip";

export function GameCard({ game }: { game: GameWithType }) {
	return (
		<Card className="h-full">
			<Card.Header className="flex-row items-start justify-between gap-2">
				<div>
					<p className="text-xs font-medium uppercase tracking-wide text-muted">
						{game.game_type.name}
					</p>
					<Card.Title className="text-lg">{game.name}</Card.Title>
				</div>
				<StatusChip status={game.status} />
			</Card.Header>
			<Card.Content className="gap-3">
				{game.status === "scheduled" && (
					<div className="grid grid-cols-2 gap-3">
						<Stat
							label="Losowanie za"
							value={<Countdown to={game.scheduled_at} />}
						/>
						<Stat label="Pula" value={formatPoints(game.jackpot)} strong />
						<Stat label="Kupon" value={formatPoints(game.ticket_price)} />
						<Stat
							label="Rodzaj"
							value={`${game.game_type.number_pick_count} z ${game.game_type.number_pool_size}`}
						/>
					</div>
				)}
				{game.status === "finished" && game.winning_numbers && (
					<>
						<p className="text-sm text-muted">
							{formatDateTime(game.scheduled_at)}
						</p>
						<NumberBalls numbers={game.winning_numbers} size="sm" />
					</>
				)}
				{game.status === "cancelled" && (
					<p className="text-sm text-muted">
						Losowanie odwołane. Kupony zostały zwrócone.
					</p>
				)}
			</Card.Content>
			<Card.Footer>
				<AppLink
					to="/games/$gameId"
					params={{ gameId: game.id }}
					className="text-sm font-medium"
				>
					{game.status === "scheduled" ? "Zagraj →" : "Zobacz wyniki →"}
				</AppLink>
			</Card.Footer>
		</Card>
	);
}

function Stat({
	label,
	value,
	strong,
}: {
	label: string;
	value: React.ReactNode;
	strong?: boolean;
}) {
	return (
		<div>
			<p className="text-xs text-muted">{label}</p>
			<p className={strong ? "text-lg font-bold" : "font-medium"}>{value}</p>
		</div>
	);
}

export function GameCardSkeleton() {
	return (
		<Card className="h-full">
			<Card.Header className="gap-2">
				<Skeleton className="h-3 w-24 rounded" />
				<Skeleton className="h-5 w-40 rounded" />
			</Card.Header>
			<Card.Content className="grid grid-cols-2 gap-3">
				<Skeleton className="h-10 rounded" />
				<Skeleton className="h-10 rounded" />
			</Card.Content>
		</Card>
	);
}
