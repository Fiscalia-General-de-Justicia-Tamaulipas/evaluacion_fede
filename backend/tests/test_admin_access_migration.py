import importlib.util
from pathlib import Path
import unittest

from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import create_engine, inspect, text


MIGRATION_PATH = (
    Path(__file__).resolve().parents[1]
    / "alembic"
    / "versions"
    / "20261127_006_admin_access_grants.py"
)
SPEC = importlib.util.spec_from_file_location("admin_access_migration", MIGRATION_PATH)
MIGRATION = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MIGRATION)


class AdminAccessMigrationTests(unittest.TestCase):
    def test_existing_admin_roles_are_backfilled_idempotently(self):
        engine = create_engine("sqlite+pysqlite:///:memory:")
        try:
            with engine.begin() as connection:
                connection.execute(text(
                    "CREATE TABLE users (id INTEGER PRIMARY KEY, role VARCHAR(20) NOT NULL)"
                ))
                connection.execute(text(
                    "INSERT INTO users (id, role) VALUES (1, 'admin'), (2, 'user')"
                ))

                with Operations.context(MigrationContext.configure(connection)):
                    MIGRATION.upgrade()
                    MIGRATION.upgrade()

                inspector = inspect(connection)
                self.assertIn("admin_access_grants", inspector.get_table_names())
                self.assertEqual(
                    connection.execute(text(
                        "SELECT user_id, granted_by FROM admin_access_grants"
                    )).all(),
                    [(1, None)],
                )
                self.assertIsNotNone(connection.execute(text(
                    "SELECT granted_at FROM admin_access_grants WHERE user_id = 1"
                )).scalar_one())
        finally:
            engine.dispose()


if __name__ == "__main__":
    unittest.main()
