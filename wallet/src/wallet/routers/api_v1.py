import uuid
from http import HTTPStatus
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import AwareDatetime, BaseModel, Field, field_validator

from wallet.connectors import get_broker, get_database
from wallet.connectors.broker import MessageBroker
from wallet.connectors.db import Database
from wallet.connectors.models import LeaderboardSort, TransactionType
from wallet.exceptions import (
    InsufficientBalance,
    InvalidDateRange,
    TooManyUserIds,
    WalletNotFound,
)
from wallet.handlers.handlers_v1 import (
    MAX_USER_IDS,
    BalanceChangeResponse,
    LeaderboardResponse,
    MyWalletResponse,
    TransactionsPageResponse,
    WalletResponse,
    adjust_wallet_handler,
    get_leaderboard_handler,
    get_my_wallet_handler,
    get_wallet_handler,
    get_wallets_handler,
    list_transactions_handler,
)
from wallet.routers.identity import AdminId, OptionalUserId, UserId

router = APIRouter(prefix="/v1")

type Responses = dict[int | str, dict[str, Any]]

WALLET_NOT_FOUND: Responses = {
    HTTPStatus.NOT_FOUND: {"description": "Wallet not found."}
}
UNAUTHORIZED: Responses = {
    HTTPStatus.UNAUTHORIZED: {"description": "No valid identity headers."}
}
FORBIDDEN: Responses = {
    HTTPStatus.FORBIDDEN: {"description": "The caller is not an admin."}
}


def _wallet_not_found(error: WalletNotFound) -> HTTPException:
    return HTTPException(HTTPStatus.NOT_FOUND, detail="Wallet not found.")


# `/wallets/me` routes are declared before `/wallets/{user_id}`, so `me` is not read as
# a user ID.
@router.get(
    "/wallets/me",
    description="Returns the caller's wallet.",
    responses={**UNAUTHORIZED, **WALLET_NOT_FOUND},
)
async def get_my_wallet(
    database: Annotated[Database, Depends(get_database)], user_id: UserId
) -> MyWalletResponse:
    try:
        return await get_my_wallet_handler(database, user_id)
    except WalletNotFound as error:
        raise _wallet_not_found(error) from error


@router.get(
    "/wallets/me/transactions",
    description="Lists the caller's wallet transactions, newest first.",
    responses={
        **UNAUTHORIZED,
        HTTPStatus.UNPROCESSABLE_ENTITY: {"description": "`from` is after `to`."},
    },
)
async def list_my_transactions(
    database: Annotated[Database, Depends(get_database)],
    user_id: UserId,
    transaction_type: Annotated[TransactionType | None, Query(alias="type")] = None,
    created_from: Annotated[AwareDatetime | None, Query(alias="from")] = None,
    created_to: Annotated[AwareDatetime | None, Query(alias="to")] = None,
    limit: Annotated[int, Query(ge=1, le=1000)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> TransactionsPageResponse:
    try:
        return await list_transactions_handler(
            database,
            user_id=user_id,
            transaction_type=transaction_type,
            created_from=created_from,
            created_to=created_to,
            limit=limit,
            offset=offset,
        )
    except InvalidDateRange as error:
        raise HTTPException(
            HTTPStatus.UNPROCESSABLE_ENTITY, detail="`from` must not be after `to`."
        ) from error


@router.get(
    "/wallets",
    description=f"Returns the wallets of the given users (at most {MAX_USER_IDS}).",
    responses={
        **UNAUTHORIZED,
        **FORBIDDEN,
        HTTPStatus.UNPROCESSABLE_ENTITY: {
            "description": f"Invalid user ID, or more than {MAX_USER_IDS} IDs."
        },
    },
)
async def get_wallets(
    database: Annotated[Database, Depends(get_database)],
    _: AdminId,
    user_ids: Annotated[str, Query(description="Comma-separated user IDs.")],
) -> list[WalletResponse]:
    try:
        ids = [uuid.UUID(part.strip()) for part in user_ids.split(",") if part.strip()]
    except ValueError as error:
        raise HTTPException(
            HTTPStatus.UNPROCESSABLE_ENTITY,
            detail="`user_ids` must be comma-separated UUIDs.",
        ) from error
    try:
        return await get_wallets_handler(database, ids)
    except TooManyUserIds as error:
        raise HTTPException(
            HTTPStatus.UNPROCESSABLE_ENTITY,
            detail=f"At most {MAX_USER_IDS} user IDs are allowed.",
        ) from error


@router.get(
    "/wallets/{user_id}",
    description="Returns one user's balance.",
    responses=WALLET_NOT_FOUND,
)
async def get_wallet(
    database: Annotated[Database, Depends(get_database)], user_id: uuid.UUID
) -> WalletResponse:
    try:
        return await get_wallet_handler(database, user_id)
    except WalletNotFound as error:
        raise _wallet_not_found(error) from error


class AdjustWalletRequest(BaseModel):
    amount: int = Field(description="Points to add (positive) or remove (negative).")
    description: str = Field(min_length=1, max_length=500)

    @field_validator("amount")
    @classmethod
    def amount_not_zero(cls, amount: int) -> int:
        if amount == 0:
            raise ValueError("`amount` must not be 0.")
        return amount


@router.post(
    "/wallets/{user_id}:adjust",
    description="Adds or removes points for a player.",
    responses={
        **UNAUTHORIZED,
        **FORBIDDEN,
        **WALLET_NOT_FOUND,
        HTTPStatus.UNPROCESSABLE_ENTITY: {
            "description": "`amount` is 0, or the balance would go below 0."
        },
    },
)
async def adjust_wallet(
    database: Annotated[Database, Depends(get_database)],
    broker: Annotated[MessageBroker, Depends(get_broker)],
    admin_id: AdminId,
    user_id: uuid.UUID,
    body: AdjustWalletRequest,
) -> BalanceChangeResponse:
    try:
        return await adjust_wallet_handler(
            database,
            broker,
            admin_id=admin_id,
            user_id=user_id,
            amount=body.amount,
            description=body.description,
        )
    except WalletNotFound as error:
        raise _wallet_not_found(error) from error
    except InsufficientBalance as error:
        raise HTTPException(
            HTTPStatus.UNPROCESSABLE_ENTITY, detail="The balance would go below 0."
        ) from error


@router.get(
    "/leaderboard",
    description=(
        "Returns the players ranking. For a logged-in caller, `my_rank` is their rank."
    ),
)
async def get_leaderboard(
    database: Annotated[Database, Depends(get_database)],
    caller_id: OptionalUserId,
    sort: LeaderboardSort = LeaderboardSort.TOTAL_WON,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> LeaderboardResponse:
    return await get_leaderboard_handler(
        database, caller_id=caller_id, sort=sort, limit=limit, offset=offset
    )
