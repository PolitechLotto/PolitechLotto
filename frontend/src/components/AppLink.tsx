import { buttonVariants, Link as HeroLink } from "@heroui/react";
import { createLink } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { Link as AriaLink } from "react-aria-components";

/** HeroUI's text link, routed by TanStack Router (typed `to` and `params`). */
export const AppLink = createLink(HeroLink);

type ButtonVariants = Parameters<typeof buttonVariants>[0];

function ButtonAnchor({
	variant,
	size,
	fullWidth,
	className,
	...props
}: ComponentProps<typeof AriaLink> & ButtonVariants & { className?: string }) {
	return (
		<AriaLink
			{...props}
			className={buttonVariants({ variant, size, fullWidth, className })}
		/>
	);
}

/** A link that looks like a HeroUI button, routed by TanStack Router. */
export const ButtonLink = createLink(ButtonAnchor);
