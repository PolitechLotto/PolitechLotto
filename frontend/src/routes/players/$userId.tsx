import { createFileRoute } from "@tanstack/react-router";
import { PlayerProfilePage } from "#/features/players/view/PlayerProfilePage";

export const Route = createFileRoute("/players/$userId")({
	component: PlayerProfilePage,
});
