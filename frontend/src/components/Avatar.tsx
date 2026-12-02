import { Avatar as HeroAvatar } from "@heroui/react";

/** A player's avatar: HeroUI's Avatar with their initials, in the brand colour. */
export function Avatar({
	username,
	size = "md",
}: {
	username: string;
	size?: "sm" | "md" | "lg";
}) {
	const initials = username.replace(/_/g, "").slice(0, 2).toUpperCase();
	return (
		<HeroAvatar size={size} color="accent" aria-hidden="true">
			<HeroAvatar.Fallback>{initials}</HeroAvatar.Fallback>
		</HeroAvatar>
	);
}
