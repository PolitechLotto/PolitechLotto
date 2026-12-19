"""Create game types, prize tiers, game schedules and games (ADR 007).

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

game_status = sa.Enum("scheduled", "finished", "cancelled", name="game_status")


def upgrade() -> None:
    op.create_table(
        "game_types",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("description", sa.String(), nullable=False),
        sa.Column("number_pool_size", sa.Integer(), nullable=False),
        sa.Column("number_pick_count", sa.Integer(), nullable=False),
        sa.Column("ticket_price", sa.Integer(), nullable=False),
        sa.Column("default_jackpot", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
    )
    op.create_table(
        "prize_tiers",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "game_type_id", sa.Uuid(), sa.ForeignKey("game_types.id"), nullable=False
        ),
        sa.Column("hits", sa.Integer(), nullable=False),
        sa.Column("fixed_prize", sa.Integer(), nullable=False),
    )
    op.create_table(
        "game_schedules",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "game_type_id", sa.Uuid(), sa.ForeignKey("game_types.id"), nullable=False
        ),
        sa.Column("interval_minutes", sa.Integer(), nullable=False),
        sa.Column("next_game_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
    )
    op.create_table(
        "games",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "game_type_id", sa.Uuid(), sa.ForeignKey("game_types.id"), nullable=False
        ),
        sa.Column(
            "game_schedule_id",
            sa.Uuid(),
            sa.ForeignKey("game_schedules.id"),
            nullable=True,
        ),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("ticket_price", sa.Integer(), nullable=False),
        sa.Column("jackpot", sa.Integer(), nullable=False),
        sa.Column("status", game_status, nullable=False),
        sa.Column("scheduled_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("seed_hash", sa.String(), nullable=False),
        sa.Column("seed", sa.String(), nullable=False),
        sa.Column("winning_numbers", sa.ARRAY(sa.Integer()), nullable=True),
    )
    op.create_index("ix_games_game_type_id", "games", ["game_type_id"])
    op.create_index("ix_games_status", "games", ["status"])
    op.create_index("ix_games_scheduled_at", "games", ["scheduled_at"])


def downgrade() -> None:
    op.drop_table("games")
    op.drop_table("game_schedules")
    op.drop_table("prize_tiers")
    op.drop_table("game_types")
    game_status.drop(op.get_bind())
