import { Chip } from "@heroui/react";
import { useState } from "react";
import { AppLink } from "#/components/AppLink";
import { type Column, DataTable } from "#/components/DataTable";
import { NumberBalls } from "#/components/NumberBalls";
import { Section } from "#/components/Page";
import {
	type GameCouponWithName,
	useGameCoupons,
} from "#/features/coupons/hooks";
import { PAGE_SIZE } from "#/features/filters";
import type { GameWithType } from "#/features/games/hooks";
import { formatDateTime, formatPoints } from "#/lib/format";

/** Every coupon of a finished draw, winners first. Shown after the draw only. */
export function DrawCoupons({ game }: { game: GameWithType }) {
	const [offset, setOffset] = useState(0);
	const { data, isLoading } = useGameCoupons(game.id, {
		limit: PAGE_SIZE,
		offset,
	});
	const winning = game.winning_numbers ?? [];

	const columns: Column<GameCouponWithName>[] = [
		{
			key: "date",
			label: "Data",
			sortValue: (c) => c.created_at,
			render: (c) => formatDateTime(c.created_at),
		},
		{
			key: "player",
			label: "Gracz",
			isRowHeader: true,
			sortValue: (c) => c.username,
			render: (c) => (
				<AppLink
					to="/players/$userId"
					params={{ userId: c.user_id }}
					className="text-foreground"
				>
					{c.username}
				</AppLink>
			),
		},
		{
			key: "numbers",
			label: "Liczby",
			render: (c) => (
				<NumberBalls numbers={c.numbers ?? []} highlight={winning} size="sm" />
			),
		},
		{
			key: "pick",
			label: "Wybór",
			sortValue: (c) => (c.is_quick_pick ? 1 : 0),
			render: (c) => (
				<Chip size="sm" variant="soft">
					{c.is_quick_pick ? "Chybił trafił" : "Ręczny wybór"}
				</Chip>
			),
		},
		{
			key: "won",
			label: "Wygrana",
			align: "end",
			sortValue: (c) => c.points_won ?? 0,
			render: (c) =>
				c.points_won ? (
					<span className="font-semibold text-success">
						{formatPoints(c.points_won)}
					</span>
				) : (
					"–"
				),
		},
	];

	return (
		<Section title="Kupony w tym losowaniu">
			<DataTable
				ariaLabel="Kupony w tym losowaniu"
				columns={columns}
				rows={data?.items}
				getRowId={(c) => c.id}
				isLoading={isLoading}
				emptyText="Nikt nie zagrał w tym losowaniu."
				pagination={{
					limit: PAGE_SIZE,
					offset,
					total: data?.total ?? 0,
					onOffsetChange: setOffset,
				}}
			/>
		</Section>
	);
}
