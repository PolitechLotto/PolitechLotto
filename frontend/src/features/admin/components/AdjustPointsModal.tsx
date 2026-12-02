import { Form, Modal, toast } from "@heroui/react";
import { useState } from "react";
import type { Player } from "#/api/admin";
import { AppButton } from "#/components/AppButton";
import { Feedback, NumberInput, TextInput } from "#/components/FormFields";
import { useAdjustPoints } from "#/features/admin/hooks";
import { formatPoints, formatSignedPoints } from "#/lib/format";

/** A HeroUI Modal for adding or taking away a player's points. */
export function AdjustPointsModal({
	player,
	onClose,
}: {
	player: Player | null;
	onClose: () => void;
}) {
	return (
		<Modal>
			<Modal.Backdrop
				isOpen={player !== null}
				onOpenChange={(open) => {
					if (!open) onClose();
				}}
			>
				<Modal.Container>
					<Modal.Dialog>
						{player && <AdjustPointsForm player={player} onClose={onClose} />}
					</Modal.Dialog>
				</Modal.Container>
			</Modal.Backdrop>
		</Modal>
	);
}

function AdjustPointsForm({
	player,
	onClose,
}: {
	player: Player;
	onClose: () => void;
}) {
	const adjust = useAdjustPoints();
	const [amount, setAmount] = useState(100);
	const [reason, setReason] = useState("");

	return (
		<Form
			onSubmit={(e) => {
				e.preventDefault();
				adjust.mutate(
					{
						userId: player.user_id,
						amount,
						description: reason || "korekta ręczna",
					},
					{
						onSuccess: () => {
							toast.success(
								`${formatSignedPoints(amount)} dla ${player.username}.`,
							);
							onClose();
						},
					},
				);
			}}
		>
			<Modal.CloseTrigger />
			<Modal.Header>
				<Modal.Heading>Zmień punkty: {player.username}</Modal.Heading>
				<p className="text-sm text-muted">
					Aktualne saldo: {formatPoints(player.balance)}. Podaj ujemną kwotę,
					aby odjąć punkty.
				</p>
			</Modal.Header>
			<Modal.Body className="flex flex-col gap-4">
				{adjust.error && (
					<Feedback status="danger" title={adjust.error.message} />
				)}
				<NumberInput
					label="Kwota (pkt)"
					value={amount}
					minValue={-100000}
					onChange={setAmount}
				/>
				<TextInput
					label="Powód"
					name="reason"
					value={reason}
					onChange={setReason}
				/>
			</Modal.Body>
			<Modal.Footer>
				<AppButton variant="tertiary" onPress={onClose}>
					Anuluj
				</AppButton>
				<AppButton
					type="submit"
					isLoading={adjust.isPending}
					isDisabled={amount === 0}
				>
					Zatwierdź
				</AppButton>
			</Modal.Footer>
		</Form>
	);
}
