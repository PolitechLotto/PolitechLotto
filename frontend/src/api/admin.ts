// admin service. Each function mocks one endpoint from POL-50; shapes follow
// admin/src/admin/routers/api_v1.py.

import { query } from "./mockDb";
import { requireAdmin } from "./session";
import {
	ApiError,
	type DailySummaryRow as DbDailySummaryRow,
	type GameStatsRow as DbGameStatsRow,
	type UserActivityRow as DbUserActivityRow,
	isOnline,
	type Page,
	type Report,
} from "./types";

export type OnlineStatus = "all" | "online" | "offline";

/** `PlayerResponse`. */
export interface Player {
	user_id: string;
	username: string;
	balance: number;
	coupons_count: number;
	is_online: boolean;
	last_login_at: string | null;
}

export type ReportType = Report["type"];
export type DailySummaryRow = Omit<DbDailySummaryRow, "id" | "report_id">;
export type GameStatsRow = Omit<DbGameStatsRow, "id" | "report_id">;
export type UserActivityRow = Omit<DbUserActivityRow, "id" | "report_id">;

/** `ReportDetailsResponse`. The row type depends on the report type. */
export interface ReportDetails<Row> extends Report {
	rows: Row[];
}

/**
 * GET /api/admin/v1/players (POL-98). Admin only. Combines auth users, wallet
 * balances and betting coupon counts; the mock reads them directly.
 */
export function listPlayers(
	params: { status?: OnlineStatus; limit?: number; offset?: number } = {},
): Promise<Page<Player>> {
	return query((db) => {
		requireAdmin();
		const players = db.auth.users
			.filter((u) => u.role === "player" && u.deleted_at === null)
			.sort((a, b) => b.created_at.localeCompare(a.created_at))
			.map(
				(u): Player => ({
					user_id: u.id,
					username: u.username,
					balance:
						db.wallet.wallets.find((w) => w.user_id === u.id)?.balance ?? 0,
					coupons_count: db.betting.coupons.filter(
						(c) => c.user_id === u.id && c.status !== "refunded",
					).length,
					is_online: isOnline(u.last_seen_at),
					last_login_at: u.last_login_at,
				}),
			)
			.filter(
				(p) =>
					!params.status ||
					params.status === "all" ||
					p.is_online === (params.status === "online"),
			);
		const offset = params.offset ?? 0;
		return {
			items: players.slice(offset, offset + (params.limit ?? 50)),
			total: players.length,
		};
	});
}

/** GET /api/admin/v1/reports (POL-101). Admin only. Newest first, without rows. */
export function listReports(
	params: { type?: ReportType; limit?: number; offset?: number } = {},
): Promise<Page<Report>> {
	return query((db) => {
		requireAdmin();
		const reports = db.admin.reports
			.filter((r) => !params.type || r.type === params.type)
			.sort((a, b) => b.created_at.localeCompare(a.created_at));
		const offset = params.offset ?? 0;
		return {
			items: reports.slice(offset, offset + (params.limit ?? 50)),
			total: reports.length,
		};
	});
}

/** GET /api/admin/v1/reports/{report_id} (POL-102). Admin only. */
export function getReport(
	id: string,
): Promise<ReportDetails<DailySummaryRow | GameStatsRow | UserActivityRow>> {
	return query((db) => {
		requireAdmin();
		const report = db.admin.reports.find((r) => r.id === id);
		if (!report) throw new ApiError(404, "Nie znaleziono raportu.");
		const table = {
			daily_summary: db.admin.daily_summary_report_rows,
			game_stats: db.admin.game_stats_report_rows,
			user_activity: db.admin.user_activity_report_rows,
		}[report.type];
		const rows = table
			.filter((r) => r.report_id === id)
			.map(({ id: _, report_id: __, ...row }) => row);
		return { ...report, rows };
	});
}
