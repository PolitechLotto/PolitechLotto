import { Tabs } from "@heroui/react";
import { useState } from "react";
import type { TransactionType } from "#/api/types";
import type { Transaction } from "#/api/wallet";
import { type Column, DataTable } from "#/components/DataTable";
import { PageHeader, Section, StatTile } from "#/components/Page";
import { SelectField, type SelectOption } from "#/components/SelectField";
import {
	DATE_RANGE_OPTIONS,
	type DateRange,
	PAGE_SIZE,
	toFrom,
} from "#/features/filters";
import { BalanceChart } from "#/features/wallet/components/BalanceChart";
import { useMyTransactions, useMyWallet } from "#/features/wallet/hooks";
import { formatDateTime, formatPoints, formatSignedPoints } from "#/lib/format";

const TYPE_LABELS: Record<TransactionType, string> = {
	purchase: "Zakup kuponu",
	prize: "Wygrana w losowaniu",
	refund: "Zwrot",
	signup_bonus: "Bonus powitalny",
	admin_adjustment: "Przyznane przez administratora",
};

const TYPE_OPTIONS: SelectOption<TransactionType | "all">[] = [
	{ value: "all", label: "Wszystkie źródła" },
	...(Object.entries(TYPE_LABELS) as [TransactionType, string][]).map(
		([value, label]) => ({
			value,
			label,
		}),
	),
];

const columns: Column<Transaction>[] = [
	{
		key: "date",
		label: "Data",
		isRowHeader: true,
		sortValue: (t) => t.created_at,
		render: (t) => formatDateTime(t.created_at),
	},
	{
		key: "type",
		label: "Źródło",
		sortValue: (t) => t.type,
		render: (t) => TYPE_LABELS[t.type],
	},
	{
		key: "amount",
		label: "Kwota",
		align: "end",
		sortValue: (t) => t.amount,
		render: (t) => (
			<span
				className={`font-semibold tabular-nums ${t.amount > 0 ? "text-success" : ""}`}
			>
				{formatSignedPoints(t.amount)}
			</span>
		),
	},
	{
		key: "balance_after",
		label: "Saldo po",
		align: "end",
		sortValue: (t) => t.balance_after,
		render: (t) => (
			<span className="tabular-nums">{formatPoints(t.balance_after)}</span>
		),
	},
];

export function WalletPage() {
	const wallet = useMyWallet();
	const [type, setType] = useState<TransactionType | "all">("all");
	const [range, setRange] = useState<DateRange>("all");
	const [offset, setOffset] = useState(0);
	const transactions = useMyTransactions({
		type: type === "all" ? undefined : type,
		from: toFrom(range),
		limit: PAGE_SIZE,
		offset,
	});

	return (
		<>
			<PageHeader title="Portfel" description="Twoje punkty." />
			<div className="mb-10 grid gap-4 sm:grid-cols-2">
				<StatTile
					label="Aktualne saldo"
					value={wallet.data ? formatPoints(wallet.data.balance) : "…"}
				/>
				<StatTile
					label="Suma wygranych"
					value={wallet.data ? formatPoints(wallet.data.total_won) : "…"}
					hint="Liczy się w rankingu wygranych"
				/>
			</div>
			<Section title="Historia punktów">
				<Tabs>
					<Tabs.ListContainer>
						<Tabs.List aria-label="Widok historii">
							<Tabs.Tab id="list">
								Lista
								<Tabs.Indicator />
							</Tabs.Tab>
							<Tabs.Tab id="chart">
								Wykres
								<Tabs.Indicator />
							</Tabs.Tab>
						</Tabs.List>
					</Tabs.ListContainer>
					<Tabs.Panel id="list" className="flex flex-col gap-4 pt-4">
						<div className="flex flex-wrap gap-3">
							<SelectField
								label="Źródło"
								options={TYPE_OPTIONS}
								value={type}
								onChange={(v) => {
									setType(v);
									setOffset(0);
								}}
							/>
							<SelectField
								label="Data"
								options={DATE_RANGE_OPTIONS}
								value={range}
								onChange={(v) => {
									setRange(v);
									setOffset(0);
								}}
							/>
						</div>
						<DataTable
							ariaLabel="Historia transakcji"
							columns={columns}
							rows={transactions.data?.items}
							getRowId={(t) => t.id}
							isLoading={transactions.isLoading}
							emptyText="Brak transakcji dla tych filtrów."
							pagination={{
								limit: PAGE_SIZE,
								offset,
								total: transactions.data?.total ?? 0,
								onOffsetChange: setOffset,
							}}
						/>
					</Tabs.Panel>
					<Tabs.Panel id="chart" className="pt-4">
						<BalanceChart />
					</Tabs.Panel>
				</Tabs>
			</Section>
		</>
	);
}
