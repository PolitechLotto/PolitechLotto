import { Card, Chip, EmptyState, Meter } from "@heroui/react";
import { getRouteApi, useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { useSession } from "#/api/session";
import { ApiError } from "#/api/types";
import { AppLink, ButtonLink } from "#/components/AppLink";
import { Avatar } from "#/components/Avatar";
import { DataTable } from "#/components/DataTable";
import { Section, StatTile } from "#/components/Page";
import { SelectField } from "#/components/SelectField";
import { couponColumns } from "#/features/coupons/components/couponColumns";
import { useCoupons } from "#/features/coupons/hooks";
import { PAGE_SIZE } from "#/features/filters";
import { useGameTypes } from "#/features/games/hooks";
import { usePlayerProfile } from "#/features/players/hooks";
import {
    formatDateTime,
    formatNumber,
    formatPercent,
    formatPoints,
    plural,
} from "#/lib/format";

const routeApi = getRouteApi("/players/$userId");

export function PlayerProfilePage() {
    const { userId } = routeApi.useParams();
    const session = useSession();
    const location = useLocation();
    const profile = usePlayerProfile(userId);
    const gameTypes = useGameTypes();
    const [gameTypeId, setGameTypeId] = useState("all");
    const [offset, setOffset] = useState(0);
    // GET /betting/v1/coupons needs a logged-in caller; it hides other players' active coupons.
    const coupons = useCoupons({
        userId,
        gameTypeId: gameTypeId === "all" ? undefined : gameTypeId,
        limit: PAGE_SIZE,
        offset,
    });

    if (profile.error instanceof ApiError && profile.error.status === 404) {
        return (
            <EmptyState className="flex flex-col items-center gap-4 py-24 text-center">
                <h1 className="text-3xl font-bold">Nie znaleziono gracza</h1>
                <p className="text-muted">
                    Ten gracz nie istnieje albo jego konto zostało usunięte.
                </p>
                <ButtonLink to="/leaderboard">Wróć do rankingu</ButtonLink>
            </EmptyState>
        );
    }

    const { user, wallet, couponsPlayed, wins } = profile;
    const isMe = userId === session.userId;
    const username = user?.username ?? "…";
    const loggedOut = session.userId === null;
    const gameTypeOptions = [
        { value: "all", label: "Wszystkie gry" },
        ...(gameTypes.data ?? []).map((gt) => ({ value: gt.id, label: gt.name })),
    ];

    return (
        <>
            <Card className="mb-8 bg-linear-to-br from-surface to-accent-soft">
                <Card.Content className="flex-row flex-wrap items-center gap-6">
                    <Avatar username={user?.username ?? "?"} size="lg" />
                    <div className="flex-1">
                        <div className="flex items-center gap-3">
                            <h1 className="text-3xl font-bold tracking-tight">{username}</h1>
                            {user && (
                                <Chip
                                    size="sm"
                                    variant="soft"
                                    color={user.is_online ? "success" : "default"}
                                >
                                    {user.is_online ? "Online" : "Offline"}
                                </Chip>
                            )}
                        </div>
                        <p className="mt-1 text-muted">
                            {user?.last_login_at
                                ? `Ostatnie logowanie: ${formatDateTime(user.last_login_at)}`
                                : "Jeszcze się nie logował"}
                        </p>
                    </div>
                    {isMe && (
                        <ButtonLink to="/profile" variant="primary">
                            Zobacz profil prywatny
                        </ButtonLink>
                    )}
                </Card.Content>
            </Card>

            <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile
                    label="Suma wygranych"
                    value={wallet ? formatPoints(wallet.total_won) : "…"}
                />
                <StatTile
                    label="Saldo"
                    value={wallet ? formatPoints(wallet.balance) : "…"}
                />
                <StatTile
                    label="Największa wygrana"
                    value={wins ? formatPoints(wins.biggest) : loggedOut ? "–" : "…"}
                    hint={loggedOut ? "Widoczna po zalogowaniu" : undefined}
                />
                <StatTile
                    label="Skuteczność"
                    value={
                        wins && couponsPlayed !== undefined
                            ? formatPercent(wins.won, couponsPlayed)
                            : loggedOut
                                ? "–"
                                : "…"
                    }
                    hint={
                        wins && couponsPlayed !== undefined
                            ? `${formatNumber(wins.won)} z ${plural(couponsPlayed, "kuponu", "kuponów", "kuponów")} wygrało`
                            : loggedOut
                                ? "Widoczna po zalogowaniu"
                                : undefined
                    }
                >
                    <Meter
                        value={wins?.won ?? 0}
                        maxValue={Math.max(1, couponsPlayed ?? 0)}
                        color="success"
                        size="sm"
                        aria-label="Odsetek wygranych kuponów"
                    >
                        <Meter.Track>
                            <Meter.Fill />
                        </Meter.Track>
                    </Meter>
                </StatTile>
            </div>

            <Section
                title={isMe ? "Kupony" : "Rozliczone kupony"}
                actions={
                    <SelectField
                        label="Gra"
                        options={gameTypeOptions}
                        value={gameTypeId}
                        onChange={(v) => {
                            setGameTypeId(v);
                            setOffset(0);
                        }}
                    />
                }
            >
                {loggedOut ? (
                    <p className="text-muted">
                        <AppLink to="/login" search={{ redirect: location.href }}>
                            Zaloguj się
                        </AppLink>
                        , aby zobaczyć kupony gracza.
                    </p>
                ) : (
                    <DataTable
                        ariaLabel={`Kupony gracza ${username}`}
                        columns={couponColumns}
                        rows={coupons.data?.items}
                        getRowId={(c) => c.id}
                        isLoading={profile.isLoading || coupons.isLoading}
                        emptyText="Ten gracz nie ma jeszcze kuponów."
                        pagination={{
                            limit: PAGE_SIZE,
                            offset,
                            total: coupons.data?.total ?? 0,
                            onOffsetChange: setOffset,
                        }}
                    />
                )}
            </Section>
        </>
    );
}
