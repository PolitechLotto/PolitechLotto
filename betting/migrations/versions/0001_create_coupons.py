"""Create coupons (ADR 007).

Revision ID: 0001
Revises:
Create Date: 2026-12-19
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

coupon_status = sa.Enum("active", "won", "lost", "refunded", name="coupon_status")


def upgrade() -> None:
    op.create_table(
        "coupons",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("game_id", sa.Uuid(), nullable=False),
        sa.Column("game_type_id", sa.Uuid(), nullable=False),
        sa.Column("numbers", sa.ARRAY(sa.Integer()), nullable=False),
        sa.Column("is_quick_pick", sa.Boolean(), nullable=False),
        sa.Column("price", sa.Integer(), nullable=False),
        sa.Column("status", coupon_status, nullable=False),
        sa.Column("hits", sa.Integer(), nullable=True),
        sa.Column("points_won", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_coupons_user_id_created_at", "coupons", ["user_id", "created_at"]
    )
    op.create_index("ix_coupons_game_id", "coupons", ["game_id"])


def downgrade() -> None:
    op.drop_table("coupons")
    coupon_status.drop(op.get_bind())
