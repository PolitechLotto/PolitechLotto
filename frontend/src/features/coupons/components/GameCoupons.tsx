import { DataTable } from "#/components/DataTable";
import { NumberBalls } from "#/components/NumberBalls";
import { Section } from "#/components/Page";
import { couponColumns } from "#/features/coupons/components/couponColumns";
import type { CouponWithGame } from "#/features/coupons/hooks";
import { useMyGameCoupons } from "#/features/coupons/hooks";
import type { GameWithType } from "#/features/games/hooks";

/** The logged-in player's coupons for one game, with hits marked after the draw. */
export function GameCoupons({ game }: { game: GameWithType }) {
	const { data, isLoading } = useMyGameCoupons(game);
	const columns = couponColumns
		.filter((c) => c.key !== "game")
		.map((c) =>
			c.key === "numbers" && game.winning_numbers
				? {
						...c,
						render: (row: CouponWithGame) => (
							<NumberBalls
								numbers={row.numbers}
								highlight={game.winning_numbers ?? []}
								size="sm"
							/>
						),
					}
				: c,
		);
	return (
		<Section title="Twoje kupony w tym losowaniu">
			<DataTable
				ariaLabel="Twoje kupony w tym losowaniu"
				columns={columns}
				rows={data}
				getRowId={(c) => c.id}
				isLoading={isLoading}
				emptyText="Nie masz kuponów w tym losowaniu."
			/>
		</Section>
	);
}
