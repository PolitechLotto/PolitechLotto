import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "#/features/players/view/ProfilePage";

export const Route = createFileRoute("/_player/profile")({
	component: ProfilePage,
});
