import { Card, Skeleton } from "@heroui/react";
import type { ReactNode } from "react";
import { AppLink } from "#/components/AppLink";
import { NumberBalls } from "#/components/NumberBalls";
import { useDrawResults } from "#/features/coupons/hooks";
import type { GameWithType } from "#/features/games/hooks";
import { formatDateTime, formatPoints } from "#/lib/format";

/** The result of a finished draw: winning numbers, rules, times and the best winner. */
export function DrawDetails({ game }: { game: GameWithType }) {
	const { data } = useDrawResults(game, game.status === "finished");
	const winner = data?.top_winner;
	const { number_pick_count: pick, number_pool_size: pool } = game.game_type;

	return (
		<Card>
			<Card.Header>
				<Card.Title>Szczegóły losowania</Card.Title>
			</Card.Header>
			<Card.Content className="gap-6">
				<div>
					<p className="mb-2 text-sm text-muted">Zwycięskie liczby</p>
					<NumberBalls numbers={game.winning_numbers ?? []} />
				</div>
				<dl className="grid gap-4 text-sm sm:grid-cols-2">
					<Detail label="Rodzaj losowania">{`${pick} z ${pool}`}</Detail>
					<Detail label="Pula punktów">{formatPoints(game.jackpot)}</Detail>
					<Detail label="Rozpoczęcie losowania">
						{game.started_at ? formatDateTime(game.started_at) : "–"}
					</Detail>
					<Detail label="Zakończenie losowania">
						{game.finished_at ? formatDateTime(game.finished_at) : "–"}
					</Detail>
					<Detail label="Zwycięzca">
						{data === undefined ? (
							<Skeleton className="h-5 w-32 rounded" />
						) : winner ? (
							<>
								<AppLink
									to="/players/$userId"
									params={{ userId: winner.user_id }}
								>
									{winner.username}
								</AppLink>{" "}
								· {formatPoints(winner.points_won)}
							</>
						) : (
							"Nikt nie wygrał"
						)}
					</Detail>
				</dl>
			</Card.Content>
		</Card>
	);
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div>
			<dt className="text-muted">{label}</dt>
			<dd className="font-medium">{children}</dd>
		</div>
	);
}
