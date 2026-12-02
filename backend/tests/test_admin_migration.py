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
    / "20261127_005_admin_console.py"
)
SPEC = importlib.util.spec_from_file_location("admin_console_migration", MIGRATION_PATH)
MIGRATION = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MIGRATION)


class AdminConsoleMigrationTests(unittest.TestCase):
    def create_legacy_schema(self, *, existing_voided_by=False):
        engine = create_engine("sqlite+pysqlite:///:memory:")
        with engine.begin() as connection:
            connection.execute(text(
                "CREATE TABLE users (id INTEGER PRIMARY KEY, email VARCHAR(255))"
            ))
            evaluation_columns = "id INTEGER PRIMARY KEY, user_id INTEGER"
            if existing_voided_by:
                evaluation_columns += ", voided_at DATETIME, voided_by INTEGER"
            connection.execute(text(f"CREATE TABLE evaluations ({evaluation_columns})"))
            connection.execute(text(
                "CREATE TABLE certificates (id INTEGER PRIMARY KEY, user_id INTEGER)"
            ))
            connection.execute(text(
                "INSERT INTO users (id, email) VALUES (1, 'existing@example.org')"
            ))
            connection.execute(text(
                "INSERT INTO evaluations (id, user_id) VALUES (1, 1)"
            ))
            connection.execute(text(
                "INSERT INTO certificates (id, user_id) VALUES (1, 1)"
            ))
        return engine

    def run_migration(self, connection, migration):
        with Operations.context(MigrationContext.configure(connection)):
            migration()

    def assert_upgraded_schema_and_data(self, connection):
        inspector = inspect(connection)
        expected = {
            "users": {"role", "is_active"},
            "evaluations": {"voided_at", "voided_by"},
            "certificates": {"revoked_at"},
            "admin_action_logs": {
                "actor_user_id",
                "target_user_id",
                "evaluation_id",
                "action",
                "module_id",
                "details",
                "created_at",
            },
        }
        for table, columns in expected.items():
            actual = {column["name"] for column in inspector.get_columns(table)}
            self.assertTrue(columns <= actual, f"{table}: missing {columns - actual}")
        self.assertTrue(any(
            foreign_key["name"] == "fk_evaluations_voided_by_users"
            for foreign_key in inspector.get_foreign_keys("evaluations")
        ))
        self.assertEqual(
            connection.execute(
                text("SELECT email, role, is_active FROM users WHERE id=1")
            ).one(),
            ("existing@example.org", "user", 1),
        )
        self.assertEqual(
            connection.execute(
                text("SELECT id, user_id FROM evaluations WHERE id=1")
            ).one(),
            (1, 1),
        )
        self.assertEqual(
            connection.execute(
                text("SELECT id, user_id FROM certificates WHERE id=1")
            ).one(),
            (1, 1),
        )

    def test_upgrade_adds_admin_schema_and_preserves_existing_rows(self):
        engine = self.create_legacy_schema()
        try:
            with engine.begin() as connection:
                self.run_migration(connection, MIGRATION.upgrade)
                self.assert_upgraded_schema_and_data(connection)
                self.run_migration(connection, MIGRATION.downgrade)
                inspector = inspect(connection)
                self.assertNotIn(
                    "admin_action_logs",
                    inspector.get_table_names(),
                )
                self.assertEqual(
                    connection.execute(
                        text("SELECT email FROM users WHERE id=1")
                    ).scalar_one(),
                    "existing@example.org",
                )
        finally:
            engine.dispose()

    def test_upgrade_adds_foreign_key_to_compatibility_created_column(self):
        engine = self.create_legacy_schema(existing_voided_by=True)
        try:
            with engine.begin() as connection:
                self.run_migration(connection, MIGRATION.upgrade)
                self.assert_upgraded_schema_and_data(connection)
        finally:
            engine.dispose()


if __name__ == "__main__":
    unittest.main()
