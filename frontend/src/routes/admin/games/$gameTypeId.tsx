import { createFileRoute } from "@tanstack/react-router";
import { EditGameTypePage } from "#/features/admin/view/EditGameTypePage";

export const Route = createFileRoute("/admin/games/$gameTypeId")({
	component: EditGameTypePage,
});
