export interface NumberBallsProps {
	numbers: number[];
	/** Numbers shown as hits (filled). When omitted, every ball is filled. */
	highlight?: number[];
	size?: "sm" | "md";
}

/** A row of lottery balls, e.g. the winning numbers or the numbers on a coupon. */
export function NumberBalls({
	numbers,
	highlight,
	size = "md",
}: NumberBallsProps) {
	const dimension = size === "sm" ? "size-7 text-xs" : "size-10 text-sm";
	return (
		<ul className="flex flex-wrap gap-1.5" aria-label="Liczby">
			{numbers.map((n) => {
				const hit = highlight ? highlight.includes(n) : true;
				return (
					<li
						key={n}
						className={`${dimension} flex items-center justify-center rounded-full font-semibold tabular-nums ${
							hit
								? "bg-accent text-accent-foreground shadow-[inset_0_0_0_2px_color-mix(in_oklab,var(--brand-ice)_55%,transparent)]"
								: "border border-border bg-surface text-foreground"
						}`}
					>
						{n}
					</li>
				);
			})}
		</ul>
	);
}
