// lotto service. Each function mocks one endpoint from POL-48; request and response
// shapes follow the implemented routers (lotto/src/lotto/handlers/models.py) or, for
// endpoints not built yet, the ticket.

import type { Game as DbGame } from "./types";

/** A game as the API returns it (no `game_schedule_id`). */
export type Game = Omit<DbGame, "game_schedule_id">;

export interface GameTypeSummary {
	id: string;
	name: string;
	number_pool_size: number;
	number_pick_count: number;
}
