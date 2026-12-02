import { createFileRoute } from "@tanstack/react-router";
import { WalletPage } from "#/features/wallet/view/WalletPage";

export const Route = createFileRoute("/_player/wallet")({
	component: WalletPage,
});
