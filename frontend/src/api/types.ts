// Types mirror the database schema in docs/ADR/007-Database-schema.md.
// Points are integers, IDs are UUID strings, timestamps are ISO 8601 (UTC).

export type Role = "player" | "admin";

export interface User {
	id: string;
	email: string;
	username: string;
	role: Role;
	created_at: string;
	last_login_at: string | null;
	last_seen_at: string | null;
	deleted_at: string | null;
}

export interface GameType {
	id: string;
	name: string;
	description: string;
	number_pool_size: number;
	number_pick_count: number;
	ticket_price: number;
	default_jackpot: number;
	is_active: boolean;
}

export interface PrizeTier {
	id: string;
	game_type_id: string;
	hits: number;
	fixed_prize: number;
}

export interface GameSchedule {
	id: string;
	game_type_id: string;
	interval_minutes: number;
	next_game_at: string;
	is_active: boolean;
}

export type GameStatus = "scheduled" | "finished" | "cancelled";

export interface Game {
	id: string;
	game_type_id: string;
	game_schedule_id: string | null;
	name: string;
	ticket_price: number;
	jackpot: number;
	status: GameStatus;
	scheduled_at: string;
	started_at: string | null;
	finished_at: string | null;
	seed_hash: string;
	seed: string | null;
	winning_numbers: number[] | null;
}

export type CouponStatus = "active" | "won" | "lost" | "refunded";

export interface Coupon {
	id: string;
	user_id: string;
	game_id: string;
	game_type_id: string;
	numbers: number[];
	is_quick_pick: boolean;
	price: number;
	status: CouponStatus;
	hits: number | null;
	points_won: number | null;
	created_at: string;
}

export interface Wallet {
	user_id: string;
	balance: number;
	total_won: number;
	updated_at: string;
}

export type TransactionType =
	| "signup_bonus"
	| "purchase"
	| "prize"
	| "refund"
	| "admin_adjustment";

export interface Transaction {
	id: string;
	user_id: string;
	amount: number;
	balance_after: number;
	type: TransactionType;
	reference_id: string | null;
	created_at: string;
}

export interface AdminAction {
	id: string;
	admin_id: string;
	action: string;
	target_type: string;
	target_id: string;
	description: string;
	created_at: string;
}

export interface Report {
	id: string;
	created_by: string;
	type: "daily_summary" | "game_stats" | "user_activity";
	period_from: string;
	period_to: string;
	created_at: string;
}

export interface DailySummaryRow {
	id: string;
	report_id: string;
	day: string;
	games_played: number;
	active_players: number;
	points_spent: number;
	points_awarded: number;
}

export interface GameStatsRow {
	id: string;
	report_id: string;
	game_type_id: string;
	games_played: number;
	coupons_sold: number;
	points_spent: number;
	points_awarded: number;
}

export interface UserActivityRow {
	id: string;
	report_id: string;
	user_id: string;
	coupons_bought: number;
	points_spent: number;
	points_won: number;
	last_seen_at: string | null;
}

export interface Notification {
	id: string;
	user_id: string;
	type: "game_result" | "prize" | "upcoming_game";
	title: string;
	body: string;
	read_at: string | null;
	created_at: string;
}

/** Shape of public/mock/db.json: one key per backend service. */
export interface MockDb {
	meta: {
		description: string;
		generated_at: string;
		current_user_ids: { player: string; admin: string };
	};
	auth: { users: User[] };
	lotto: {
		game_types: GameType[];
		prize_tiers: PrizeTier[];
		game_schedules: GameSchedule[];
		games: Game[];
	};
	betting: { coupons: Coupon[] };
	wallet: { wallets: Wallet[]; transactions: Transaction[] };
	admin: {
		admin_actions: AdminAction[];
		reports: Report[];
		daily_summary_report_rows: DailySummaryRow[];
		game_stats_report_rows: GameStatsRow[];
		user_activity_report_rows: UserActivityRow[];
	};
	notifications: {
		notification_settings: {
			user_id: string;
			email: string;
			email_enabled: boolean;
		}[];
		notifications: Notification[];
	};
}

/** List endpoints return this shape (see the pagination convention). */
export interface Page<T> {
	items: T[];
	total: number;
}

/** Error thrown by the API layer; `status` mirrors the HTTP code the backend would return. */
export class ApiError extends Error {
	constructor(
		public status: number,
		message: string,
	) {
		super(message);
		this.name = "ApiError";
	}
}

/** A user counts as online when they were seen in the last this many minutes. */
export const ONLINE_MINUTES = 15;

export const isOnline = (lastSeenAt: string | null): boolean =>
	lastSeenAt !== null &&
	Date.now() - Date.parse(lastSeenAt) < ONLINE_MINUTES * 60_000;
