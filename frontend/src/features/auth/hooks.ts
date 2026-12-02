import { useQuery } from "@tanstack/react-query";
import { getMe } from "#/api/auth";
import { useSession } from "#/api/session";

export function useMe() {
	const session = useSession();
	return useQuery({
		queryKey: ["auth", "me", session.userId],
		queryFn: getMe,
		enabled: session.userId !== null,
	});
}
