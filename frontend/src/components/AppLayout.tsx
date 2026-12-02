import { Toast } from "@heroui/react";
import { TanStackDevtools } from "@tanstack/react-devtools";
import { ReactQueryDevtoolsPanel } from "@tanstack/react-query-devtools";
import { Outlet, useRouter } from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { I18nProvider, RouterProvider } from "react-aria-components";
import { LOCALE } from "#/lib/format";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";

/** The page frame: providers, navbar, the current page and the footer. */
export function AppLayout() {
	const router = useRouter();
	return (
		// Polish locale for HeroUI / React Aria built-in texts and formats.
		<I18nProvider locale={LOCALE}>
			{/* HeroUI links with `href` (e.g. Breadcrumbs) navigate through TanStack Router. */}
			<RouterProvider navigate={(href) => router.history.push(href)}>
				<div className="flex min-h-screen flex-col">
					<Navbar />
					<main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
						<Outlet />
					</main>
					<Footer />
					{import.meta.env.DEV && import.meta.env.MODE !== "test" && (
						<TanStackDevtools
							config={{ position: "bottom-left" }}
							plugins={[
								{
									name: "TanStack Router",
									render: <TanStackRouterDevtoolsPanel />,
								},
								{ name: "TanStack Query", render: <ReactQueryDevtoolsPanel /> },
							]}
						/>
					)}
				</div>
				<Toast.Provider placement="bottom end" />
			</RouterProvider>
		</I18nProvider>
	);
}
