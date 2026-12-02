import { createFileRoute } from "@tanstack/react-router";
import { AdminGamesPage } from "#/features/admin/view/AdminGamesPage";

export const Route = createFileRoute("/admin/games/")({
	component: AdminGamesPage,
});
