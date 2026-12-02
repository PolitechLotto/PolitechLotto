import { createFileRoute } from "@tanstack/react-router";
import { LeaderboardPage } from "#/features/wallet/view/LeaderboardPage";

export const Route = createFileRoute("/leaderboard")({
	component: LeaderboardPage,
});
