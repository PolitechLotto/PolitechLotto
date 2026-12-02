import { formatDuration } from "#/lib/format";
import { useNow } from "#/lib/useNow";

export function Countdown({
	to,
	className,
}: {
	to: string;
	className?: string;
}) {
	const now = useNow();
	const left = Date.parse(to) - now;
	return (
		<time dateTime={to} className={`tabular-nums ${className ?? ""}`}>
			{left > 0 ? formatDuration(left) : "Trwa losowanie…"}
		</time>
	);
}
