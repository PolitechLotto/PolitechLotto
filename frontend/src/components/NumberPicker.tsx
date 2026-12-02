import { ToggleButton } from "@heroui/react";
import { AppButton } from "./AppButton";

export interface NumberPickerValue {
	numbers: number[];
	/** Quick pick: no numbers are chosen here; the betting service picks them on purchase. */
	isQuickPick: boolean;
}

export interface NumberPickerProps {
	/** How many numbers the player picks. */
	pickCount: number;
	/** Numbers go from 1 to `poolSize`. */
	poolSize: number;
	value: NumberPickerValue;
	onChange: (value: NumberPickerValue) => void;
	isDisabled?: boolean;
}

/** True when the value can be sent as a coupon: a quick pick or a full set of numbers. */
export const isComplete = (value: NumberPickerValue, pickCount: number) =>
	value.isQuickPick || value.numbers.length === pickCount;

export function NumberPicker({
	pickCount,
	poolSize,
	value,
	onChange,
	isDisabled = false,
}: NumberPickerProps) {
	const full = value.numbers.length >= pickCount;

	const toggle = (n: number) => {
		const selected = value.numbers.includes(n);
		if (!selected && full) return;
		const numbers = selected
			? value.numbers.filter((x) => x !== n)
			: [...value.numbers, n].sort((a, b) => a - b);
		onChange({ numbers, isQuickPick: false });
	};

	return (
		<div className="flex flex-col gap-3">
			<div className="flex items-center justify-between gap-2">
				<p className="text-sm" aria-live="polite">
					{value.isQuickPick ? (
						<>
							<strong>Chybił trafił:</strong> liczby wylosujemy przy zakupie.
						</>
					) : (
						<>
							Wybrano <strong>{value.numbers.length}</strong> z {pickCount}
						</>
					)}
				</p>
				<div className="flex gap-2">
					<AppButton
						size="sm"
						variant="ghost"
						isDisabled={
							isDisabled || (value.numbers.length === 0 && !value.isQuickPick)
						}
						onPress={() => onChange({ numbers: [], isQuickPick: false })}
					>
						Wyczyść
					</AppButton>
					<AppButton
						size="sm"
						variant={value.isQuickPick ? "primary" : "secondary"}
						isDisabled={isDisabled}
						onPress={() => onChange({ numbers: [], isQuickPick: true })}
					>
						Chybił trafił
					</AppButton>
				</div>
			</div>
			<fieldset
				className="m-0 grid min-w-0 grid-cols-7 justify-items-center gap-2 border-0 p-0 sm:grid-cols-10"
				aria-label={`Wybierz ${pickCount} z liczb od 1 do ${poolSize}`}
			>
				{Array.from({ length: poolSize }, (_, i) => i + 1).map((n) => {
					const selected = value.numbers.includes(n);
					return (
						<ToggleButton
							key={n}
							isSelected={selected}
							onChange={() => toggle(n)}
							isDisabled={isDisabled || (!selected && full)}
							aria-label={`Liczba ${n}`}
							// Fixed 40px circle, so one- and two-digit numbers get the same ball.
							className={`size-10 min-w-0 shrink-0 justify-center rounded-full p-0 text-sm font-medium tabular-nums ${
								selected ? "bg-accent text-accent-foreground" : ""
							}`}
						>
							{n}
						</ToggleButton>
					);
				})}
			</fieldset>
		</div>
	);
}
