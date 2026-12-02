import { Card, toast } from "@heroui/react";
import { useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { useSession } from "#/api/session";
import { AppButton } from "#/components/AppButton";
import { AppLink } from "#/components/AppLink";
import { Feedback } from "#/components/FormFields";
import {
	isComplete,
	NumberPicker,
	type NumberPickerValue,
} from "#/components/NumberPicker";
import { useCreateCoupon } from "#/features/coupons/hooks";
import type { GameWithType } from "#/features/games/hooks";
import { useMyWallet } from "#/features/wallet/hooks";
import { formatPoints, plural } from "#/lib/format";

const EMPTY_PICK: NumberPickerValue = { numbers: [], isQuickPick: false };

export function BuyCoupon({ game }: { game: GameWithType }) {
	const session = useSession();
	const location = useLocation();
	const wallet = useMyWallet();
	const buy = useCreateCoupon();
	const [pick, setPick] = useState<NumberPickerValue>(EMPTY_PICK);
	const { number_pick_count: pickCount, number_pool_size: poolSize } =
		game.game_type;
	const notEnough =
		wallet.data !== undefined && wallet.data.balance < game.ticket_price;

	return (
		<Card>
			<Card.Header>
				<Card.Title>Kup kupon</Card.Title>
				<Card.Description>
					Wytypuj {plural(pickCount, "liczbę", "liczby", "liczb")} od 1 do{" "}
					{poolSize} albo zdaj się na chybił trafił.
				</Card.Description>
			</Card.Header>
			<Card.Content className="gap-4">
				{buy.error && <Feedback status="danger" title={buy.error.message} />}
				<NumberPicker
					pickCount={pickCount}
					poolSize={poolSize}
					value={pick}
					onChange={(v) => {
						setPick(v);
						buy.reset();
					}}
					isDisabled={session.role !== "player"}
				/>
			</Card.Content>
			<Card.Footer className="flex-wrap justify-between gap-3">
				{session.role === "player" ? (
					<>
						<span className="text-sm text-muted">
							Saldo: {wallet.data ? formatPoints(wallet.data.balance) : "…"}
						</span>
						<AppButton
							isDisabled={!isComplete(pick, pickCount) || notEnough}
							isLoading={buy.isPending}
							onPress={() =>
								buy.mutate(
									pick.isQuickPick
										? { game_id: game.id, is_quick_pick: true }
										: { game_id: game.id, numbers: pick.numbers },
									{
										onSuccess: (coupon) => {
											setPick(EMPTY_PICK);
											toast.success("Kupon kupiony. Powodzenia!", {
												description: `Twoje liczby: ${coupon.numbers.join(", ")}. Z portfela pobrano ${formatPoints(coupon.price)}.`,
											});
										},
									},
								)
							}
						>
							{notEnough
								? "Za mało punktów"
								: `Kup za ${formatPoints(game.ticket_price)}`}
						</AppButton>
					</>
				) : session.role === "guest" ? (
					<p className="text-sm">
						<AppLink to="/login" search={{ redirect: location.href }}>
							Zaloguj się
						</AppLink>{" "}
						lub <AppLink to="/register">załóż konto</AppLink>, aby kupić kupon.
					</p>
				) : (
					<p className="text-sm text-muted">
						Administrator nie może kupować kuponów.
					</p>
				)}
			</Card.Footer>
		</Card>
	);
}
