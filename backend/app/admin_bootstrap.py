"""Promote an existing registered account to the initial administrator."""
from __future__ import annotations

import argparse

from sqlalchemy import select

from app.main import AdminAccessGrant, SessionLocal, User


def promote_account(email: str) -> None:
    normalized_email = email.strip().lower()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == normalized_email))
        if user is None:
            raise ValueError(f"No existe una cuenta registrada con el correo {normalized_email}.")
        grant = db.get(AdminAccessGrant, user.id)
        if user.role == "admin" and user.is_active and grant is not None:
            print("La cuenta ya está activa como administrador.")
            return

        user.role = "admin"
        user.is_active = True
        user.token_version += 1
        if grant is None:
            db.add(AdminAccessGrant(
                user_id=user.id,
                granted_by=None,
            ))
        db.commit()
        print(f"Cuenta promovida a administrador: {normalized_email}")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Promueve una cuenta registrada al rol de administrador."
    )
    parser.add_argument("email", help="Correo de una cuenta ya registrada.")
    args = parser.parse_args()
    promote_account(args.email)


if __name__ == "__main__":
    main()
