from http import HTTPStatus
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.security import OAuth2PasswordRequestForm

from auth.connectors import get_broker, get_database
from auth.connectors.broker import MessageBroker
from auth.connectors.db import Database
from auth.connectors.models import UserStatus
from auth.handlers.handlers_v1 import (
    CannotDeleteSelfError,
    CurrentUserOut,
    InvalidCredentialsError,
    InvalidRefreshTokenError,
    PublicUserOut,
    RefreshTokenIn,
    RefreshTokenNotFoundError,
    TokenOut,
    UserCreate,
    UserNameOut,
    UserNotFoundError,
    UserOut,
    UsersPage,
    UserTakenError,
    batch_get_users_handler,
    delete_user_handler,
    get_current_user_handler,
    get_user_handler,
    list_users_handler,
    login_handler,
    refresh_token_handler,
    register_user_handler,
    revoke_token_handler,
)
from auth.routers.identity import AdminId, UserId
from auth.settings import Settings, get_settings

router = APIRouter(prefix="/v1")

DatabaseDep = Annotated[Database, Depends(get_database)]
BrokerDep = Annotated[MessageBroker, Depends(get_broker)]
SettingsDep = Annotated[Settings, Depends(get_settings)]
PasswordFormDep = Annotated[OAuth2PasswordRequestForm, Depends()]

MAX_BATCH_SIZE = 200

Responses = dict[int | str, dict[str, Any]]

UNAUTHORIZED: Responses = {
    HTTPStatus.UNAUTHORIZED: {"description": "Not authenticated"}
}
ADMIN_ONLY: Responses = {
    **UNAUTHORIZED,
    HTTPStatus.FORBIDDEN: {"description": "The caller is not an admin"},
}
NOT_FOUND: Responses = {HTTPStatus.NOT_FOUND: {"description": "User not found"}}


def _not_found(e: Exception) -> HTTPException:
    return HTTPException(HTTPStatus.NOT_FOUND, detail=str(e))


def parse_user_ids(
    ids: Annotated[
        str,
        Query(description=f"Comma-separated user IDs, at most {MAX_BATCH_SIZE}."),
    ],
) -> list[UUID]:
    """422 when there are more than `MAX_BATCH_SIZE` IDs or an ID is not a UUID."""
    parts = [part.strip() for part in ids.split(",") if part.strip()]
    if len(parts) > MAX_BATCH_SIZE:
        raise HTTPException(
            HTTPStatus.UNPROCESSABLE_ENTITY,
            detail=f"At most {MAX_BATCH_SIZE} IDs are allowed.",
        )
    try:
        return [UUID(part) for part in parts]
    except ValueError:
        raise HTTPException(
            HTTPStatus.UNPROCESSABLE_ENTITY, detail="Every ID must be a valid UUID."
        ) from None


@router.post(
    "/users",
    status_code=HTTPStatus.CREATED,
    description="Registers a new player account.",
    responses={HTTPStatus.CONFLICT: {"description": "Email or username taken"}},
)
async def register_user(
    data: UserCreate, database: DatabaseDep, broker: BrokerDep
) -> UserOut:
    try:
        return await register_user_handler(database, broker, data)
    except UserTakenError as e:
        raise HTTPException(HTTPStatus.CONFLICT, detail=str(e)) from e


@router.post(
    "/token",
    description="Logs in (OAuth2 password flow). `username` is a username or an email.",
    responses={HTTPStatus.UNAUTHORIZED: {"description": "Invalid credentials"}},
)
async def create_token(
    form: PasswordFormDep, database: DatabaseDep, settings: SettingsDep
) -> TokenOut:
    try:
        return await login_handler(database, settings, form.username, form.password)
    except InvalidCredentialsError as e:
        raise HTTPException(
            HTTPStatus.UNAUTHORIZED,
            detail=str(e),
            headers={"WWW-Authenticate": "Bearer"},
        ) from e


@router.post(
    "/token:refresh",
    description="Exchanges a refresh token for a new token pair. The old refresh token "
    "stops working.",
    responses={HTTPStatus.UNAUTHORIZED: {"description": "Invalid refresh token"}},
)
async def refresh_token(
    data: RefreshTokenIn, database: DatabaseDep, settings: SettingsDep
) -> TokenOut:
    try:
        return await refresh_token_handler(database, settings, data)
    except InvalidRefreshTokenError as e:
        raise HTTPException(HTTPStatus.UNAUTHORIZED, detail=str(e)) from e


@router.post(
    "/token:revoke",
    status_code=HTTPStatus.NO_CONTENT,
    description="Revokes one of the caller's refresh tokens (logout).",
    responses={
        **UNAUTHORIZED,
        HTTPStatus.NOT_FOUND: {
            "description": "The token is unknown or belongs to another user"
        },
    },
)
async def revoke_token(
    data: RefreshTokenIn, user_id: UserId, database: DatabaseDep
) -> Response:
    try:
        await revoke_token_handler(database, user_id, data)
    except RefreshTokenNotFoundError as e:
        raise HTTPException(HTTPStatus.NOT_FOUND, detail=str(e)) from e
    return Response(status_code=HTTPStatus.NO_CONTENT)


@router.get(
    "/users/me",
    description="Returns the logged in user's own account.",
    responses={**UNAUTHORIZED, **NOT_FOUND},
)
async def get_current_user(user_id: UserId, database: DatabaseDep) -> CurrentUserOut:
    try:
        return await get_current_user_handler(database, user_id)
    except UserNotFoundError as e:
        raise _not_found(e) from e


@router.get(
    "/users",
    description="Lists users that are not deleted, newest first. Admin only.",
    responses=ADMIN_ONLY,
)
async def list_users(
    _: AdminId,
    database: DatabaseDep,
    settings: SettingsDep,
    status: UserStatus = UserStatus.ALL,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> UsersPage:
    return await list_users_handler(database, settings, status, limit, offset)


@router.get(
    "/users:batchGet",
    description="Returns the usernames of the users with the given IDs. Unknown and "
    "deleted IDs are skipped.",
)
async def batch_get_users(
    ids: Annotated[list[UUID], Depends(parse_user_ids)], database: DatabaseDep
) -> list[UserNameOut]:
    return await batch_get_users_handler(database, ids)


@router.get(
    "/users/{user_id}",
    description="Returns a user's public profile.",
    responses=NOT_FOUND,
)
async def get_user(
    user_id: UUID, database: DatabaseDep, settings: SettingsDep
) -> PublicUserOut:
    try:
        return await get_user_handler(database, settings, user_id)
    except UserNotFoundError as e:
        raise _not_found(e) from e


@router.delete(
    "/users/{user_id}",
    status_code=HTTPStatus.NO_CONTENT,
    description="Soft-deletes a user and logs them out. Admin only.",
    responses={
        **ADMIN_ONLY,
        **NOT_FOUND,
        HTTPStatus.CONFLICT: {"description": "An admin tried to delete themselves"},
    },
)
async def delete_user(
    user_id: UUID, admin_id: AdminId, database: DatabaseDep, broker: BrokerDep
) -> Response:
    try:
        await delete_user_handler(database, broker, user_id, admin_id)
    except UserNotFoundError as e:
        raise _not_found(e) from e
    except CannotDeleteSelfError as e:
        raise HTTPException(HTTPStatus.CONFLICT, detail=str(e)) from e
    return Response(status_code=HTTPStatus.NO_CONTENT)
