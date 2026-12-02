import { useSession } from "#/api/session";
import type { LeaderboardSort } from "#/api/wallet";
import { AppLink } from "#/components/AppLink";
import { Avatar } from "#/components/Avatar";
import { type Column, DataTable } from "#/components/DataTable";
import type { LeaderboardEntry } from "#/features/wallet/hooks";
import { useLeaderboard } from "#/features/wallet/hooks";
import { formatNumber, formatPoints } from "#/lib/format";

export function Ranking({ kind }: { kind: LeaderboardSort }) {
	const session = useSession();
	const { data, myRank, isLoading } = useLeaderboard(kind);
	return (
		<>
			{session.role === "player" && myRank !== null && (
				<p className="mb-4 text-sm">
					Obecnie jesteś na <strong>{myRank}. miejscu</strong> w rankingu.
				</p>
			)}
			<DataTable
				ariaLabel={
					kind === "total_won"
						? "Ranking według sumy wygranych"
						: "Ranking według salda"
				}
				columns={columnsFor(kind)}
				rows={data}
				getRowId={(e) => e.user_id}
				isLoading={isLoading}
				highlightRowId={session.role === "player" ? session.userId : null}
			/>
		</>
	);
}

function columnsFor(kind: LeaderboardSort): Column<LeaderboardEntry>[] {
	return [
		{
			key: "rank",
			label: "Miejsce",
			render: (e) => (
				<span className="tabular-nums">
					{MEDALS[e.rank - 1] ?? ""} {e.rank}
				</span>
			),
		},
		{
			key: "player",
			label: "Gracz",
			isRowHeader: true,
			sortValue: (e) => e.username,
			render: (e) => (
				<AppLink
					to="/players/$userId"
					params={{ userId: e.user_id }}
					className="gap-2 font-medium text-foreground"
				>
					<Avatar username={e.username} size="sm" />
					{e.username}
				</AppLink>
			),
		},
		{
			key: kind,
			label: kind === "total_won" ? "Suma wygranych" : "Saldo",
			align: "end",
			render: (e) => (
				<span className="font-semibold tabular-nums">
					{formatPoints(e[kind])}
				</span>
			),
		},
		{
			key: "coupons_played",
			label: "Liczba gier",
			align: "end",
			sortValue: (e) => e.coupons_played ?? 0,
			render: (e) => (
				<span className="tabular-nums">
					{e.coupons_played === undefined
						? "…"
						: formatNumber(e.coupons_played)}
				</span>
			),
		},
	];
}

const MEDALS = ["🥇", "🥈", "🥉"];
