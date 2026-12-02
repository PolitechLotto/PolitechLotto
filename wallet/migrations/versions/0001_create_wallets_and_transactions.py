"""Create wallets and transactions (ADR 007).

Revision ID: 0001
Revises:
Create Date: 2026-11-28
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

transaction_type = sa.Enum(
    "signup_bonus",
    "purchase",
    "prize",
    "refund",
    "admin_adjustment",
    name="transaction_type",
)


def upgrade() -> None:
    op.create_table(
        "wallets",
        sa.Column("user_id", sa.Uuid(), primary_key=True),
        sa.Column("balance", sa.Integer(), nullable=False),
        sa.Column("total_won", sa.Integer(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("balance >= 0", name="ck_wallets_balance_not_negative"),
    )
    op.create_table(
        "transactions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "user_id", sa.Uuid(), sa.ForeignKey("wallets.user_id"), nullable=False
        ),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("balance_after", sa.Integer(), nullable=False),
        sa.Column("type", transaction_type, nullable=False),
        sa.Column("reference_id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_transactions_type_reference_id",
        "transactions",
        ["type", "reference_id"],
        unique=True,
    )
    op.create_index(
        "ix_transactions_user_id_created_at", "transactions", ["user_id", "created_at"]
    )


def downgrade() -> None:
    op.drop_table("transactions")
    op.drop_table("wallets")
    transaction_type.drop(op.get_bind())
