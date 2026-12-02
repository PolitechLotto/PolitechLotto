import { createFileRoute } from "@tanstack/react-router";
import { GameDetailsPage } from "#/features/games/view/GameDetailsPage";

export const Route = createFileRoute("/games/$gameId")({
	component: GameDetailsPage,
});
