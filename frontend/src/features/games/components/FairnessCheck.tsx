import { Card } from "@heroui/react";
import { useState } from "react";
import { AppButton } from "#/components/AppButton";
import { Feedback } from "#/components/FormFields";
import type { GameWithType } from "#/features/games/hooks";
import { sha256Hex } from "#/lib/sha256";

export function FairnessCheck({ game }: { game: GameWithType }) {
	const [check, setCheck] = useState<"idle" | "match" | "mismatch">("idle");
	const seed = game.seed ?? "";

	return (
		<Card>
			<Card.Header>
				<Card.Title>Sprawdź uczciwość losowania</Card.Title>
				<Card.Description>
					Hash opublikowaliśmy przed losowaniem. SHA-256 ujawnionego teraz
					ziarna musi być z nim zgodny.
				</Card.Description>
			</Card.Header>
			<Card.Content className="gap-3 text-sm">
				<div>
					<p className="mb-1 text-muted">Hash</p>
					<code className="block break-all rounded-lg bg-default p-3 text-xs">
						{game.seed_hash}
					</code>
				</div>
				<div>
					<p className="mb-1 text-muted">Seed</p>
					<code className="block break-all rounded-lg bg-default p-3 text-xs">
						{seed}
					</code>
				</div>
				{check === "match" && (
					<Feedback
						status="success"
						title="Hashe są zgodne. Losowanie było uczciwe."
					/>
				)}
				{check === "mismatch" && (
					<Feedback status="danger" title="Hashe się nie zgadzają." />
				)}
			</Card.Content>
			<Card.Footer>
				<AppButton
					variant="secondary"
					onPress={async () =>
						setCheck(
							(await sha256Hex(seed)) === game.seed_hash ? "match" : "mismatch",
						)
					}
				>
					Sprawdź w przeglądarce
				</AppButton>
			</Card.Footer>
		</Card>
	);
}
