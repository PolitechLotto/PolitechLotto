import { Chip } from "@heroui/react";
import type { CouponStatus, GameStatus } from "#/api/types";

type Status = GameStatus | CouponStatus | "inactive" | "active_type";

const STYLE: Record<
	Status,
	{
		label: string;
		color: "accent" | "success" | "danger" | "warning" | "default";
	}
> = {
	scheduled: { label: "Nadchodząca", color: "accent" },
	finished: { label: "Zakończona", color: "default" },
	cancelled: { label: "Odwołana", color: "danger" },
	active: { label: "Czeka na losowanie", color: "accent" },
	won: { label: "Wygrany", color: "success" },
	lost: { label: "Przegrany", color: "default" },
	refunded: { label: "Zwrócony", color: "warning" },
	inactive: { label: "Wyłączona", color: "warning" },
	active_type: { label: "Aktywna", color: "success" },
};

export function StatusChip({ status }: { status: Status }) {
	const { label, color } = STYLE[status];
	return (
		<Chip size="sm" variant="soft" color={color}>
			{label}
		</Chip>
	);
}
