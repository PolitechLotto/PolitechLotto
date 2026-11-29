import uuid
from datetime import UTC, datetime
from typing import Any

import pytest
from sqlalchemy import Select
from sqlalchemy.dialects import postgresql

from lotto.connectors.db import (
    build_get_game_query,
    build_get_game_type_query,
    build_list_game_types_query,
    build_list_games_query,
)
from lotto.connectors.models import GameStatus

from .conftest import GAME_TYPE_ID

DATE_FROM = datetime(2026, 11, 1, tzinfo=UTC)
DATE_TO = datetime(2026, 11, 30, tzinfo=UTC)
LIMIT = 15
OFFSET = 30


def compile_query(query: Select[Any]) -> tuple[str, dict[str, Any]]:
    compiled = query.compile(dialect=postgresql.dialect())
    return " ".join(str(compiled).split()), compiled.params


def test_list_query_for_scheduled_sorts_ascending() -> None:
    sql, _ = compile_query(
        build_list_games_query(GameStatus.SCHEDULED, None, None, None, LIMIT, OFFSET)
    )

    assert "ORDER BY games.scheduled_at ASC, games.id ASC" in sql


@pytest.mark.parametrize("status", [GameStatus.FINISHED, GameStatus.CANCELLED])
def test_list_query_for_other_statuses_sorts_descending(status: GameStatus) -> None:
    sql, _ = compile_query(
        build_list_games_query(status, None, None, None, LIMIT, OFFSET)
    )

    assert "ORDER BY games.scheduled_at DESC, games.id DESC" in sql


def test_list_query_applies_all_filters_and_pagination() -> None:
    sql, params = compile_query(
        build_list_games_query(
            GameStatus.FINISHED, GAME_TYPE_ID, DATE_FROM, DATE_TO, LIMIT, OFFSET
        )
    )

    assert "games.status = %(status_1)s" in sql
    assert "games.game_type_id = %(game_type_id_1)s::UUID" in sql
    assert "games.scheduled_at >= %(scheduled_at_1)s" in sql
    assert "games.scheduled_at <= %(scheduled_at_2)s" in sql
    assert "LIMIT %(param_1)s::INTEGER OFFSET %(param_2)s::INTEGER" in sql
    assert params["game_type_id_1"] == GAME_TYPE_ID
    assert params["scheduled_at_1"] == DATE_FROM
    assert params["scheduled_at_2"] == DATE_TO
    assert params["param_1"] == LIMIT
    assert params["param_2"] == OFFSET


def test_list_game_types_query_loads_prize_tiers_and_hides_inactive() -> None:
    sql, _ = compile_query(build_list_game_types_query(False))

    assert "LEFT OUTER JOIN prize_tiers" in sql
    assert "game_types.is_active IS true" in sql
    assert "ORDER BY game_types.name ASC, game_types.id ASC" in sql


def test_list_game_types_query_includes_inactive() -> None:
    sql, _ = compile_query(build_list_game_types_query(True))

    assert "WHERE" not in sql
    assert "LEFT OUTER JOIN prize_tiers" in sql


def test_get_game_type_query_loads_prize_tiers_without_filtering_inactive() -> None:
    sql, _ = compile_query(build_get_game_type_query(GAME_TYPE_ID))

    assert "LEFT OUTER JOIN prize_tiers" in sql
    assert "WHERE game_types.id" in sql
    assert "game_types.is_active IS true" not in sql


def test_get_game_query_inner_joins_game_type_and_filters_by_id() -> None:
    game_id = uuid.uuid4()

    sql, params = compile_query(build_get_game_query(game_id))

    assert (
        "FROM games JOIN game_types AS game_types_1 "
        "ON game_types_1.id = games.game_type_id" in sql
    )
    assert "WHERE games.id = %(id_2)s::UUID" in sql
    assert params["id_2"] == game_id
