import { Breadcrumbs, Card, Form, toast } from "@heroui/react";
import {
    type CalendarDate,
    getLocalTimeZone,
    Time,
    toCalendarDateTime,
    today,
} from "@internationalized/date";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AppButton } from "#/components/AppButton";
import { ButtonLink } from "#/components/AppLink";
import { DateInput, TimeInput } from "#/components/DateFields";
import { Feedback, NumberInput } from "#/components/FormFields";
import { PageHeader } from "#/components/Page";
import { SelectField } from "#/components/SelectField";
import { useCreateGame, useGameTypes } from "#/features/games/hooks";

/** Schedules a one-time draw of an existing game type. */
export function PlanDrawPage() {
    const navigate = useNavigate();
    const gameTypes = useGameTypes();
    const schedule = useCreateGame();
    const active = (gameTypes.data ?? []).filter((gt) => gt.is_active);
    const [gameTypeId, setGameTypeId] = useState<string | null>(null);
    const selected = active.find((gt) => gt.id === gameTypeId) ?? active[0];
    const [price, setPrice] = useState<number | null>(null);
    const [jackpot, setJackpot] = useState<number | null>(null);
    const [date, setDate] = useState<CalendarDate | null>(
        today(getLocalTimeZone()).add({ days: 1 }),
    );
    const [time, setTime] = useState<Time | null>(new Time(18, 0));

    const ticketPrice = price ?? selected?.ticket_price ?? 1;
    const pool = jackpot ?? selected?.default_jackpot ?? 0;

    return (
        <>
            <Breadcrumbs className="mb-4">
                <Breadcrumbs.Item href="/admin/games">Gry</Breadcrumbs.Item>
                <Breadcrumbs.Item>Zaplanuj losowanie</Breadcrumbs.Item>
            </Breadcrumbs>
            <PageHeader
                title="Zaplanuj losowanie"
            />
            <Card className="max-w-xl">
                <Card.Content>
                    <Form
                        className="flex flex-col gap-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (!selected || !date || !time) return;
                            schedule.mutate(
                                {
                                    game_type_id: selected.id,
                                    ticket_price: ticketPrice,
                                    jackpot: pool,
                                    scheduled_at: toCalendarDateTime(date, time)
                                        .toDate(getLocalTimeZone())
                                        .toISOString(),
                                },
                                {
                                    onSuccess: (game) => {
                                        toast.success(`Zaplanowano ${game.name}.`);
                                        void navigate({
                                            to: "/games/$gameId",
                                            params: { gameId: game.id },
                                        });
                                    },
                                },
                            );
                        }}
                    >
                        {schedule.error && (
                            <Feedback status="danger" title={schedule.error.message} />
                        )}
                        {selected && (
                            <SelectField
                                label="Rodzaj gry"
                                className="w-full"
                                options={active.map((gt) => ({
                                    value: gt.id,
                                    label: `${gt.name} (${gt.number_pick_count} z ${gt.number_pool_size})`,
                                }))}
                                value={selected.id}
                                onChange={(id) => {
                                    setGameTypeId(id);
                                    setPrice(null);
                                    setJackpot(null);
                                }}
                            />
                        )}
                        <div className="grid gap-4 sm:grid-cols-2">
                            <NumberInput
                                label="Cena kuponu (pkt)"
                                value={ticketPrice}
                                minValue={1}
                                onChange={setPrice}
                            />
                            <NumberInput
                                label="Pula (pkt)"
                                value={pool}
                                minValue={0}
                                onChange={setJackpot}
                            />
                            <DateInput
                                label="Data losowania"
                                value={date}
                                onChange={setDate}
                                minValue={today(getLocalTimeZone())}
                            />
                            <TimeInput
                                label="Godzina losowania"
                                value={time}
                                onChange={setTime}
                            />
                        </div>
                        <div className="flex gap-3 pt-2">
                            <AppButton
                                type="submit"
                                isLoading={schedule.isPending}
                                isDisabled={!selected || !date || !time}
                            >
                                Zaplanuj losowanie
                            </AppButton>
                            <ButtonLink to="/admin/games" variant="tertiary">
                                Anuluj
                            </ButtonLink>
                        </div>
                    </Form>
                </Card.Content>
            </Card>
        </>
    );
}
