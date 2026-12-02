import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "#/features/players/view/DashboardPage";

export const Route = createFileRoute("/_player/dashboard")({
	component: DashboardPage,
});
