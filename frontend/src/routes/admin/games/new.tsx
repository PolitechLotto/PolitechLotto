import { createFileRoute } from "@tanstack/react-router";
import { NewGameTypePage } from "#/features/admin/view/NewGameTypePage";

export const Route = createFileRoute("/admin/games/new")({
	component: NewGameTypePage,
});
