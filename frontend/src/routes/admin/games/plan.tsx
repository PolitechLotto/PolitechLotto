import { createFileRoute } from "@tanstack/react-router";
import { PlanDrawPage } from "#/features/admin/view/PlanDrawPage";

export const Route = createFileRoute("/admin/games/plan")({
	component: PlanDrawPage,
});
