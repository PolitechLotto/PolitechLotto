import { Tabs } from "@heroui/react";
import { useState } from "react";
import type { LeaderboardSort } from "#/api/wallet";
import { PageHeader } from "#/components/Page";
import { Ranking } from "#/features/wallet/components/Ranking";

export function LeaderboardPage() {
	const [kind, setKind] = useState<LeaderboardSort>("total_won");

	return (
		<>
			<PageHeader
				title="Ranking"
				description="Najlepsi gracze PolitechLotto."
			/>
			<Tabs
				selectedKey={kind}
				onSelectionChange={(key) => setKind(key as LeaderboardSort)}
			>
				<Tabs.ListContainer>
					<Tabs.List aria-label="Rodzaj rankingu">
						<Tabs.Tab id="total_won">
							Suma wygranych
							<Tabs.Indicator />
						</Tabs.Tab>
						<Tabs.Tab id="balance">
							Aktualne saldo
							<Tabs.Indicator />
						</Tabs.Tab>
					</Tabs.List>
				</Tabs.ListContainer>
				<Tabs.Panel id="total_won" className="pt-4">
					<Ranking kind="total_won" />
				</Tabs.Panel>
				<Tabs.Panel id="balance" className="pt-4">
					<Ranking kind="balance" />
				</Tabs.Panel>
			</Tabs>
		</>
	);
}
