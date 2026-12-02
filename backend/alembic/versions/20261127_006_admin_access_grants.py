"""Use explicit database grants for administrator access.

Revision ID: 20261127_006
Revises: 20261127_005
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261127_006"
down_revision: Union[str, Sequence[str], None] = "20261127_005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())
    if "users" not in tables:
        return

    if "admin_access_grants" not in tables:
        op.create_table(
            "admin_access_grants",
            sa.Column(
                "user_id",
                sa.Integer(),
                sa.ForeignKey("users.id", ondelete="CASCADE"),
                primary_key=True,
            ),
            sa.Column(
                "granted_by",
                sa.Integer(),
                sa.ForeignKey("users.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column(
                "granted_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.func.current_timestamp(),
            ),
        )

    user_columns = {
        column["name"] for column in sa.inspect(bind).get_columns("users")
    }
    if "role" in user_columns:
        op.execute(sa.text(
            """
            INSERT INTO admin_access_grants (user_id, granted_by, granted_at)
            SELECT users.id, NULL, CURRENT_TIMESTAMP
            FROM users
            WHERE users.role = 'admin'
              AND NOT EXISTS (
                  SELECT 1
                  FROM admin_access_grants
                  WHERE admin_access_grants.user_id = users.id
              )
            """
        ))


def downgrade() -> None:
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    if "admin_access_grants" in tables:
        op.drop_table("admin_access_grants")
