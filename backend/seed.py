from datetime import datetime, timezone
from werkzeug.security import generate_password_hash
from app import create_app
from app.models import db, Apartment, User, Memo, RentPayment, Chore

app = create_app()


def seed_database():
    with app.app_context():
        db.drop_all()
        db.create_all()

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
            slacker_tax_enabled=False,
            slacker_point_value=0.50,
        )
        db.session.add(apt)
        db.session.flush()

        andrei = User(
            name="Andrei",
            email="andrei@kubo.it",
            password_hash=generate_password_hash("password123"),
            apartment_id=apt.id,
            is_admin=True,
            rules_accepted=True,
            room_rent_share=420.0,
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
            rules_accepted=False,
            is_out_of_town=True,
            room_rent_share=360.0,
            chore_points=10,
        )

        db.session.add_all([andrei, giada, ilaria])
        db.session.flush()

        apt.rent_collector_id = andrei.id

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

        sample_rent = [
            RentPayment(
                apartment_id=apt.id,
                user_id=andrei.id,
                month="2026-12",
                amount_due=420.0,
                is_paid=True,
                paid_at=datetime.now(timezone.utc),
            ),
            RentPayment(
                apartment_id=apt.id,
                user_id=giada.id,
                month="2026-12",
                amount_due=360.0,
                is_paid=True,
                paid_at=datetime.now(timezone.utc),
            ),
            RentPayment(
                apartment_id=apt.id,
                user_id=ilaria.id,
                month="2026-12",
                amount_due=360.0,
                is_paid=False,
            ),
        ]

        sample_chores = [
            Chore(apartment_id=apt.id, title="Clean Shared Bathroom", points=15, frequency="Weekly"),
            Chore(apartment_id=apt.id, title="Mop Kitchen & Hallway", points=10, frequency="Weekly"),
            Chore(apartment_id=apt.id, title="Take Out TARI / Recycling", points=5, frequency="Tue & Fri"),
            Chore(apartment_id=apt.id, title="Empty Dishwasher", points=3, frequency="As needed"),
        ]

        db.session.add_all(sample_memos + sample_rent + sample_chores)
        db.session.commit()
        print("Database seeded cleanly!")


if __name__ == "__main__":
    seed_database()