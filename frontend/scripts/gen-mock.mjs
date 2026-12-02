// Generates public/mock/db.json, a consistent snapshot shaped after ADR 007.
// Run from frontend/: node scripts/gen-mock.mjs public/mock/db.json
// Same seed, same data: rerunning only changes what you edit here.
import { createHash } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const OUT = process.argv[2] ?? "public/mock/db.json";
const NOW = new Date("2026-12-01T12:00:00Z").getTime();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

let s = 20261201;
const rand = () => {
	s = (s * 1664525 + 1013904223) % 4294967296;
	return s / 4294967296;
};
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (arr) => arr[int(0, arr.length - 1)];
let idn = 0;
const uuid = (prefix) => {
	idn += 1;
	const h = createHash("md5").update(`${prefix}-${idn}`).digest("hex");
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const iso = (t) => new Date(t).toISOString();
const sha = (x) => createHash("sha256").update(x).digest("hex");
const drawNumbers = (count, pool) => {
	const set = new Set();
	while (set.size < count) set.add(int(1, pool));
	return [...set].sort((a, b) => a - b);
};

// ---------- auth ----------
const names = [
	"demo_player", "admin", "kasia_k", "bartek99", "lucky_star", "ola_numbers", "mr_jackpot",
	"zosia_w", "piotr_gra", "night_owl", "anna_m", "tomek_lotto", "quickpick_queen", "marek_7",
	"ewa_draws", "kuba_k",
];
const users = names.map((username, i) => ({
	id: uuid("user"),
	email: `${username.replace(/_/g, ".")}@example.com`,
	username,
	role: username === "admin" ? "admin" : "player",
	created_at: iso(NOW - (200 - i * 9) * DAY - int(0, 20) * HOUR),
	last_login_at: iso(NOW - int(1, 72) * HOUR),
	last_seen_at: iso(NOW - int(5, 600) * MIN),
	deleted_at: null,
}));
// A few players are "online": seen in the last ONLINE_MINUTES (see src/api/types.ts).
// Fixed offsets, so the random sequence (and every other value) stays the same.
const ONLINE = { demo_player: 1, admin: 2, kasia_k: 4, quickpick_queen: 7, marek_7: 9 };
for (const u of users) {
	if (u.username in ONLINE) u.last_seen_at = iso(NOW - ONLINE[u.username] * MIN);
}
const me = users[0];
const admin = users[1];

// ---------- lotto ----------
const gameTypes = [
	{ name: "Klasyk 6/49", description: "Wybierz 6 liczb z 49. Klasyka gatunku.", number_pool_size: 49, number_pick_count: 6, ticket_price: 3, default_jackpot: 20000, is_active: true, interval: 24 * 60, tiers: [[3, 10], [4, 100], [5, 1500], [6, 0]] },
	{ name: "Mini Lotto", description: "Pięć liczb z 42, losowanie dwa razy dziennie.", number_pool_size: 42, number_pick_count: 5, ticket_price: 2, default_jackpot: 5000, is_active: true, interval: 12 * 60, tiers: [[3, 15], [4, 250], [5, 0]] },
	{ name: "Szybka Trójka", description: "Trzy liczby z 20. Losowanie co godzinę.", number_pool_size: 20, number_pick_count: 3, ticket_price: 1, default_jackpot: 300, is_active: true, interval: 60, tiers: [[2, 5], [3, 0]] },
	{ name: "Super 7", description: "Siedem liczb z 35. Wstrzymana na czas zmiany zasad.", number_pool_size: 35, number_pick_count: 7, ticket_price: 4, default_jackpot: 40000, is_active: false, interval: 7 * 24 * 60, tiers: [[4, 20], [5, 200], [6, 3000], [7, 0]] },
];

const game_types = [];
const prize_tiers = [];
const game_schedules = [];
const games = [];

for (const gt of gameTypes) {
	const id = uuid("gt");
	const { tiers, interval, ...rest } = gt;
	game_types.push({ id, ...rest });
	for (const [hits, fixed_prize] of tiers) prize_tiers.push({ id: uuid("tier"), game_type_id: id, hits, fixed_prize });
	const scheduleId = uuid("sched");
	const step = interval * MIN;
	// next game: first slot after NOW
	const firstFuture = NOW + (gt.number_pool_size === 20 ? 23 * MIN : int(2, 10) * HOUR + int(0, 59) * MIN);
	game_schedules.push({ id: scheduleId, game_type_id: id, interval_minutes: interval, next_game_at: iso(gt.is_active ? firstFuture : firstFuture + 14 * DAY), is_active: gt.is_active });

	const finishedCount = gt.is_active ? (interval === 60 ? 30 : 16) : 6;
	const pastStart = gt.is_active ? firstFuture : firstFuture - 20 * DAY;
	let n = 1;
	for (let k = finishedCount; k >= 1; k--) {
		const at = pastStart - k * step;
		const seed = sha(`seed-${id}-${k}`).slice(0, 32);
		const cancelled = gt.is_active && k === 4 && interval !== 60;
		games.push({
			id: uuid("game"),
			game_type_id: id,
			game_schedule_id: scheduleId,
			name: `${gt.name} #${100 + n}`,
			ticket_price: gt.ticket_price,
			jackpot: gt.default_jackpot + int(0, 10) * 100,
			status: cancelled ? "cancelled" : "finished",
			scheduled_at: iso(at),
			started_at: cancelled ? null : iso(at),
			finished_at: cancelled ? null : iso(at + 2 * MIN),
			seed_hash: sha(seed),
			seed: cancelled ? null : seed,
			winning_numbers: cancelled ? null : drawNumbers(gt.number_pick_count, gt.number_pool_size),
		});
		n++;
	}
	if (gt.is_active) {
		for (let k = 0; k < 3; k++) {
			const seed = sha(`seed-${id}-f${k}`).slice(0, 32);
			games.push({
				id: uuid("game"), game_type_id: id, game_schedule_id: scheduleId, name: `${gt.name} #${100 + n}`,
				ticket_price: gt.ticket_price, jackpot: gt.default_jackpot + int(0, 10) * 100 + (k === 0 ? 2500 : 0),
				status: "scheduled", scheduled_at: iso(firstFuture + k * step), started_at: null, finished_at: null,
				seed_hash: sha(seed), seed: null, winning_numbers: null,
			});
			n++;
		}
	}
}
// one-time special game
{
	const gt = game_types[0];
	const seed = sha("special").slice(0, 32);
	games.push({
		id: uuid("game"), game_type_id: gt.id, game_schedule_id: null, name: "Sylwestrowe Losowanie",
		ticket_price: 5, jackpot: 100000, status: "scheduled", scheduled_at: iso(Date.parse("2026-12-31T23:00:00Z")),
		started_at: null, finished_at: null, seed_hash: sha(seed), seed: null, winning_numbers: null,
	});
}

// ---------- betting + wallet ----------
const tiersFor = (gtId) => prize_tiers.filter((t) => t.game_type_id === gtId);
const coupons = [];
const transactions = [];
let balance = 0;
const tx = (amount, type, at, reference_id = null) => {
	balance += amount;
	transactions.push({ id: uuid("tx"), user_id: me.id, amount, balance_after: balance, type, reference_id, created_at: iso(at) });
};
tx(1000, "signup_bonus", Date.parse(me.created_at));
tx(250, "admin_adjustment", NOW - 40 * DAY, admin.id);

const myGames = games
	.filter((g) => g.status !== "finished" || rand() < 0.45)
	.filter((g) => game_types.find((t) => t.id === g.game_type_id).is_active)
	.sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at));
for (const g of myGames) {
	if (g.game_schedule_id === null) continue;
	const gt = game_types.find((t) => t.id === g.game_type_id);
	const nCoupons = g.status === "scheduled" ? (rand() < 0.5 ? 1 : 0) : int(1, 2);
	for (let c = 0; c < nCoupons; c++) {
		const quick = rand() < 0.4;
		let numbers = drawNumbers(gt.number_pick_count, gt.number_pool_size);
		// make some coupons hit more for a nicer demo
		if (g.status === "finished" && rand() < 0.3) {
			const keep = g.winning_numbers.slice(0, Math.max(2, gt.number_pick_count - 2));
			const extra = numbers.filter((x) => !keep.includes(x)).slice(0, gt.number_pick_count - keep.length);
			numbers = [...keep, ...extra].sort((a, b) => a - b);
		}
		const bought = Date.parse(g.scheduled_at) - int(1, 40) * MIN;
		const id = uuid("coupon");
		let status = "active";
		let hits = null;
		let points_won = null;
		if (g.status === "finished") {
			hits = numbers.filter((x) => g.winning_numbers.includes(x)).length;
			const tier = tiersFor(gt.id).find((t) => t.hits === hits);
			const maxHits = Math.max(...tiersFor(gt.id).map((t) => t.hits));
			points_won = tier ? (tier.hits === maxHits ? g.jackpot : tier.fixed_prize) : 0;
			status = points_won > 0 ? "won" : "lost";
		} else if (g.status === "cancelled") {
			status = "refunded";
		}
		coupons.push({ id, user_id: me.id, game_id: g.id, game_type_id: gt.id, numbers, is_quick_pick: quick, price: g.ticket_price, status, hits, points_won, created_at: iso(bought) });
		tx(-g.ticket_price, "purchase", bought, id);
		if (status === "won") tx(points_won, "prize", Date.parse(g.finished_at), id);
		if (status === "refunded") tx(g.ticket_price, "refund", Date.parse(g.scheduled_at) + 5 * MIN, id);
	}
}
transactions.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
// recompute balance_after in time order
balance = 0;
for (const t of transactions) {
	balance += t.amount;
	t.balance_after = balance;
}
const myTotalWon = transactions.filter((t) => t.type === "prize").reduce((a, t) => a + t.amount, 0);

const wallets = users
	.filter((u) => u.role === "player")
	.map((u) =>
		u.id === me.id
			? { user_id: u.id, balance, total_won: myTotalWon, updated_at: transactions.at(-1).created_at }
			: { user_id: u.id, balance: int(80, 3200), total_won: int(0, 4200), updated_at: iso(NOW - int(1, 200) * HOUR) },
	);

// ---------- admin ----------
const reports = [];
const mkReport = (type, days) => {
	const r = { id: uuid("report"), created_by: admin.id, type, period_from: iso(NOW - days * DAY).slice(0, 10), period_to: iso(NOW - DAY).slice(0, 10), created_at: iso(NOW - 3 * HOUR) };
	reports.push(r);
	return r;
};
const daily = mkReport("daily_summary", 30);
const daily_summary_report_rows = [];
for (let d = 30; d >= 1; d--) {
	const weekend = new Date(NOW - d * DAY).getUTCDay() % 6 === 0;
	const spent = int(900, 1800) + (weekend ? 700 : 0) + (30 - d) * 25;
	daily_summary_report_rows.push({ id: uuid("drow"), report_id: daily.id, day: iso(NOW - d * DAY).slice(0, 10), games_played: int(26, 30), active_players: int(40, 70) + (weekend ? 25 : 0) + (30 - d), points_spent: spent, points_awarded: Math.round(spent * (0.55 + rand() * 0.35)) });
}
const gstats = mkReport("game_stats", 30);
const game_stats_report_rows = game_types.map((gt) => {
	const sold = gt.is_active ? int(800, 5200) : int(40, 200);
	return { id: uuid("grow"), report_id: gstats.id, game_type_id: gt.id, games_played: gt.number_pool_size === 20 ? 720 : gt.is_active ? int(30, 60) : 4, coupons_sold: sold, points_spent: sold * gt.ticket_price, points_awarded: Math.round(sold * gt.ticket_price * (0.5 + rand() * 0.3)) };
});
const uact = mkReport("user_activity", 30);
const user_activity_report_rows = users
	.filter((u) => u.role === "player")
	.map((u) => {
		const mine = u.id === me.id;
		const bought = mine ? coupons.length : int(3, 140);
		return { id: uuid("urow"), report_id: uact.id, user_id: u.id, coupons_bought: bought, points_spent: mine ? coupons.reduce((a, c) => a + c.price, 0) : bought * int(1, 3), points_won: mine ? myTotalWon : int(0, 900), last_seen_at: u.last_seen_at };
	});
const admin_actions = [
	{ id: uuid("aa"), admin_id: admin.id, action: "game_type_disabled", target_type: "game_type", target_id: game_types[3].id, description: "Super 7 wstrzymana na czas zmiany zasad", created_at: iso(NOW - 9 * DAY) },
	{ id: uuid("aa"), admin_id: admin.id, action: "points_adjusted", target_type: "wallet", target_id: me.id, description: "+250 pkt: bonus za zgłoszenie błędu", created_at: iso(NOW - 40 * DAY) },
	{ id: uuid("aa"), admin_id: admin.id, action: "game_created", target_type: "game", target_id: games.at(-1).id, description: "Zaplanowano Sylwestrowe Losowanie", created_at: iso(NOW - 2 * DAY) },
];

// ---------- notifications ----------
const lastWin = coupons.filter((c) => c.status === "won").at(-1);
const notifications = [
	{ id: uuid("n"), user_id: me.id, type: "upcoming_game", title: "Losowanie wkrótce", body: "Szybka Trójka losuje za 23 minuty.", read_at: null, created_at: iso(NOW - 10 * MIN) },
	...(lastWin ? [{ id: uuid("n"), user_id: me.id, type: "prize", title: "Wygrana!", body: `Twój kupon wygrał ${lastWin.points_won} pkt.`, read_at: null, created_at: lastWin.created_at }] : []),
	{ id: uuid("n"), user_id: me.id, type: "game_result", title: "Wyniki już są", body: "Opublikowano wyniki Klasyka 6/49.", read_at: iso(NOW - 20 * HOUR), created_at: iso(NOW - 22 * HOUR) },
];

const db = {
	meta: {
		description: "Mock snapshot of PolitechLotto backend data, shaped after ADR 007. Timestamps are shifted at load time so that generated_at maps to the current time.",
		generated_at: iso(NOW),
		current_user_ids: { player: me.id, admin: admin.id },
	},
	auth: { users },
	lotto: { game_types, prize_tiers, game_schedules, games },
	betting: { coupons },
	wallet: { wallets, transactions },
	admin: { admin_actions, reports, daily_summary_report_rows, game_stats_report_rows, user_activity_report_rows },
	notifications: { notification_settings: [{ user_id: me.id, email: me.email, email_enabled: true }], notifications },
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(db, null, "\t")}\n`);
console.log(`users=${users.length} game_types=${game_types.length} games=${games.length} coupons=${coupons.length} tx=${transactions.length} balance=${balance} won=${myTotalWon}`);
