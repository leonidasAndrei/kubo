from datetime import datetime
from werkzeug.security import generate_password_hash
from app import create_app
from app.models import db, Apartment, User, Memo, RentPayment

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
            max_members=4,
            rent_payment_mode="single_collector",
            rent_due_day=5,
        )
        db.session.add(apt)
        db.session.flush()  # Assigns apt.id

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
            rules_accepted=False,  # Useful for testing the rules gate
            is_out_of_town=True,   # Useful for testing out-of-town splits
            room_rent_share=360.0,
            chore_points=10,
        )

        db.session.add_all([andrei, giada, ilaria])
        db.session.flush()  # Assigns user IDs

        # Set Andrei as the single rent collector
        apt.rent_collector_id = andrei.id

        # 3. Seed sample Bulletin Board items across all 4 types
        sample_memos = [
            Memo(
                apartment_id=apt.id,
                author_id=andrei.id,
                memo_type="info",
                title="Boiler maintenance on Thursday",
                details="Technician arriving between 09:30 and 11:00. Someone needs to stay home.",
            ),
            Memo(
                apartment_id=apt.id,
                author_id=giada.id,
                memo_type="shopping",
                title="Dishwasher tablets & sponges",
                is_resolved=False,
            ),
            Memo(
                apartment_id=apt.id,
                author_id=giada.id,
                memo_type="shopping",
                title="Espresso coffee beans (1kg)",
                is_resolved=True,
            ),
            Memo(
                apartment_id=apt.id,
                author_id=ilaria.id,
                memo_type="guest_alert",
                title="Cousin visiting from Bologna",
                details="Sleeping on the living room sofa Friday night.",
                event_date="2026-12-04",
            ),
            Memo(
                apartment_id=apt.id,
                author_id=andrei.id,
                memo_type="event",
                title="Apartment Carbonara Night",
                details="Everyone pitches in €5 for ingredients.",
                event_date="2026-12-06",
            ),
        ]

        # 4. Seed December 2026 Rent Ledger
        sample_rent = [
            RentPayment(
                apartment_id=apt.id,
                user_id=andrei.id,
                month="2026-12",
                amount_due=420.0,
                is_paid=True,
                paid_at=datetime.utcnow(),
            ),
            RentPayment(
                apartment_id=apt.id,
                user_id=giada.id,
                month="2026-12",
                amount_due=360.0,
                is_paid=True,
                paid_at=datetime.utcnow(),
            ),
            RentPayment(
                apartment_id=apt.id,
                user_id=ilaria.id,
                month="2026-12",
                amount_due=360.0,
                is_paid=False,
            ),
        ]

        db.session.add_all(sample_memos + sample_rent)
        db.session.commit()

        print(f"Seeded apartment: '{apt.name}' (Invite Code: {apt.invite_code}, Max: {apt.max_members})")
        print("Seeded members: Andrei (Admin & Collector), Giada, Ilaria (Out of town)")
        print("Seeded 5 bulletin board memos & December 2026 rent ledger")


if __name__ == "__main__":
    seed_database()