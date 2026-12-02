import { Card } from "@heroui/react";
import type { ReactNode } from "react";

export function PageHeader({
	title,
	description,
	actions,
}: {
	title: string;
	description?: ReactNode;
	actions?: ReactNode;
}) {
	return (
		<header className="mb-6 flex flex-wrap items-end justify-between gap-4">
			<div>
				<h1 className="text-3xl font-bold tracking-tight">{title}</h1>
				{description && <p className="mt-1 text-muted">{description}</p>}
			</div>
			{actions && <div className="flex gap-2">{actions}</div>}
		</header>
	);
}

/**
 * A metric card. Tiles in one grid row stretch to the same height; the value is centred
 * vertically in the space under the label, so a taller neighbour (e.g. one with a meter)
 * leaves even space above and below the value instead of a gap at one end.
 */
export function StatTile({
	label,
	value,
	hint,
	children,
}: {
	label: string;
	value: ReactNode;
	hint?: ReactNode;
	/** Extra content under the value, e.g. a Meter track. */
	children?: ReactNode;
}) {
	return (
		<Card className="h-full">
			<Card.Content className="h-full gap-1">
				<p className="text-sm text-muted">{label}</p>
				<div className="flex flex-1 flex-col justify-center gap-1">
					<p className="text-2xl font-bold tabular-nums">{value}</p>
					{children}
					{hint && <p className="text-xs text-muted">{hint}</p>}
				</div>
			</Card.Content>
		</Card>
	);
}

export function Section({
	title,
	actions,
	children,
}: {
	title: string;
	actions?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section className="mb-10">
			<div className="mb-4 flex flex-wrap items-end justify-between gap-3">
				<h2 className="text-xl font-semibold">{title}</h2>
				{actions}
			</div>
			{children}
		</section>
	);
}
