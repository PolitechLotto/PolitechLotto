import { createFileRoute, redirect } from "@tanstack/react-router";
import { getSession } from "#/api/session";
import { LoginPage } from "#/features/auth/view/LoginPage";

export const Route = createFileRoute("/login")({
	validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
		redirect: typeof search.redirect === "string" ? search.redirect : undefined,
	}),
	beforeLoad: () => {
		if (getSession().role !== "guest") throw redirect({ to: "/" });
	},
	component: LoginPage,
});
