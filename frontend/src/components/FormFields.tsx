import {
	Alert,
	Description,
	FieldError,
	Input,
	Label,
	NumberField,
	TextField,
} from "@heroui/react";
import type { ReactNode } from "react";

export interface TextInputProps {
	label: string;
	name: string;
	value: string;
	onChange: (value: string) => void;
	type?: "text" | "email" | "password";
	error?: string | null;
	description?: string;
	autoComplete?: string;
	isRequired?: boolean;
}

export function TextInput({
	label,
	name,
	value,
	onChange,
	type = "text",
	error,
	description,
	autoComplete,
	isRequired,
}: TextInputProps) {
	return (
		<TextField
			name={name}
			type={type}
			value={value}
			onChange={onChange}
			isInvalid={Boolean(error)}
			isRequired={isRequired}
			autoComplete={autoComplete}
			fullWidth
		>
			<Label>{label}</Label>
			<Input />
			{description && !error && <Description>{description}</Description>}
			<FieldError>{error}</FieldError>
		</TextField>
	);
}

export interface NumberInputProps {
	label: string;
	value: number;
	onChange: (value: number) => void;
	minValue?: number;
	maxValue?: number;
	description?: string;
}

export function NumberInput({
	label,
	value,
	onChange,
	minValue = 0,
	maxValue,
	description,
}: NumberInputProps) {
	return (
		<NumberField
			value={value}
			onChange={(v) => onChange(Number.isNaN(v) ? minValue : v)}
			minValue={minValue}
			maxValue={maxValue}
			fullWidth
		>
			<Label>{label}</Label>
			<NumberField.Group>
				<NumberField.DecrementButton />
				<NumberField.Input />
				<NumberField.IncrementButton />
			</NumberField.Group>
			{description && <Description>{description}</Description>}
		</NumberField>
	);
}

export function Feedback({
	status,
	title,
	children,
}: {
	status: "success" | "danger" | "warning" | "accent";
	title: string;
	children?: ReactNode;
}) {
	return (
		<Alert status={status}>
			<Alert.Indicator />
			<Alert.Content>
				<Alert.Title>{title}</Alert.Title>
				{children && <Alert.Description>{children}</Alert.Description>}
			</Alert.Content>
		</Alert>
	);
}
