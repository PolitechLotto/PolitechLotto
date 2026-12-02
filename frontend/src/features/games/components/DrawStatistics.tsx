import { Card, Meter, Separator, Skeleton, Table } from "@heroui/react";
import { useDrawResults } from "#/features/coupons/hooks";
import type { GameWithType } from "#/features/games/hooks";
import { formatHits, formatNumber, formatPoints, plural } from "#/lib/format";

/** Statistics of this one draw. Only shown after the draw. */
export function DrawStatistics({ game }: { game: GameWithType }) {
	const { data } = useDrawResults(game, game.status === "finished");
	const mostPicked = Math.max(
		1,
		...(data?.winning_number_hits ?? []).map((n) => n.count),
	);

	return (
		<Card>
			<Card.Header>
				<Card.Title>Statystyki losowania</Card.Title>
				<Card.Description>Jak poszło graczom w tym losowaniu.</Card.Description>
			</Card.Header>
			{data ? (
				<Card.Content className="gap-6">
					<dl className="grid grid-cols-3 gap-4 text-center">
						<Figure label="Kupony" value={formatNumber(data.coupons_count)} />
						<Figure label="Gracze" value={formatNumber(data.players_count)} />
						<Figure label="Wypłacono" value={formatPoints(data.points_paid)} />
					</dl>
					<Separator />
					<Table variant="secondary">
						<Table.ScrollContainer>
							<Table.Content aria-label="Wygrane według progów">
								<Table.Header>
									<Table.Column isRowHeader>Próg</Table.Column>
									<Table.Column className="text-end">
										Zwycięskie kupony
									</Table.Column>
									<Table.Column className="text-end">Wygrane</Table.Column>
								</Table.Header>
								<Table.Body>
									{data.tiers.map((tier) => (
										<Table.Row key={tier.hits} id={tier.hits}>
											<Table.Cell>{formatHits(tier.hits)}</Table.Cell>
											<Table.Cell className="text-end tabular-nums">
												{formatNumber(tier.winners)}
											</Table.Cell>
											<Table.Cell className="text-end tabular-nums">
												{formatPoints(tier.points_won)}
											</Table.Cell>
										</Table.Row>
									))}
								</Table.Body>
							</Table.Content>
						</Table.ScrollContainer>
					</Table>
					<div className="flex flex-col gap-3">
						<p className="text-sm font-medium">
							Ile kuponów trafiło każdą wylosowaną liczbę
						</p>
						{data.winning_number_hits.map((n) => (
							<Meter
								key={n.number}
								value={n.count}
								maxValue={mostPicked}
								size="sm"
								aria-label={`Liczba ${n.number}`}
								valueLabel={plural(n.count, "kupon", "kupony", "kuponów")}
								className="w-full"
							>
								<div className="flex justify-between text-sm">
									<span className="font-medium tabular-nums">
										Liczba {n.number}
									</span>
									<Meter.Output className="text-muted" />
								</div>
								<Meter.Track>
									<Meter.Fill />
								</Meter.Track>
							</Meter>
						))}
					</div>
				</Card.Content>
			) : (
				<Card.Content>
					<Skeleton className="h-48 rounded-lg" />
				</Card.Content>
			)}
		</Card>
	);
}

function Figure({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<dt className="text-xs text-muted">{label}</dt>
			<dd className="text-xl font-bold tabular-nums">{value}</dd>
		</div>
	);
}
