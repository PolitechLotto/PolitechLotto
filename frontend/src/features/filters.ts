import type { SelectOption } from "#/components/SelectField";

export type DateRange = "all" | "7" | "30" | "90";

export const DATE_RANGE_OPTIONS: SelectOption<DateRange>[] = [
	{ value: "all", label: "Cały okres" },
	{ value: "7", label: "Ostatnie 7 dni" },
	{ value: "30", label: "Ostatnie 30 dni" },
	{ value: "90", label: "Ostatnie 90 dni" },
];

/**
 * The `from` query parameter for a range: midnight N days ago, as ISO. Rounded to
 * the day so it stays the same between renders (it is part of the query key).
 */
export function toFrom(range: DateRange): string | undefined {
	if (range === "all") return undefined;
	const start = new Date();
	start.setHours(0, 0, 0, 0);
	start.setDate(start.getDate() - Number(range));
	return start.toISOString();
}

export const PAGE_SIZE = 10;
