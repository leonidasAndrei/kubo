from werkzeug.security import generate_password_hash
from app import create_app
from app.models import db, Apartment, User

app = create_app()


def seed_database():
    with app.app_context():
        # Clear existing tables so you can re-run seed.py cleanly anytime
        db.drop_all()
        db.create_all()

        # 1. Create a dummy apartment
        apt = Apartment(
            name="Via Emilia Centro 42",
            invite_code="KUBO-MODENA",
            rules_text=(
                "1. Wash dishes within 12 hours of cooking.\n"
                "2. Take out TARI / recycling on Tuesday & Friday nights.\n"
                "3. Alert the group 24h before bringing overnight guests."
            ),
            rent_mode="collector",
        )
        db.session.add(apt)
        db.session.flush()  # Assigns apt.id before committing

        # 2. Create 3 dummy roommates (1 Admin + 2 Members)
        andrei = User(
            name="Andrei",
            email="andrei@kubo.it",
            password_hash=generate_password_hash("password123"),
            apartment_id=apt.id,
            is_admin=True,
            rules_accepted=True,
            room_rent_share=420.0,  # Bigger single room
            chore_points=35,
        )

        giada = User(
            name="Giada",
            email="giada@kubo.it",
            password_hash=generate_password_hash("password123"),
            apartment_id=apt.id,
            is_admin=False,
            rules_accepted=True,
            room_rent_share=360.0,
            chore_points=50,
        )

        ilaria = User(
            name="Ilaria",
            email="ilaria@kubo.it",
            password_hash=generate_password_hash("password123"),
            apartment_id=apt.id,
            is_admin=False,
            rules_accepted=False,  # Useful for testing the rules gate later!
            is_out_of_town=True,   # Useful for testing out-of-town splits later!
            room_rent_share=360.0,
            chore_points=10,
        )

        db.session.add_all([andrei, giada, ilaria])
        db.session.commit()

        print(f"Seeded apartment: '{apt.name}' (Invite Code: {apt.invite_code})")
        print("Seeded members: Andrei (Admin), Giada, Luca (Out of town)")


if __name__ == "__main__":
    seed_database()