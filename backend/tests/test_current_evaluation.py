import unittest
from datetime import datetime, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import main


class CurrentEvaluationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite+pysqlite:///:memory:")
        main.Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)

    def tearDown(self):
        self.engine.dispose()

    def make_user(self, db):
        user = main.User(
            first_name="Ana",
            paternal_surname="López",
            maternal_surname="Ruiz",
            email="ana@example.org",
            curp="ABCD1234EFGH5678IJ",
            hashed_password="hashed",
        )
        db.add(user)
        db.flush()
        return user

    def add_completed_evaluation(self, db, user_id, module_id, attempt_number, score):
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        db.add(
            main.Evaluation(
                user_id=user_id,
                module_id=module_id,
                attempt_number=attempt_number,
                started_at=now,
                completed_at=now,
                score=score,
                correct_answers=score // 10,
                total_questions=10,
            )
        )
        db.flush()

    def test_approved_module_returns_its_completed_evaluation(self):
        with self.Session() as db:
            user = self.make_user(db)
            self.add_completed_evaluation(db, user.id, 1, 1, 70)
            db.commit()

            result = main.get_current_evaluation(1, db, user)

        self.assertTrue(result["has_evaluation"])
        self.assertTrue(result["evaluation"]["completed"])
        self.assertTrue(result["evaluation"]["passed"])

    def test_exhausted_module_returns_its_latest_completed_evaluation(self):
        with self.Session() as db:
            user = self.make_user(db)
            for attempt in range(1, 4):
                self.add_completed_evaluation(db, user.id, 1, attempt, 60)
            db.commit()

            result = main.get_current_evaluation(1, db, user)

        self.assertTrue(result["has_evaluation"])
        self.assertEqual(result["evaluation"]["attempts_remaining"], 0)
        self.assertFalse(result["evaluation"]["passed"])

    def test_current_evaluation_still_rejects_locked_modules(self):
        with self.Session() as db:
            user = self.make_user(db)
            self.add_completed_evaluation(db, user.id, 2, 1, 60)
            db.commit()

            with self.assertRaises(main.HTTPException) as raised:
                main.get_current_evaluation(2, db, user)

        self.assertEqual(raised.exception.status_code, 403)


if __name__ == "__main__":
    unittest.main()
