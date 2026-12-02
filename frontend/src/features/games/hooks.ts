import type { Game, GameTypeSummary } from "#/api/lotto";

/** A game with its game type summary: what GET /games/{id} returns, and what lists are joined into. */
export type GameWithType = Game & { game_type: GameTypeSummary };
