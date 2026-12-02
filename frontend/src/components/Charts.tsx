import {
	Bar,
	BarChart,
	CartesianGrid,
	Legend,
	Line,
	LineChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";

// Colors come from HeroUI theme tokens, so charts follow light and dark mode.
const AXIS = { stroke: "var(--muted)", fontSize: 12 };
const GRID = "var(--border)";
const TOOLTIP_STYLE = {
	background: "var(--surface)",
	border: "1px solid var(--border)",
	borderRadius: 12,
	color: "var(--foreground)",
};
export const SERIES_COLORS = [
	"var(--accent)",
	"var(--highlight)",
	"var(--success)",
	"var(--warning)",
	"var(--danger)",
];

export interface FrequencyChartProps {
	data: { number: number; count: number }[];
	height?: number;
	/** Tooltip name of the count, e.g. "Liczba losowań". */
	valueLabel?: string;
}

/** A count per lottery number, e.g. how often each number was drawn. */
export function FrequencyChart({
	data,
	height = 260,
	valueLabel = "Liczba losowań",
}: FrequencyChartProps) {
	return (
		<ResponsiveContainer width="100%" height={height}>
			<BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
				<CartesianGrid vertical={false} stroke={GRID} />
				<XAxis
					dataKey="number"
					tick={AXIS}
					tickLine={false}
					interval="preserveStartEnd"
				/>
				<YAxis
					allowDecimals={false}
					tick={AXIS}
					tickLine={false}
					axisLine={false}
				/>
				<Tooltip
					cursor={{ fill: "var(--default)" }}
					contentStyle={TOOLTIP_STYLE}
					labelFormatter={(n) => `Liczba ${n}`}
					formatter={(v) => [v, valueLabel]}
				/>
				<Bar dataKey="count" fill="var(--accent)" radius={[4, 4, 0, 0]} />
			</BarChart>
		</ResponsiveContainer>
	);
}

export interface TrendSeries {
	key: string;
	label: string;
}

export interface TrendChartProps {
	data: object[];
	xKey: string;
	series: TrendSeries[];
	height?: number;
	xFormatter?: (value: string) => string;
}

/** Game statistics over time. */
export function TrendChart({
	data,
	xKey,
	series,
	height = 280,
	xFormatter,
}: TrendChartProps) {
	return (
		<ResponsiveContainer width="100%" height={height}>
			<LineChart
				data={data}
				margin={{ top: 8, right: 16, bottom: 0, left: -8 }}
			>
				<CartesianGrid vertical={false} stroke={GRID} />
				<XAxis
					dataKey={xKey}
					tick={AXIS}
					tickLine={false}
					tickFormatter={xFormatter}
					minTickGap={24}
				/>
				<YAxis tick={AXIS} tickLine={false} axisLine={false} />
				<Tooltip
					contentStyle={TOOLTIP_STYLE}
					labelFormatter={(v) => (xFormatter ? xFormatter(String(v)) : v)}
				/>
				<Legend wrapperStyle={{ fontSize: 12 }} />
				{series.map((s, i) => (
					<Line
						key={s.key}
						type="monotone"
						dataKey={s.key}
						name={s.label}
						stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
						strokeWidth={2}
						dot={false}
					/>
				))}
			</LineChart>
		</ResponsiveContainer>
	);
}

export interface BarSeriesChartProps {
	data: object[];
	xKey: string;
	series: TrendSeries[];
	height?: number;
}

/** Side-by-side bars per category, e.g. points spent vs awarded per game type. */
export function BarSeriesChart({
	data,
	xKey,
	series,
	height = 280,
}: BarSeriesChartProps) {
	return (
		<ResponsiveContainer width="100%" height={height}>
			<BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -4 }}>
				<CartesianGrid vertical={false} stroke={GRID} />
				<XAxis dataKey={xKey} tick={AXIS} tickLine={false} />
				<YAxis tick={AXIS} tickLine={false} axisLine={false} />
				<Tooltip
					cursor={{ fill: "var(--default)" }}
					contentStyle={TOOLTIP_STYLE}
				/>
				<Legend wrapperStyle={{ fontSize: 12 }} />
				{series.map((s, i) => (
					<Bar
						key={s.key}
						dataKey={s.key}
						name={s.label}
						fill={SERIES_COLORS[i % SERIES_COLORS.length]}
						radius={[4, 4, 0, 0]}
					/>
				))}
			</BarChart>
		</ResponsiveContainer>
	);
}
