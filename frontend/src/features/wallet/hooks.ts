import { useQuery } from "@tanstack/react-query";
import { useSession } from "#/api/session";
import { getMyWallet } from "#/api/wallet";

export const walletKeys = {
	mine: (userId: string | null) => ["wallet", "me", userId] as const,
};

/** GET /wallet/v1/wallets/me. */
export function useMyWallet() {
	const session = useSession();
	return useQuery({
		queryKey: walletKeys.mine(session.userId),
		queryFn: getMyWallet,
		enabled: session.role === "player",
	});
}
