import { createFileRoute, redirect } from "@tanstack/react-router";
import { getSession } from "#/api/session";
import { RegisterPage } from "#/features/auth/view/RegisterPage";

export const Route = createFileRoute("/register")({
	beforeLoad: () => {
		if (getSession().role !== "guest") throw redirect({ to: "/" });
	},
	component: RegisterPage,
});
