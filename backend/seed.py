from datetime import datetime, timedelta, timezone
from werkzeug.security import generate_password_hash
from app import create_app
from app.models import (
    db,
    Apartment,
    User,
    Memo,
    RentPayment,
    Chore,
    ChoreLog,
    Expense,
    ExpenseShare,
    Settlement,
)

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
        now = datetime.now(timezone.utc)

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
            # November 2026 — Fully settled past month
            RentPayment(
                apartment_id=apt.id,
                user_id=andrei.id,
                month="2026-11",
                amount_due=420.0,
                is_paid=True,
                paid_at=now - timedelta(days=30),
            ),
            RentPayment(
                apartment_id=apt.id,
                user_id=giada.id,
                month="2026-11",
                amount_due=360.0,
                is_paid=True,
                paid_at=now - timedelta(days=29),
            ),
            RentPayment(
                apartment_id=apt.id,
                user_id=ilaria.id,
                month="2026-11",
                amount_due=360.0,
                is_paid=True,
                paid_at=now - timedelta(days=28),
            ),
            # December 2026 — Current month (Ilaria still unpaid)
            RentPayment(
                apartment_id=apt.id,
                user_id=andrei.id,
                month="2026-12",
                amount_due=420.0,
                is_paid=True,
                paid_at=now - timedelta(days=1),
            ),
            RentPayment(
                apartment_id=apt.id,
                user_id=giada.id,
                month="2026-12",
                amount_due=360.0,
                is_paid=True,
                paid_at=now,
            ),
            RentPayment(
                apartment_id=apt.id,
                user_id=ilaria.id,
                month="2026-12",
                amount_due=360.0,
                is_paid=False,
            ),
        ]

        # 5. Chores & Sample Completion Logs
        chore_bath = Chore(apartment_id=apt.id, title="Clean Shared Bathroom", points=15, frequency="Weekly")
        chore_kitchen = Chore(apartment_id=apt.id, title="Mop Kitchen & Hallway", points=10, frequency="Weekly")
        chore_tari = Chore(apartment_id=apt.id, title="Take Out TARI / Recycling", points=5, frequency="Tue & Fri")
        chore_dish = Chore(apartment_id=apt.id, title="Empty Dishwasher", points=3, frequency="As needed")
        db.session.add_all([chore_bath, chore_kitchen, chore_tari, chore_dish])
        db.session.flush()

        sample_chore_logs = [
            ChoreLog(
                apartment_id=apt.id,
                chore_id=chore_bath.id,
                user_id=giada.id,
                chore_title=chore_bath.title,
                points_earned=15,
                completed_at=now - timedelta(days=2),
            ),
            ChoreLog(
                apartment_id=apt.id,
                chore_id=chore_kitchen.id,
                user_id=andrei.id,
                chore_title=chore_kitchen.title,
                points_earned=10,
                completed_at=now - timedelta(days=1),
            ),
            ChoreLog(
                apartment_id=apt.id,
                chore_id=chore_tari.id,
                user_id=ilaria.id,
                chore_title=chore_tari.title,
                points_earned=5,
                completed_at=now - timedelta(days=5),
            ),
        ]

        # 6. Historical Shared Expenses (Treasury)
        # Expense 1: Equal Split (All 3 roommates — fixed monthly Fiber Wi-Fi)
        exp_wifi = Expense(
            apartment_id=apt.id,
            paid_by_id=andrei.id,
            title="TIM Fiber Wi-Fi (November)",
            category="Internet",
            total_amount=29.97,
            split_type="equal",
            created_at=now - timedelta(days=22),
        )

        # Expense 2: Present-Only Split (Excludes Ilaria who is out of town)
        exp_enel = Expense(
            apartment_id=apt.id,
            paid_by_id=giada.id,
            title="Enel Energia Electricity Bill",
            category="Utilities",
            total_amount=84.50,
            split_type="present_only",
            created_at=now - timedelta(days=14),
        )

        # Expense 3: Equal Split (Quarterly municipal waste tax)
        exp_tari = Expense(
            apartment_id=apt.id,
            paid_by_id=andrei.id,
            title="Comune di Modena TARI Waste Tax",
            category="TARI",
            total_amount=66.00,
            split_type="equal",
            created_at=now - timedelta(days=10),
        )

        # Expense 4: Present-Only Split (Conad pantry & cleaning run)
        exp_conad = Expense(
            apartment_id=apt.id,
            paid_by_id=giada.id,
            title="Conad Groceries & Cleaning Supplies",
            category="Groceries",
            total_amount=42.80,
            split_type="present_only",
            created_at=now - timedelta(days=4),
        )

        # Expense 5: Custom Split (Only Andrei & Ilaria shared a guest welcome dinner)
        exp_dinner = Expense(
            apartment_id=apt.id,
            paid_by_id=ilaria.id,
            title="Pizza & Drinks Night (Andrei & Ilaria)",
            category="General",
            total_amount=26.00,
            split_type="custom",
            created_at=now - timedelta(days=2),
        )

        db.session.add_all([exp_wifi, exp_enel, exp_tari, exp_conad, exp_dinner])
        db.session.flush()

        sample_shares = [
            # Wi-Fi (€29.97 / 3 = €9.99 each)
            ExpenseShare(expense_id=exp_wifi.id, user_id=andrei.id, amount_owed=9.99),
            ExpenseShare(expense_id=exp_wifi.id, user_id=giada.id, amount_owed=9.99),
            ExpenseShare(expense_id=exp_wifi.id, user_id=ilaria.id, amount_owed=9.99),
            # Enel (€84.50 / 2 present = €42.25 each for Andrei & Giada)
            ExpenseShare(expense_id=exp_enel.id, user_id=andrei.id, amount_owed=42.25),
            ExpenseShare(expense_id=exp_enel.id, user_id=giada.id, amount_owed=42.25),
            # TARI (€66.00 / 3 = €22.00 each)
            ExpenseShare(expense_id=exp_tari.id, user_id=andrei.id, amount_owed=22.00),
            ExpenseShare(expense_id=exp_tari.id, user_id=giada.id, amount_owed=22.00),
            ExpenseShare(expense_id=exp_tari.id, user_id=ilaria.id, amount_owed=22.00),
            # Conad (€42.80 / 2 present = €21.40 each for Andrei & Giada)
            ExpenseShare(expense_id=exp_conad.id, user_id=andrei.id, amount_owed=21.40),
            ExpenseShare(expense_id=exp_conad.id, user_id=giada.id, amount_owed=21.40),
            # Custom Pizza Night (€14.00 Andrei, €12.00 Ilaria)
            ExpenseShare(expense_id=exp_dinner.id, user_id=andrei.id, amount_owed=14.00),
            ExpenseShare(expense_id=exp_dinner.id, user_id=ilaria.id, amount_owed=12.00),
        ]

        # 7. Past Settlement Record
        sample_settlements = [
            Settlement(
                apartment_id=apt.id,
                from_user_id=ilaria.id,
                to_user_id=andrei.id,
                amount=15.00,
                note="Satispay partial transfer for Nov bills",
                created_at=now - timedelta(days=7),
            )
        ]

        db.session.add_all(
            sample_memos
            + sample_rent
            + sample_chore_logs
            + sample_shares
            + sample_settlements
        )
        db.session.commit()
        print("Database seeded cleanly with past rent, chores, and 5 shared expenses!")


if __name__ == "__main__":
    seed_database()