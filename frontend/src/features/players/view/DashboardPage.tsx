import { Tabs } from "@heroui/react";
import { AppLink } from "#/components/AppLink";
import { DataTable } from "#/components/DataTable";
import { GameList } from "#/components/GameList";
import { PageHeader, StatTile } from "#/components/Page";
import { useMe } from "#/features/auth/hooks";
import { couponColumns } from "#/features/coupons/components/couponColumns";
import { useCoupons } from "#/features/coupons/hooks";
import { ResultsTable } from "#/features/games/components/ResultsTable";
import { useUpcomingGames } from "#/features/games/hooks";
import { useMyWallet } from "#/features/wallet/hooks";
import { formatPoints } from "#/lib/format";

export function DashboardPage() {
    const me = useMe();
    const wallet = useMyWallet();
    const upcoming = useUpcomingGames();
    const active = useCoupons({ status: "active", limit: 50, offset: 0 });
    const activeCoupons = active.data?.items;

    return (
        <>
            <PageHeader
                title={me.data ? `Cześć, ${me.data.username}` : "Pulpit"}
                description="Sprawdź, czy dziś dopisze Ci szczęście."
            />

            <div className="mb-10 grid gap-4 sm:grid-cols-3">
                <StatTile
                    label="Saldo"
                    value={wallet.data ? formatPoints(wallet.data.balance) : "…"}
                />
                <StatTile
                    label="Suma wygranych"
                    value={wallet.data ? formatPoints(wallet.data.total_won) : "…"}
                />
                <StatTile
                    label="Aktywne kupony"
                    value={activeCoupons?.length ?? "…"}
                    hint="Czekają na losowanie"
                />
            </div>

            <Tabs defaultSelectedKey="available">
                <Tabs.ListContainer>
                    <Tabs.List aria-label="Losowania">
                        <Tabs.Tab id="playing">
                            W trakcie
                            <Tabs.Indicator />
                        </Tabs.Tab>
                        <Tabs.Tab id="available">
                            Dostępne
                            <Tabs.Indicator />
                        </Tabs.Tab>
                        <Tabs.Tab id="history">
                            Historia
                            <Tabs.Indicator />
                        </Tabs.Tab>
                    </Tabs.List>
                </Tabs.ListContainer>
                <Tabs.Panel id="playing" className="pt-6">
                    <DataTable
                        ariaLabel="Kupony czekające na losowanie"
                        columns={couponColumns}
                        rows={activeCoupons}
                        getRowId={(c) => c.id}
                        isLoading={active.isLoading}
                        emptyText="Nie masz kuponów czekających na losowanie."
                    />
                </Tabs.Panel>
                <Tabs.Panel id="available" className="pt-6">
                    <GameList games={upcoming.data} isLoading={upcoming.isLoading} />
                </Tabs.Panel>
                <Tabs.Panel id="history" className="flex flex-col gap-4 pt-6">
                    <ResultsTable />
                    <AppLink to="/profile" className="self-end text-sm font-medium">
                        Historia Twoich kuponów →
                    </AppLink>
                </Tabs.Panel>
            </Tabs>
        </>
    );
}
