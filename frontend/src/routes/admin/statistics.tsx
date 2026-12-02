import { createFileRoute } from "@tanstack/react-router";
import { StatisticsPage } from "#/features/admin/view/StatisticsPage";

export const Route = createFileRoute("/admin/statistics")({
	component: StatisticsPage,
});
