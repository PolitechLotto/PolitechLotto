import { EmptyState } from "@heroui/react";
import type { GameWithType } from "#/features/games/hooks";
import { GameCard, GameCardSkeleton } from "./GameCard";

export interface GameListProps {
	games: GameWithType[] | undefined;
	isLoading?: boolean;
	emptyText?: string;
	skeletonCount?: number;
}

export function GameList({
	games,
	isLoading = false,
	emptyText = "Brak gier do pokazania.",
	skeletonCount = 3,
}: GameListProps) {
	if (isLoading && !games) {
		return (
			<div
				className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
				aria-busy="true"
			>
				{Array.from({ length: skeletonCount }, (_, i) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
					<GameCardSkeleton key={i} />
				))}
			</div>
		);
	}
	if (!games || games.length === 0) {
		return (
			<EmptyState className="rounded-2xl border border-dashed border-border p-8 text-muted">
				{emptyText}
			</EmptyState>
		);
	}
	return (
		<ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{games.map((game) => (
				<li key={game.id}>
					<GameCard game={game} />
				</li>
			))}
		</ul>
	);
}
