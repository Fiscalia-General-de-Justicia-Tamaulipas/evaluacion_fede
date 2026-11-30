import unittest
from datetime import datetime, timezone

from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from pydantic import ValidationError

from app import main


class AdminConsoleTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite+pysqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        main.Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine, expire_on_commit=False)
        self.db = self.Session()
        self.admin = self.make_user("admin@example.org", role="admin")
        self.target = self.make_user("user@example.org")
        self.db.add_all([self.admin, self.target])
        self.db.flush()
        self.db.add(main.AdminAccessGrant(
            user_id=self.admin.id,
            granted_by=self.admin.id,
        ))
        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def make_user(self, email, role="user"):
        suffix = str(len(email))
        return main.User(
            first_name="Ada",
            paternal_surname="Lovelace",
            maternal_surname="Byron",
            email=email,
            curp=f"ABCD1234EFGH{suffix:0>4}IJ",
            hashed_password="not-a-real-password-hash",
            role=role,
            is_active=True,
        )

    def test_admin_dependency_rejects_regular_and_inactive_accounts(self):
        with self.assertRaises(main.HTTPException) as raised:
            main.require_admin(self.target, self.db)
        self.assertEqual(raised.exception.status_code, 403)

        self.admin.is_active = False
        with self.assertRaises(main.HTTPException) as raised:
            main.get_current_user(main.create_access_token(self.admin), self.db)
        self.assertEqual(raised.exception.status_code, 401)

    def test_role_string_without_admin_grant_does_not_authorize(self):
        role_only_user = self.make_user("role-only@example.org", role="admin")
        self.db.add(role_only_user)
        self.db.commit()

        with self.assertRaises(main.HTTPException) as raised:
            main.require_admin(role_only_user, self.db)

        self.assertEqual(raised.exception.status_code, 403)

    def test_account_list_does_not_present_role_string_as_admin_without_grant(self):
        role_only_user = self.make_user("role-only@example.org", role="admin")
        self.db.add(role_only_user)
        self.db.commit()

        result = main.admin_list_users(db=self.db, admin=self.admin)
        listed_user = next(user for user in result["users"] if user["id"] == role_only_user.id)
        admin_users = main.admin_list_users(
            role="admin",
            db=self.db,
            admin=self.admin,
        )

        self.assertEqual(listed_user["role"], "user")
        self.assertNotIn(role_only_user.id, {user["id"] for user in admin_users["users"]})

    def test_admin_role_changes_create_and_revoke_the_separate_grant(self):
        main.admin_update_user(
            self.target.id,
            main.AdminUserUpdateIn(
                role="admin",
                confirm=True,
                reason="Autorización aprobada",
            ),
            self.db,
            self.admin,
        )
        self.assertIsNotNone(self.db.get(main.AdminAccessGrant, self.target.id))
        self.assertIs(main.require_admin(self.target, self.db), self.target)

        main.admin_update_user(
            self.target.id,
            main.AdminUserUpdateIn(
                role="user",
                confirm=True,
                reason="Retiro de autorización",
            ),
            self.db,
            self.admin,
        )
        self.assertIsNone(self.db.get(main.AdminAccessGrant, self.target.id))
        with self.assertRaises(main.HTTPException):
            main.require_admin(self.target, self.db)

    def test_every_admin_route_requires_admin_dependency(self):
        admin_routes = [
            route for route in main.app.routes
            if getattr(route, "path", "").startswith("/api/admin/")
        ]
        self.assertTrue(admin_routes)
        for route in admin_routes:
            dependencies = route.dependant.dependencies
            calls = {dependency.call for dependency in dependencies}
            self.assertIn(main.require_admin, calls, route.path)

    def test_attempt_reset_preserves_history_revokes_certificate_and_audits(self):
        evaluation = main.Evaluation(
            user_id=self.target.id,
            module_id=2,
            attempt_number=1,
            started_at=datetime.now(timezone.utc).replace(tzinfo=None),
            completed_at=datetime.now(timezone.utc).replace(tzinfo=None),
            total_questions=10,
            correct_answers=5,
            score=50,
        )
        certificate = main.Certificate(
            user_id=self.target.id,
            course_key=main.COURSE_KEY,
            folio="FEDE-2026-OLD",
            user_name=self.target.full_name,
            issued_at=datetime.now(timezone.utc).replace(tzinfo=None),
        )
        self.db.add_all([evaluation, certificate])
        self.db.commit()

        result = main.admin_reset_attempts(
            self.target.id,
            2,
            main.AdminActionConfirmIn(confirm=True, reason="Revisión autorizada"),
            self.db,
            self.admin,
        )

        self.assertEqual(result["invalidated_attempts"], 1)
        self.assertTrue(result["certificate_revoked"])
        self.assertIsNotNone(evaluation.voided_at)
        self.assertEqual(evaluation.voided_by, self.admin.id)
        self.assertIsNotNone(certificate.revoked_at)
        log = self.db.scalar(select(main.AdminActionLog))
        self.assertEqual(log.action, "attempts_reset")
        self.assertEqual(log.actor_user_id, self.admin.id)
        self.assertEqual(log.target_user_id, self.target.id)

    def test_attempt_reset_requires_confirmation_reason(self):
        with self.assertRaises(ValidationError):
            main.AdminActionConfirmIn(confirm=True, reason=" ")

    def test_certificate_reissue_requires_all_modules_passed_and_rotates_folio(self):
        for module_id in main.COURSE_MODULE_IDS:
            self.db.add(main.Evaluation(
                user_id=self.target.id,
                module_id=module_id,
                attempt_number=1,
                started_at=datetime.now(timezone.utc).replace(tzinfo=None),
                completed_at=datetime.now(timezone.utc).replace(tzinfo=None),
                total_questions=10,
                correct_answers=8,
                score=80,
            ))
        certificate = main.Certificate(
            user_id=self.target.id,
            course_key=main.COURSE_KEY,
            folio="FEDE-2026-OLD",
            user_name="Nombre anterior",
            issued_at=datetime.now(timezone.utc).replace(tzinfo=None),
        )
        self.db.add(certificate)
        self.db.commit()

        result = main.admin_reissue_certificate(
            self.target.id,
            main.AdminActionConfirmIn(confirm=True, reason="Solicitud del usuario"),
            self.db,
            self.admin,
        )

        self.assertNotEqual(result["folio"], "FEDE-2026-OLD")
        self.assertEqual(certificate.user_name, self.target.full_name)
        self.assertIsNone(certificate.revoked_at)
        self.assertEqual(
            self.db.scalar(select(main.AdminActionLog)).action,
            "certificate_reissued",
        )

    def test_certificate_reissue_rejects_incomplete_course(self):
        with self.assertRaises(main.HTTPException) as raised:
            main.admin_reissue_certificate(
                self.target.id,
                main.AdminActionConfirmIn(confirm=True, reason="Solicitud"),
                self.db,
                self.admin,
            )
        self.assertEqual(raised.exception.status_code, 409)

    def test_last_active_admin_cannot_be_deactivated(self):
        with self.assertRaises(main.HTTPException) as raised:
            main.admin_update_user(
                self.admin.id,
                main.AdminUserUpdateIn(is_active=False, confirm=True, reason="Baja solicitada"),
                self.db,
                self.admin,
            )
        self.assertEqual(raised.exception.status_code, 409)
        self.assertTrue(self.admin.is_active)


if __name__ == "__main__":
    unittest.main()
