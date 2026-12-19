"""Create admin actions and reports (ADR 007).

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

admin_action_type = sa.Enum(
    "user_deleted",
    "points_adjusted",
    "game_type_created",
    "game_type_updated",
    "game_type_disabled",
    "game_schedule_created",
    "game_schedule_updated",
    "game_schedule_disabled",
    "game_created",
    "game_cancelled",
    "report_generated",
    name="admin_action_type",
)
target_type = sa.Enum(
    "user",
    "wallet",
    "game_type",
    "game_schedule",
    "game",
    "report",
    name="target_type",
)
report_type = sa.Enum(
    "daily_summary", "game_stats", "user_activity", name="report_type"
)


def upgrade() -> None:
    op.create_table(
        "admin_actions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("admin_id", sa.Uuid(), nullable=False),
        sa.Column("action", admin_action_type, nullable=False),
        sa.Column("target_type", target_type, nullable=False),
        sa.Column("target_id", sa.Uuid(), nullable=False),
        sa.Column("description", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "reports",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_by", sa.Uuid(), nullable=False),
        sa.Column("type", report_type, nullable=False),
        sa.Column("period_from", sa.Date(), nullable=False),
        sa.Column("period_to", sa.Date(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "daily_summary_report_rows",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("report_id", sa.Uuid(), sa.ForeignKey("reports.id"), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("games_played", sa.Integer(), nullable=False),
        sa.Column("active_players", sa.Integer(), nullable=False),
        sa.Column("points_spent", sa.Integer(), nullable=False),
        sa.Column("points_awarded", sa.Integer(), nullable=False),
    )
    op.create_table(
        "game_stats_report_rows",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("report_id", sa.Uuid(), sa.ForeignKey("reports.id"), nullable=False),
        sa.Column("game_type_id", sa.Uuid(), nullable=False),
        sa.Column("games_played", sa.Integer(), nullable=False),
        sa.Column("coupons_sold", sa.Integer(), nullable=False),
        sa.Column("points_spent", sa.Integer(), nullable=False),
        sa.Column("points_awarded", sa.Integer(), nullable=False),
    )
    op.create_table(
        "user_activity_report_rows",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("report_id", sa.Uuid(), sa.ForeignKey("reports.id"), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("coupons_bought", sa.Integer(), nullable=False),
        sa.Column("points_spent", sa.Integer(), nullable=False),
        sa.Column("points_won", sa.Integer(), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("user_activity_report_rows")
    op.drop_table("game_stats_report_rows")
    op.drop_table("daily_summary_report_rows")
    op.drop_table("reports")
    op.drop_table("admin_actions")
    bind = op.get_bind()
    report_type.drop(bind)
    target_type.drop(bind)
    admin_action_type.drop(bind)
