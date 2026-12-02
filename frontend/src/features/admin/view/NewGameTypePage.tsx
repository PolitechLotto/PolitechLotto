import { Breadcrumbs, toast } from "@heroui/react";
import { useNavigate } from "@tanstack/react-router";
import { PageHeader } from "#/components/Page";
import {
    EMPTY_GAME_TYPE,
    GameTypeForm,
} from "#/features/games/components/GameTypeForm";
import { useSaveGameType } from "#/features/games/hooks";

export function NewGameTypePage() {
    const navigate = useNavigate();
    const save = useSaveGameType();
    return (
        <>
            <Breadcrumbs className="mb-4">
                <Breadcrumbs.Item href="/admin/games">Gry</Breadcrumbs.Item>
                <Breadcrumbs.Item>Nowy rodzaj gry</Breadcrumbs.Item>
            </Breadcrumbs>
            <PageHeader
                title="Nowy rodzaj gry"
            />
            <GameTypeForm
                initial={EMPTY_GAME_TYPE}
                submitLabel="Utwórz rodzaj gry"
                isSaving={save.isPending}
                error={save.error}
                onSubmit={(input) =>
                    save.mutate(input, {
                        onSuccess: (created) => {
                            toast.success(`Utworzono grę ${created.name}.`);
                            void navigate({ to: "/admin/games" });
                        },
                    })
                }
            />
        </>
    );
}
