export const LOCALE = "pl-PL";

const dateTime = new Intl.DateTimeFormat(LOCALE, {
	day: "numeric",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
});
const date = new Intl.DateTimeFormat(LOCALE, {
	day: "numeric",
	month: "short",
	year: "numeric",
});
const number = new Intl.NumberFormat(LOCALE);
const pluralRules = new Intl.PluralRules(LOCALE);

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatDate = (iso: string) => date.format(new Date(iso));
export const formatNumber = (n: number) => number.format(n);
export const formatPoints = (n: number) => `${number.format(n)} pkt`;
export const formatSignedPoints = (n: number) =>
	`${n > 0 ? "+" : ""}${number.format(n)} pkt`;

/**
 * Picks the Polish plural form: `plural(1, "kupon", "kupony", "kuponów")` → "1 kupon",
 * 3 → "3 kupony", 5 → "5 kuponów".
 */
export function plural(
	n: number,
	one: string,
	few: string,
	many: string,
): string {
	const rule = pluralRules.select(n);
	const word = rule === "one" ? one : rule === "few" ? few : many;
	return `${number.format(n)} ${word}`;
}

/** "1 trafienie", "3 trafienia", "5 trafień". */
export const formatHits = (n: number) =>
	plural(n, "trafienie", "trafienia", "trafień");

/** "2 d 4 h", "3 h 12 min", "4 min 05 s": the time left until a draw. */
export function formatDuration(ms: number): string {
	if (ms <= 0) return "0 s";
	const s = Math.floor(ms / 1000);
	const d = Math.floor(s / 86400);
	const h = Math.floor((s % 86400) / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = s % 60;
	if (d > 0) return `${d} d ${h} h`;
	if (h > 0) return `${h} h ${String(m).padStart(2, "0")} min`;
	return `${m} min ${String(sec).padStart(2, "0")} s`;
}

export function formatInterval(minutes: number): string {
	if (minutes % 1440 === 0) {
		const days = minutes / 1440;
		if (days === 1) return "Codziennie";
		if (days === 7) return "Co tydzień";
		return `Co ${plural(days, "dzień", "dni", "dni")}`;
	}
	if (minutes % 60 === 0) {
		const hours = minutes / 60;
		if (hours === 1) return "Co godzinę";
		return `Co ${plural(hours, "godzinę", "godziny", "godzin")}`;
	}
	return `Co ${minutes} min`;
}

const percent = new Intl.NumberFormat(LOCALE, {
	style: "percent",
	maximumFractionDigits: 0,
});

/** `part` of `whole` as a rounded percentage ("11%"); 0% when `whole` is 0. */
export const formatPercent = (part: number, whole: number) =>
	percent.format(whole > 0 ? part / whole : 0);
