from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status

from lotto.connectors import get_broker, get_database
from lotto.connectors.broker import MessageBroker
from lotto.connectors.db import Database
from lotto.connectors.models import GameStatus
from lotto.handlers.handlers_v1 import (
    ForbiddenError,
    GameTypeNotFoundError,
    InvalidGameError,
    InvalidGameTypeError,
    create_game_handler,
    create_game_type_handler,
    get_game_handler,
    get_game_type_handler,
    list_game_types_handler,
    list_games_handler,
)
from lotto.handlers.models import (
    Game,
    GameCreate,
    GameDetails,
    GamesPage,
    GameType,
    GameTypeCreate,
)

router = APIRouter(prefix="/v1")

ADMIN_ROLE = "admin"


def require_admin(
    x_user_role: Annotated[str | None, Header()] = None,
    x_user_id: Annotated[UUID | None, Header()] = None,
) -> UUID | None:
    if x_user_role != ADMIN_ROLE:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
    return x_user_id


@router.get("/games", description="Lists games (draws) for the dashboard.")
async def list_games(
    database: Annotated[Database, Depends(get_database)],
    status: GameStatus | None = None,
    game_type_id: UUID | None = None,
    date_from: Annotated[datetime | None, Query(alias="from")] = None,
    date_to: Annotated[datetime | None, Query(alias="to")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> GamesPage:
    return await list_games_handler(
        database, status, game_type_id, date_from, date_to, limit, offset
    )


@router.get(
    "/games/{game_id}",
    description="Returns one game for the game details page.",
    responses={404: {"description": "Game not found"}},
)
async def get_game(
    database: Annotated[Database, Depends(get_database)],
    game_id: UUID,
) -> GameDetails:
    game = await get_game_handler(database, game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Game not found")
    return game


@router.post(
    "/games",
    status_code=status.HTTP_201_CREATED,
    description="Creates a one-time game.",
    responses={
        403: {"description": "The caller is not an admin"},
        404: {"description": "Game type not found"},
    },
)
async def create_game(
    data: GameCreate,
    admin_id: Annotated[UUID | None, Depends(require_admin)],
    database: Annotated[Database, Depends(get_database)],
    broker: Annotated[MessageBroker, Depends(get_broker)],
) -> Game:
    try:
        return await create_game_handler(database, broker, data, admin_id)
    except GameTypeNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e)) from e
    except InvalidGameError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(e)
        ) from e


@router.get(
    "/game-types",
    description="Lists game types (e.g. 6 z 49, 5 z 42).",
    responses={
        403: {"description": "include_inactive=true and the caller is not an admin."},
    },
)
async def list_game_types(
    database: Annotated[Database, Depends(get_database)],
    include_inactive: bool = False,
    x_user_role: Annotated[str | None, Header()] = None,
) -> list[GameType]:
    try:
        return await list_game_types_handler(database, include_inactive, x_user_role)
    except ForbiddenError as e:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden"
        ) from e


@router.get(
    "/game-types/{game_type_id}",
    description="Returns one game type with its prize tiers.",
    responses={404: {"description": "Game type not found"}},
)
async def get_game_type(
    database: Annotated[Database, Depends(get_database)],
    game_type_id: UUID,
) -> GameType:
    game_type = await get_game_type_handler(database, game_type_id)
    if game_type is None:
        raise HTTPException(status_code=404, detail="Game type not found")
    return game_type


@router.post(
    "/game-types",
    status_code=status.HTTP_201_CREATED,
    description='Creates a new game type and its prize tiers (admin "Nowy tryb gry").',
    responses={
        403: {"description": "The caller is not an admin"},
        422: {"description": "A game type rule is broken"},
    },
)
async def create_game_type(
    data: GameTypeCreate,
    admin_id: Annotated[UUID | None, Depends(require_admin)],
    database: Annotated[Database, Depends(get_database)],
    broker: Annotated[MessageBroker, Depends(get_broker)],
) -> GameType:
    try:
        return await create_game_type_handler(database, broker, data, admin_id)
    except InvalidGameTypeError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(e)
        ) from e
