import { Card, Skeleton } from "@heroui/react";
import { getLocalTimeZone, today } from "@internationalized/date";
import { useState } from "react";
import { TrendChart } from "#/components/Charts";
import { type DateRange, DateRangeField } from "#/components/DateFields";
import { useMyTransactions } from "#/features/wallet/hooks";
import { formatDate } from "#/lib/format";

/** The player's balance over time, from the balance after each transaction. */
export function BalanceChart() {
	const now = today(getLocalTimeZone());
	const [range, setRange] = useState<DateRange>({
		start: now.subtract({ days: 60 }),
		end: now,
	});
	const zone = getLocalTimeZone();
	const transactions = useMyTransactions({
		from: range.start.toDate(zone).toISOString(),
		to: range.end.add({ days: 1 }).toDate(zone).toISOString(),
		limit: 1000,
	});
	const points = [...(transactions.data?.items ?? [])]
		.reverse()
		.map((t) => ({ created_at: t.created_at, balance: t.balance_after }));

	return (
		<div className="flex flex-col gap-4">
			<DateRangeField
				label="Okres"
				value={range}
				onChange={setRange}
				maxValue={now}
			/>
			<Card>
				<Card.Content>
					{transactions.isLoading ? (
						<Skeleton className="h-72 rounded-lg" />
					) : points.length === 0 ? (
						<p className="py-24 text-center text-muted">
							Brak zmian salda w tym okresie.
						</p>
					) : (
						<TrendChart
							data={points}
							xKey="created_at"
							xFormatter={formatDate}
							series={[{ key: "balance", label: "Saldo" }]}
						/>
					)}
				</Card.Content>
			</Card>
		</div>
	);
}
