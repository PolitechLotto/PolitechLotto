import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getSession } from "#/api/session";

/** Guard for player pages: guests go to /login, admins go to their panel. */
export const Route = createFileRoute("/_player")({
	beforeLoad: ({ location }) => {
		const { role } = getSession();
		if (role === "guest") {
			throw redirect({ to: "/login", search: { redirect: location.href } });
		}
		if (role === "admin") {
			throw redirect({ to: "/admin/games" });
		}
	},
	component: Outlet,
});
