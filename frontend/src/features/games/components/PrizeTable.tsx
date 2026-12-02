import { Card, Table } from "@heroui/react";
import { useGameType } from "#/features/games/hooks";
import { formatHits, formatPoints } from "#/lib/format";

export function PrizeTable({
	gameTypeId,
	jackpot,
}: {
	gameTypeId: string;
	jackpot: number;
}) {
	const { data } = useGameType(gameTypeId);
	const tiers = [...(data?.prize_tiers ?? [])].sort((a, b) => b.hits - a.hits);
	const topHits = tiers[0]?.hits;
	return (
		<Card>
			<Card.Header>
				<Card.Title>Wygrane</Card.Title>
			</Card.Header>
			<Card.Content>
				<Table variant="secondary">
					<Table.ScrollContainer>
						<Table.Content aria-label="Progi wygranych">
							<Table.Header>
								<Table.Column isRowHeader>Trafienia</Table.Column>
								<Table.Column className="text-end">Wygrana</Table.Column>
							</Table.Header>
							<Table.Body>
								{tiers.map((tier) => (
									<Table.Row key={tier.hits} id={tier.hits}>
										<Table.Cell>{formatHits(tier.hits)}</Table.Cell>
										<Table.Cell className="text-end font-semibold tabular-nums">
											{tier.hits === topHits
												? `Pula · ${formatPoints(jackpot)}`
												: formatPoints(tier.fixed_prize)}
										</Table.Cell>
									</Table.Row>
								))}
							</Table.Body>
						</Table.Content>
					</Table.ScrollContainer>
				</Table>
			</Card.Content>
		</Card>
	);
}
