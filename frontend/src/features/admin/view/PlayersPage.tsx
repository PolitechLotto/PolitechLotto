import { Chip, Tabs, toast } from "@heroui/react";
import { useState } from "react";
import type { OnlineStatus, Player } from "#/api/admin";
import { AppButton } from "#/components/AppButton";
import { AppLink } from "#/components/AppLink";
import { Avatar } from "#/components/Avatar";
import { ConfirmButton } from "#/components/ConfirmButton";
import { type Column, DataTable } from "#/components/DataTable";
import { PageHeader } from "#/components/Page";
import { AdjustPointsModal } from "#/features/admin/components/AdjustPointsModal";
import { useDeletePlayer, usePlayers } from "#/features/admin/hooks";
import { PAGE_SIZE } from "#/features/filters";
import { formatDateTime, formatPoints, plural } from "#/lib/format";

const STATUSES: OnlineStatus[] = ["all", "online", "offline"];

/** GET /admin/v1/players: filtered by status and paged on the server. It has no search. */
export function PlayersPage() {
    const [status, setStatus] = useState<OnlineStatus>("all");
    const [offset, setOffset] = useState(0);
    const players = usePlayers({ status, limit: PAGE_SIZE, offset });
    const remove = useDeletePlayer();
    const [selected, setSelected] = useState<Player | null>(null);

    const columns: Column<Player>[] = [
        {
            key: "username",
            label: "Gracz",
            isRowHeader: true,
            sortValue: (p) => p.username,
            render: (p) => (
                <div className="flex items-center gap-3">
                    <Avatar username={p.username} size="sm" />
                    <div>
                        <AppLink
                            to="/players/$userId"
                            params={{ userId: p.user_id }}
                            className="block font-medium text-foreground"
                        >
                            {p.username}
                        </AppLink>
                    </div>
                </div>
            ),
        },
        {
            key: "login",
            label: "Ostatnie logowanie",
            sortValue: (p) => p.last_login_at ?? "",
            render: (p) => (p.last_login_at ? formatDateTime(p.last_login_at) : "–"),
        },
        {
            key: "status",
            label: "Status",
            sortValue: (p) => (p.is_online ? 0 : 1),
            render: (p) => (
                <Chip
                    size="sm"
                    variant="soft"
                    color={p.is_online ? "success" : "default"}
                >
                    {p.is_online ? "Online" : "Offline"}
                </Chip>
            ),
        },
        {
            key: "coupons",
            label: "Liczba gier",
            align: "end",
            sortValue: (p) => p.coupons_count,
            render: (p) => p.coupons_count,
        },
        {
            key: "balance",
            label: "Saldo",
            align: "end",
            sortValue: (p) => p.balance,
            render: (p) => formatPoints(p.balance),
        },
        {
            key: "actions",
            label: "",
            align: "end",
            render: (p) => (
                <div className="flex justify-end gap-2">
                    <AppButton size="sm" variant="outline" onPress={() => setSelected(p)}>
                        Zmień punkty
                    </AppButton>
                    <ConfirmButton
                        size="sm"
                        variant="danger-soft"
                        isLoading={remove.isPending && remove.variables === p.user_id}
                        title={`Usunąć konto ${p.username}?`}
                        description="Gracz zniknie z rankingu i nie będzie mógł się zalogować."
                        confirmLabel="Usuń konto"
                        onConfirm={() =>
                            remove.mutate(p.user_id, {
                                onSuccess: () =>
                                    toast(`Usunięto konto ${p.username}.`, {
                                        variant: "default",
                                    }),
                            })
                        }
                    >
                        Usuń
                    </ConfirmButton>
                </div>
            ),
        },
    ];

    return (
        <>
            <PageHeader
                title="Gracze"
            />
            <AdjustPointsModal player={selected} onClose={() => setSelected(null)} />
            <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
                <Tabs
                    selectedKey={status}
                    onSelectionChange={(key) => {
                        const next = STATUSES.find((s) => s === key);
                        if (next) {
                            setStatus(next);
                            setOffset(0);
                        }
                    }}
                >
                    <Tabs.ListContainer>
                        <Tabs.List aria-label="Status graczy">
                            <Tabs.Tab id="all">
                                Wszyscy
                                <Tabs.Indicator />
                            </Tabs.Tab>
                            <Tabs.Tab id="online">
                                Online
                                <Tabs.Indicator />
                            </Tabs.Tab>
                            <Tabs.Tab id="offline">
                                Offline
                                <Tabs.Indicator />
                            </Tabs.Tab>
                        </Tabs.List>
                    </Tabs.ListContainer>
                </Tabs>
                <p className="self-center text-sm text-muted">
                    {players.data
                        ? plural(players.data.total, "gracz", "graczy", "graczy")
                        : "…"}
                </p>
            </div>
            <DataTable
                ariaLabel="Gracze"
                columns={columns}
                rows={players.data?.items}
                getRowId={(p) => p.user_id}
                isLoading={players.isLoading}
                emptyText="Brak graczy o tym statusie."
                pagination={{
                    limit: PAGE_SIZE,
                    offset,
                    total: players.data?.total ?? 0,
                    onOffsetChange: setOffset,
                }}
            />
        </>
    );
}
