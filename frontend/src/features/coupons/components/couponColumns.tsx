import { AppLink } from "#/components/AppLink";
import type { Column } from "#/components/DataTable";
import { NumberBalls } from "#/components/NumberBalls";
import { StatusChip } from "#/components/StatusChip";
import type { CouponWithGame } from "#/features/coupons/hooks";
import { formatDateTime, formatPoints } from "#/lib/format";

export const couponColumns: Column<CouponWithGame>[] = [
	{
		key: "game",
		label: "Gra",
		isRowHeader: true,
		sortValue: (c) => c.game_name,
		render: (c) => (
			<AppLink
				to="/games/$gameId"
				params={{ gameId: c.game_id }}
				className="flex-col items-start text-foreground"
			>
				<span className="block font-medium">{c.game_name}</span>
				<span className="text-xs text-muted">
					{formatDateTime(c.game_scheduled_at)}
				</span>
			</AppLink>
		),
	},
	{
		key: "numbers",
		label: "Liczby",
		render: (c) => (
			<div className="flex items-center gap-2">
				<NumberBalls numbers={c.numbers} size="sm" />
				{c.is_quick_pick && (
					<span className="text-xs text-muted" title="Chybił trafił">
						CT
					</span>
				)}
			</div>
		),
	},
	{
		key: "hits",
		label: "Trafienia",
		align: "end",
		sortValue: (c) => c.hits ?? -1,
		render: (c) => (c.hits === null ? "–" : c.hits),
	},
	{
		key: "points",
		label: "Wygrana",
		align: "end",
		sortValue: (c) => c.points_won ?? -1,
		render: (c) =>
			c.points_won === null ? (
				"–"
			) : (
				<span className={c.points_won > 0 ? "font-semibold text-success" : ""}>
					{formatPoints(c.points_won)}
				</span>
			),
	},
	{
		key: "status",
		label: "Status",
		sortValue: (c) => c.status,
		render: (c) => <StatusChip status={c.status} />,
	},
];
