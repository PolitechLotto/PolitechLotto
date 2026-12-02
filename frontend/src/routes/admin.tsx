import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getSession } from "#/api/session";

/** Guard for admin pages: guests go to /login, players go to /. */
export const Route = createFileRoute("/admin")({
	beforeLoad: ({ location }) => {
		const { role } = getSession();
		if (role === "guest") {
			throw redirect({ to: "/login", search: { redirect: location.href } });
		}
		if (role !== "admin") {
			throw redirect({ to: "/" });
		}
	},
	component: Outlet,
});
