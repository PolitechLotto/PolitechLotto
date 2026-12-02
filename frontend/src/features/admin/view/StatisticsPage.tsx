import { Card } from "@heroui/react";
import { parseDate } from "@internationalized/date";
import { useState } from "react";
import { ChartCard } from "#/components/ChartCard";
import {
	BarSeriesChart,
	FrequencyChart,
	TrendChart,
} from "#/components/Charts";
import { type Column, DataTable } from "#/components/DataTable";
import { type DateRange, DateRangeField } from "#/components/DateFields";
import { PageHeader, Section } from "#/components/Page";
import { SelectField } from "#/components/SelectField";
import type { GameStatsRowWithName } from "#/features/admin/hooks";
import { useStatistics } from "#/features/admin/hooks";
import { useGameTypes, useNumberStatistics } from "#/features/games/hooks";
import { formatDate, formatNumber, formatPoints, LOCALE } from "#/lib/format";

const shortDay = (day: string) =>
	new Date(day).toLocaleDateString(LOCALE, { day: "numeric", month: "short" });

const gameColumns: Column<GameStatsRowWithName>[] = [
	{
		key: "name",
		label: "Rodzaj gry",
		isRowHeader: true,
		sortValue: (r) => r.game_type_name,
		render: (r) => r.game_type_name,
	},
	{
		key: "games",
		label: "Losowania",
		align: "end",
		sortValue: (r) => r.games_played,
		render: (r) => formatNumber(r.games_played),
	},
	{
		key: "coupons",
		label: "Sprzedane kupony",
		align: "end",
		sortValue: (r) => r.coupons_sold,
		render: (r) => formatNumber(r.coupons_sold),
	},
	{
		key: "spent",
		label: "Wydane punkty",
		align: "end",
		sortValue: (r) => r.points_spent,
		render: (r) => formatPoints(r.points_spent),
	},
	{
		key: "awarded",
		label: "Wypłacone punkty",
		align: "end",
		sortValue: (r) => r.points_awarded,
		render: (r) => formatPoints(r.points_awarded),
	},
	{
		key: "payout",
		label: "Zwrot",
		align: "end",
		sortValue: (r) => r.points_awarded / r.points_spent,
		render: (r) => `${Math.round((r.points_awarded / r.points_spent) * 100)}%`,
	},
];

export function StatisticsPage() {
	const stats = useStatistics();
	const data = stats.data;
	const [picked, setPicked] = useState<DateRange | null>(null);
	const period: DateRange | null = data
		? {
				start: parseDate(data.period_from.slice(0, 10)),
				end: parseDate(data.period_to.slice(0, 10)),
			}
		: null;
	const range = picked ?? period;
	const daily = (data?.daily ?? []).filter(
		(d) =>
			!range ||
			(d.day >= range.start.toString() && d.day <= range.end.toString()),
	);
	const sum = (key: "games_played" | "points_spent" | "points_awarded") =>
		daily.reduce((acc, d) => acc + d[key], 0);
	const peakPlayers = Math.max(0, ...daily.map((d) => d.active_players));
	const byCoupons = [...(data?.games ?? [])].sort(
		(a, b) => b.coupons_sold - a.coupons_sold,
	);
	const byDraws = [...(data?.games ?? [])].sort(
		(a, b) => b.games_played - a.games_played,
	);
	const trend = (key: string, label: string) =>
		data ? (
			<TrendChart
				data={daily}
				xKey="day"
				xFormatter={shortDay}
				series={[{ key, label }]}
				height={200}
			/>
		) : null;

	return (
		<>
			<PageHeader
				title="Statystyki"
				description={
					data
						? `Najnowszy raport: ${formatDate(data.period_from)} – ${formatDate(data.period_to)}`
						: "Wczytywanie najnowszego raportu…"
				}
				actions={
					range && period ? (
						<DateRangeField
							label="Okres"
							value={range}
							onChange={setPicked}
							maxValue={period.end}
						/>
					) : null
				}
			/>

			<div className="mb-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
				<ChartCard
					title={`Liczba losowań: ${data ? formatNumber(sum("games_played")) : "…"}`}
				>
					{trend("games_played", "Losowania")}
				</ChartCard>
				<ChartCard
					title={`Liczba graczy: ${data ? formatNumber(peakPlayers) : "…"}`}
					description="Aktywni gracze dziennie; w tytule rekord okresu."
				>
					{trend("active_players", "Gracze")}
				</ChartCard>
				<ChartCard
					title={`Wydane punkty: ${data ? formatPoints(sum("points_spent")) : "…"}`}
				>
					{trend("points_spent", "Wydane")}
				</ChartCard>
				<ChartCard
					title={`Przyznane punkty: ${data ? formatPoints(sum("points_awarded")) : "…"}`}
				>
					{trend("points_awarded", "Przyznane")}
				</ChartCard>
				<Card className="md:col-span-2 xl:col-span-2">
					<Card.Header>
						<Card.Title>Rodzaje losowań</Card.Title>
						<Card.Description>Za cały okres raportu.</Card.Description>
					</Card.Header>
					<Card.Content>
						<dl className="grid gap-4 text-sm sm:grid-cols-2">
							<Fact
								label="Najpopularniejszy (najwięcej kuponów)"
								value={byCoupons[0]?.game_type_name}
							/>
							<Fact
								label="Najmniej popularny"
								value={byCoupons.at(-1)?.game_type_name}
							/>
							<Fact
								label="Najczęstszy (najwięcej losowań)"
								value={byDraws[0]?.game_type_name}
							/>
							<Fact label="Najrzadszy" value={byDraws.at(-1)?.game_type_name} />
						</dl>
					</Card.Content>
				</Card>
			</div>

			<Section title="Popularność gier">
				<div className="mb-6">
					<ChartCard title="Sprzedane kupony według rodzaju gry">
						{data ? (
							<BarSeriesChart
								data={data.games}
								xKey="game_type_name"
								series={[{ key: "coupons_sold", label: "Sprzedane kupony" }]}
							/>
						) : null}
					</ChartCard>
				</div>
				<DataTable
					ariaLabel="Statystyki gier"
					columns={gameColumns}
					rows={data?.games}
					getRowId={(r) => r.game_type_id}
					isLoading={stats.isLoading}
					initialSort={{ column: "coupons", direction: "descending" }}
				/>
			</Section>

			<NumberStats />
		</>
	);
}

function NumberStats() {
	const gameTypes = useGameTypes();
	const [picked, setPicked] = useState<string | null>(null);
	const gameTypeId = picked ?? gameTypes.data?.[0]?.id;
	const frequency = useNumberStatistics(gameTypeId);

	return (
		<Section
			title="Wylosowane liczby"
			actions={
				gameTypes.data && gameTypeId ? (
					<SelectField
						label="Rodzaj gry"
						options={gameTypes.data.map((gt) => ({
							value: gt.id,
							label: gt.name,
						}))}
						value={gameTypeId}
						onChange={setPicked}
					/>
				) : null
			}
		>
			<ChartCard
				title="Jak często losowano każdą liczbę"
				description="Wszystkie zakończone losowania tego rodzaju gry. Widoczne tylko dla administratorów."
			>
				{frequency.data ? (
					<FrequencyChart data={frequency.data.numbers} height={300} />
				) : null}
			</ChartCard>
		</Section>
	);
}

function Fact({ label, value }: { label: string; value: string | undefined }) {
	return (
		<div>
			<dt className="text-muted">{label}</dt>
			<dd className="text-base font-semibold">{value ?? "…"}</dd>
		</div>
	);
}
