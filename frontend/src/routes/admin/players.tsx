import { createFileRoute } from "@tanstack/react-router";
import { PlayersPage } from "#/features/admin/view/PlayersPage";

export const Route = createFileRoute("/admin/players")({
	component: PlayersPage,
});
