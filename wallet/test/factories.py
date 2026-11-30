import uuid
from datetime import UTC, datetime
from typing import Any

from wallet.connectors.models import Transaction, TransactionType, Wallet

USER_ID = uuid.UUID(int=1)
NOW = datetime(2026, 11, 20, 18, 0, tzinfo=UTC)


def make_wallet(**overrides: Any) -> Wallet:
    fields: dict[str, Any] = {
        "user_id": USER_ID,
        "balance": 100,
        "total_won": 40,
        "updated_at": NOW,
    }
    fields.update(overrides)
    return Wallet(**fields)


def make_transaction(**overrides: Any) -> Transaction:
    fields: dict[str, Any] = {
        "id": uuid.uuid4(),
        "user_id": USER_ID,
        "amount": -10,
        "balance_after": 90,
        "type": TransactionType.PURCHASE,
        "reference_id": uuid.uuid4(),
        "created_at": NOW,
    }
    fields.update(overrides)
    return Transaction(**fields)
