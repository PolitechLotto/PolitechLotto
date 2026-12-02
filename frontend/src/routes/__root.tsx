import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext } from "@tanstack/react-router";
import { AppLayout } from "#/components/AppLayout";
import { NotFound } from "#/components/NotFound";

export interface RouterContext {
	queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
	component: AppLayout,
	notFoundComponent: NotFound,
});
