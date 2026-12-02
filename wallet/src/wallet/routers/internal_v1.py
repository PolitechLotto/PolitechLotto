"""Endpoints for other services only. Mounted under /internal, which the gateway does
not route."""

import uuid
from http import HTTPStatus
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from wallet.connectors import get_database
from wallet.connectors.db import Database
from wallet.exceptions import InsufficientBalance, WalletNotFound
from wallet.handlers.handlers_v1 import BalanceChangeResponse, charge_wallet_handler

router = APIRouter(prefix="/v1")


class ChargeWalletRequest(BaseModel):
    amount: int = Field(gt=0, description="Points to take from the wallet.")
    reference_id: uuid.UUID = Field(description="The coupon ID.")


@router.post(
    "/wallets/{user_id}:charge",
    description=(
        "Takes points from a wallet to pay for a coupon. Safe to call twice with the"
        " same `reference_id`: the coupon is charged once."
    ),
    responses={
        HTTPStatus.NOT_FOUND: {"description": "Wallet not found."},
        HTTPStatus.CONFLICT: {"description": "The balance is too low."},
    },
)
async def charge_wallet(
    database: Annotated[Database, Depends(get_database)],
    user_id: uuid.UUID,
    body: ChargeWalletRequest,
) -> BalanceChangeResponse:
    try:
        return await charge_wallet_handler(
            database,
            user_id=user_id,
            amount=body.amount,
            reference_id=body.reference_id,
        )
    except WalletNotFound as error:
        raise HTTPException(HTTPStatus.NOT_FOUND, detail="Wallet not found.") from error
    except InsufficientBalance as error:
        raise HTTPException(
            HTTPStatus.CONFLICT, detail="The balance is too low."
        ) from error
