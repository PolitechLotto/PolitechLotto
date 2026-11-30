"""The caller's identity, read from the headers set by the gateway after it verifies the
access token (ADR 004). The gateway strips these headers from incoming requests."""

import uuid
from http import HTTPStatus
from typing import Annotated

from fastapi import Depends, Header, HTTPException

ADMIN_ROLE = "admin"


def optional_user(
    x_user_id: Annotated[str | None, Header()] = None,
) -> uuid.UUID | None:
    """The caller's ID, or None for a guest."""
    try:
        return uuid.UUID(x_user_id or "")
    except ValueError:
        return None


def require_user(
    user_id: Annotated[uuid.UUID | None, Depends(optional_user)],
) -> uuid.UUID:
    """401 when the request carries no valid identity."""
    if user_id is None:
        raise HTTPException(HTTPStatus.UNAUTHORIZED, detail="Not authenticated.")
    return user_id


def require_admin(
    user_id: Annotated[uuid.UUID, Depends(require_user)],
    x_user_role: Annotated[str | None, Header()] = None,
    x_user_roles: Annotated[str | None, Header()] = None,
) -> uuid.UUID:
    """401 when the request carries no valid identity, 403 when the caller is not an
    admin. Accepts both `X-User-Role` and `X-User-Roles` (comma-separated)."""
    roles = {
        role.strip()
        for header in (x_user_role, x_user_roles)
        for role in (header or "").split(",")
    }
    if ADMIN_ROLE not in roles:
        raise HTTPException(HTTPStatus.FORBIDDEN, detail="Admin role required.")
    return user_id


OptionalUserId = Annotated[uuid.UUID | None, Depends(optional_user)]
UserId = Annotated[uuid.UUID, Depends(require_user)]
AdminId = Annotated[uuid.UUID, Depends(require_admin)]
