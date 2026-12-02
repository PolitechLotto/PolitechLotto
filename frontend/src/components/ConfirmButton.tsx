import { AlertDialog, Button } from "@heroui/react";
import type { ReactNode } from "react";
import { AppButton, type AppButtonProps } from "./AppButton";

export interface ConfirmButtonProps
	extends Omit<AppButtonProps, "onPress" | "children"> {
	children: ReactNode;
	title: string;
	description: ReactNode;
	confirmLabel: string;
	onConfirm: () => void;
}

/** A button that asks for confirmation in a HeroUI AlertDialog before a destructive action. */
export function ConfirmButton({
	children,
	title,
	description,
	confirmLabel,
	onConfirm,
	...buttonProps
}: ConfirmButtonProps) {
	return (
		<AlertDialog>
			<AppButton {...buttonProps}>{children}</AppButton>
			<AlertDialog.Backdrop>
				<AlertDialog.Container>
					<AlertDialog.Dialog>
						{({ close }) => (
							<>
								<AlertDialog.Header>
									<AlertDialog.Icon status="danger" />
									<AlertDialog.Heading>{title}</AlertDialog.Heading>
								</AlertDialog.Header>
								<AlertDialog.Body>{description}</AlertDialog.Body>
								<AlertDialog.Footer>
									<Button variant="tertiary" onPress={close}>
										Anuluj
									</Button>
									<Button
										variant="danger"
										onPress={() => {
											onConfirm();
											close();
										}}
									>
										{confirmLabel}
									</Button>
								</AlertDialog.Footer>
							</>
						)}
					</AlertDialog.Dialog>
				</AlertDialog.Container>
			</AlertDialog.Backdrop>
		</AlertDialog>
	);
}
