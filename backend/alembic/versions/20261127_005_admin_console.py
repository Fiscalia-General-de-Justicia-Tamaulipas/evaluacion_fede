"""Add administrator roles, attempt invalidation, and audit history.

Revision ID: 20261127_005
Revises: 20261119_004
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261127_005"
down_revision: Union[str, Sequence[str], None] = "20261119_004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _column_names(table_name: str) -> set[str]:
    return {column["name"] for column in sa.inspect(op.get_bind()).get_columns(table_name)}


def upgrade() -> None:
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())

    if "users" in tables:
        columns = _column_names("users")
        if "role" not in columns:
            op.add_column(
                "users",
                sa.Column("role", sa.String(length=20), nullable=False, server_default="user"),
            )
        if "is_active" not in columns:
            op.add_column(
                "users",
                sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            )

    if "evaluations" in tables:
        columns = _column_names("evaluations")
        if "voided_at" not in columns:
            op.add_column(
                "evaluations",
                sa.Column("voided_at", sa.DateTime(timezone=True), nullable=True),
            )
        has_voided_by_foreign_key = any(
            foreign_key.get("constrained_columns") == ["voided_by"]
            and foreign_key.get("referred_table") == "users"
            for foreign_key in sa.inspect(bind).get_foreign_keys("evaluations")
        )
        if "voided_by" not in columns:
            with op.batch_alter_table("evaluations") as batch_op:
                batch_op.add_column(sa.Column("voided_by", sa.Integer(), nullable=True))
                batch_op.create_foreign_key(
                    "fk_evaluations_voided_by_users",
                    "users",
                    ["voided_by"],
                    ["id"],
                    ondelete="SET NULL",
                )
        elif not has_voided_by_foreign_key:
            with op.batch_alter_table("evaluations") as batch_op:
                batch_op.create_foreign_key(
                    "fk_evaluations_voided_by_users",
                    "users",
                    ["voided_by"],
                    ["id"],
                    ondelete="SET NULL",
                )

    if "certificates" in tables:
        columns = _column_names("certificates")
        if "revoked_at" not in columns:
            op.add_column(
                "certificates",
                sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
            )

    tables = set(sa.inspect(bind).get_table_names())
    if "admin_action_logs" not in tables:
        op.create_table(
            "admin_action_logs",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column(
                "actor_user_id",
                sa.Integer(),
                sa.ForeignKey("users.id", ondelete="RESTRICT"),
                nullable=False,
            ),
            sa.Column(
                "target_user_id",
                sa.Integer(),
                sa.ForeignKey("users.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column(
                "evaluation_id",
                sa.Integer(),
                sa.ForeignKey("evaluations.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("action", sa.String(length=64), nullable=False),
            sa.Column("module_id", sa.Integer(), nullable=True),
            sa.Column("details", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )

    indexes = {
        index["name"] for index in sa.inspect(bind).get_indexes("admin_action_logs")
    }
    for name, columns in (
        ("ix_admin_action_logs_actor_user_id", ["actor_user_id"]),
        ("ix_admin_action_logs_target_user_id", ["target_user_id"]),
        ("ix_admin_action_logs_created_at", ["created_at"]),
    ):
        if name not in indexes:
            op.create_index(name, "admin_action_logs", columns)


def downgrade() -> None:
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())
    if "admin_action_logs" in tables:
        op.drop_table("admin_action_logs")

    if "certificates" in tables and "revoked_at" in _column_names("certificates"):
        op.drop_column("certificates", "revoked_at")

    if "evaluations" in tables:
        columns = _column_names("evaluations")
        if "voided_by" in columns:
            with op.batch_alter_table("evaluations") as batch_op:
                foreign_keys = sa.inspect(bind).get_foreign_keys("evaluations")
                if any(
                    foreign_key.get("name") == "fk_evaluations_voided_by_users"
                    for foreign_key in foreign_keys
                ):
                    batch_op.drop_constraint(
                        "fk_evaluations_voided_by_users",
                        type_="foreignkey",
                    )
                batch_op.drop_column("voided_by")
        if "voided_at" in columns:
            op.drop_column("evaluations", "voided_at")

    if "users" in tables:
        columns = _column_names("users")
        if "is_active" in columns:
            op.drop_column("users", "is_active")
        if "role" in columns:
            op.drop_column("users", "role")