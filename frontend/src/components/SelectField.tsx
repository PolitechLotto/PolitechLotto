import { Label, ListBox, Select } from "@heroui/react";

export interface SelectOption<K extends string = string> {
	value: K;
	label: string;
}

export interface SelectFieldProps<K extends string> {
	label: string;
	options: SelectOption<K>[];
	value: K;
	onChange: (value: K) => void;
	className?: string;
}

/** A single-select HeroUI Select, used for the game type, date and transaction type filters. */
export function SelectField<K extends string>({
	label,
	options,
	value,
	onChange,
	className,
}: SelectFieldProps<K>) {
	return (
		<Select
			className={className ?? "w-52"}
			value={value}
			onChange={(key) => {
				if (key !== null) onChange(key as K);
			}}
		>
			<Label>{label}</Label>
			<Select.Trigger>
				<Select.Value />
				<Select.Indicator />
			</Select.Trigger>
			<Select.Popover>
				<ListBox>
					{options.map((option) => (
						<ListBox.Item
							key={option.value}
							id={option.value}
							textValue={option.label}
						>
							{option.label}
							<ListBox.ItemIndicator />
						</ListBox.Item>
					))}
				</ListBox>
			</Select.Popover>
		</Select>
	);
}
