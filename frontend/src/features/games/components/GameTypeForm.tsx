import { Card, Form, Label, Switch, TextArea, TextField } from "@heroui/react";
import { useState } from "react";
import { AppButton } from "#/components/AppButton";
import { ButtonLink } from "#/components/AppLink";
import { Feedback, NumberInput, TextInput } from "#/components/FormFields";
import {
    NumberPicker,
    type NumberPickerValue,
} from "#/components/NumberPicker";
import { SelectField } from "#/components/SelectField";
import type {
    GameTypeDetails,
    GameTypeFormValues,
} from "#/features/games/hooks";
import { formatInterval } from "#/lib/format";

const INTERVALS = ["none", "60", "720", "1440", "10080"] as const;
type IntervalOption = (typeof INTERVALS)[number];
const INTERVAL_OPTIONS = INTERVALS.map((value) => ({
    value,
    label:
        value === "none"
            ? "Tylko jednorazowe losowania"
            : formatInterval(Number(value)),
}));

export const EMPTY_GAME_TYPE: GameTypeFormValues = {
    name: "",
    description: "",
    number_pool_size: 49,
    number_pick_count: 6,
    ticket_price: 2,
    default_jackpot: 10000,
    is_active: true,
    interval_minutes: 1440,
    prize_tiers: [
        { hits: 3, fixed_prize: 10 },
        { hits: 4, fixed_prize: 100 },
        { hits: 5, fixed_prize: 1000 },
        { hits: 6, fixed_prize: 0 },
    ],
};

export function toInput(gt: GameTypeDetails): GameTypeFormValues {
    return {
        name: gt.name,
        description: gt.description,
        number_pool_size: gt.number_pool_size,
        number_pick_count: gt.number_pick_count,
        ticket_price: gt.ticket_price,
        default_jackpot: gt.default_jackpot,
        is_active: gt.is_active,
        interval_minutes: gt.schedule?.interval_minutes ?? null,
        prize_tiers: gt.prize_tiers.map(({ hits, fixed_prize }) => ({
            hits,
            fixed_prize,
        })),
    };
}

interface KeyedTier {
    key: number;
    hits: number;
    fixed_prize: number;
}

let tierKeySeq = 0;
const nextTierKey = () => {
    tierKeySeq += 1;
    return tierKeySeq;
};

export interface GameTypeFormProps {
    initial: GameTypeFormValues;
    submitLabel: string;
    isSaving: boolean;
    error: Error | null;
    onSubmit: (input: GameTypeFormValues) => void;
}

/** The admin form for creating and editing a game type. */
export function GameTypeForm({
    initial,
    submitLabel,
    isSaving,
    error,
    onSubmit,
}: GameTypeFormProps) {
    const [form, setForm] = useState<GameTypeFormValues>(initial);
    const [preview, setPreview] = useState<NumberPickerValue>({
        numbers: [],
        isQuickPick: false,
    });
    const set = <K extends keyof GameTypeFormValues>(
        key: K,
        value: GameTypeFormValues[K],
    ) => setForm((f) => ({ ...f, [key]: value }));

    // Tiers keep a stable key and their order while editing; they are sorted on submit.
    const [tiers, setTiers] = useState<KeyedTier[]>(() =>
        [...initial.prize_tiers]
            .sort((a, b) => a.hits - b.hits)
            .map((t) => ({ ...t, key: nextTierKey() })),
    );
    const topHits = Math.max(0, ...tiers.map((t) => t.hits));
    const nameError = form.name.trim() ? null : "Nadaj grze nazwę.";

    const setTier = (key: number, field: "hits" | "fixed_prize", value: number) =>
        setTiers((all) =>
            all.map((t) => (t.key === key ? { ...t, [field]: value } : t)),
        );

    return (
        <Form
            className="grid gap-8 lg:grid-cols-[1.4fr_1fr]"
            onSubmit={(e) => {
                e.preventDefault();
                if (!nameError)
                    onSubmit({
                        ...form,
                        name: form.name.trim(),
                        prize_tiers: [...tiers]
                            .sort((a, b) => a.hits - b.hits)
                            .map(({ hits, fixed_prize }) => ({ hits, fixed_prize })),
                    });
            }}
        >
            <div className="flex flex-col gap-6">
                {error && <Feedback status="danger" title={error.message} />}
                <Card>
                    <Card.Header>
                        <Card.Title>Zasady</Card.Title>
                    </Card.Header>
                    <Card.Content className="gap-4">
                        <TextInput
                            label="Nazwa"
                            name="name"
                            value={form.name}
                            onChange={(v) => set("name", v)}
                            error={form.name ? null : nameError}
                        />
                        <TextField
                            value={form.description}
                            onChange={(v) => set("description", v)}
                            fullWidth
                        >
                            <Label>Opis</Label>
                            <TextArea rows={2} />
                        </TextField>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <NumberInput
                                label="Wielkość puli liczb"
                                value={form.number_pool_size}
                                minValue={3}
                                maxValue={99}
                                onChange={(v) => set("number_pool_size", v)}
                                description="Liczby od 1 do tej wartości."
                            />
                            <NumberInput
                                label="Liczb do wytypowania"
                                value={form.number_pick_count}
                                minValue={1}
                                maxValue={form.number_pool_size - 1}
                                onChange={(v) => set("number_pick_count", v)}
                            />
                            <NumberInput
                                label="Cena kuponu (pkt)"
                                value={form.ticket_price}
                                minValue={1}
                                onChange={(v) => set("ticket_price", v)}
                            />
                            <NumberInput
                                label="Domyślna pula (pkt)"
                                value={form.default_jackpot}
                                minValue={0}
                                onChange={(v) => set("default_jackpot", v)}
                            />
                        </div>
                    </Card.Content>
                </Card>

                <Card>
                    <Card.Header>
                        <Card.Title>Progi wygranych</Card.Title>
                    </Card.Header>
                    <Card.Content className="gap-3">
                        {tiers.map((tier) => (
                            <div
                                key={tier.key}
                                className="grid grid-cols-[1fr_1fr_auto] items-end gap-3"
                            >
                                <NumberInput
                                    label="Trafienia"
                                    value={tier.hits}
                                    minValue={1}
                                    maxValue={form.number_pick_count}
                                    onChange={(v) => setTier(tier.key, "hits", v)}
                                />
                                {tier.hits === topHits ? (
                                    <div className="pb-2 text-sm font-medium">Pula</div>
                                ) : (
                                    <NumberInput
                                        label="Wygrana (pkt)"
                                        value={tier.fixed_prize}
                                        onChange={(v) => setTier(tier.key, "fixed_prize", v)}
                                    />
                                )}
                                <AppButton
                                    variant="ghost"
                                    size="sm"
                                    aria-label={`Usuń próg ${tier.hits} trafień`}
                                    isDisabled={tiers.length <= 1}
                                    onPress={() =>
                                        setTiers((all) => all.filter((t) => t.key !== tier.key))
                                    }
                                >
                                    Usuń
                                </AppButton>
                            </div>
                        ))}
                        <AppButton
                            variant="outline"
                            size="sm"
                            className="self-start"
                            isDisabled={tiers.length >= form.number_pick_count}
                            onPress={() =>
                                setTiers((all) => [
                                    ...all,
                                    {
                                        key: nextTierKey(),
                                        hits: Math.min(form.number_pick_count, topHits + 1),
                                        fixed_prize: 0,
                                    },
                                ])
                            }
                        >
                            Dodaj próg
                        </AppButton>
                    </Card.Content>
                </Card>

                <Card>
                    <Card.Header>
                        <Card.Title>Harmonogram</Card.Title>
                    </Card.Header>
                    <Card.Content className="gap-4">
                        <SelectField
                            label="Powtarzanie"
                            className="w-64"
                            options={INTERVAL_OPTIONS}
                            value={
                                form.interval_minutes
                                    ? (String(form.interval_minutes) as IntervalOption)
                                    : "none"
                            }
                            onChange={(v) =>
                                set("interval_minutes", v === "none" ? null : Number(v))
                            }
                        />
                        {/* Only :disable exists, so a disabled type cannot be switched back on. */}
                        <Switch
                            isSelected={form.is_active}
                            isDisabled={!initial.is_active}
                            onChange={(v) => set("is_active", v)}
                        >
                            <Switch.Content>
                                <Switch.Control>
                                    <Switch.Thumb />
                                </Switch.Control>
                                Aktywna: gracze mogą kupować kupony
                            </Switch.Content>
                        </Switch>
                        {initial.is_active ? (
                            !form.is_active && (
                                <p className="text-xs text-warning">
                                    Wyłączenie jest nieodwracalne i zatrzyma harmonogram.
                                </p>
                            )
                        ) : (
                            <p className="text-xs text-muted">
                                Ten rodzaj gry jest wyłączony. Nie można go ponownie włączyć.
                            </p>
                        )}
                    </Card.Content>
                </Card>

                <div className="flex gap-3">
                    <AppButton type="submit" isLoading={isSaving}>
                        {submitLabel}
                    </AppButton>
                    <ButtonLink to="/admin/games" variant="tertiary">
                        Anuluj
                    </ButtonLink>
                </div>
            </div>

            <aside>
                <Card className="lg:sticky lg:top-24">
                    <Card.Header>
                        <Card.Title>Podgląd</Card.Title>
                    </Card.Header>
                    <Card.Content>
                        <NumberPicker
                            pickCount={form.number_pick_count}
                            poolSize={form.number_pool_size}
                            value={preview}
                            onChange={setPreview}
                        />
                    </Card.Content>
                </Card>
            </aside>
        </Form>
    );
}
