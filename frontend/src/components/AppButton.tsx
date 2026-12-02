import { Button, type ButtonProps, Spinner } from "@heroui/react";
import type { ReactNode } from "react";

export interface AppButtonProps extends Omit<ButtonProps, "children"> {
	/** Shows a spinner and blocks clicks. */
	isLoading?: boolean;
	children?: ReactNode;
}

/** HeroUI's Button with a loading state. */
export function AppButton({
	isLoading = false,
	isDisabled,
	children,
	...rest
}: AppButtonProps) {
	return (
		<Button
			isDisabled={isDisabled || isLoading}
			aria-busy={isLoading || undefined}
			{...rest}
		>
			{isLoading && <Spinner size="sm" color="current" />}
			{children}
		</Button>
	);
}
