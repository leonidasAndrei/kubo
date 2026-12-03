import secrets
import string
from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def generate_invite_code(length=6):
    """Generates a readable uppercase invite code like 'KUBO-8X4M2A'."""
    alphabet = string.ascii_uppercase + string.digits
    code = "".join(secrets.choice(alphabet) for _ in range(length))
    return f"KUBO-{code}"


class Apartment(db.Model):
    __tablename__ = "apartments"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    invite_code = db.Column(
        db.String(20), unique=True, nullable=False, default=generate_invite_code
    )
    rules_text = db.Column(
        db.Text,
        default="1. Clean up after cooking.\n2. Respect quiet hours after 22:00.\n3. Have fun.",
    )
    rent_payment_mode = db.Column(db.String(30), default="single_collector")  # 'single_collector' or 'direct_payment'
    rent_collector_id = db.Column(db.Integer, nullable=True)
    rent_due_day = db.Column(db.Integer, default=5)
    
    is_closed = db.Column(db.Boolean, default=False)
    close_reason = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.now(timezone.utc))

    # Relationship: an apartment has many roommates (users)
    members = db.relationship("User", backref="apartment", lazy=True)
    max_members = db.Column(db.Integer, default=4)

    slacker_tax_enabled = db.Column(db.Boolean, default=False)
    slacker_point_value = db.Column(db.Float, default=0.50)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "invite_code": self.invite_code,
            "rules_text": self.rules_text,
            "is_closed": self.is_closed,
            "close_reason": self.close_reason,
            "rent_payment_mode": self.rent_payment_mode,
            "rent_collector_id": self.rent_collector_id,
            "rent_due_day": self.rent_due_day,
            "member_count": len(self.members),
            "max_members": self.max_members,
            "slacker_tax_enabled": self.slacker_tax_enabled,
            "slacker_point_value": self.slacker_point_value,
        }


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)

    # Apartment membership & roles
    apartment_id = db.Column(db.Integer, db.ForeignKey("apartments.id"), nullable=True)
    is_admin = db.Column(db.Boolean, default=False)
    rules_accepted = db.Column(db.Boolean, default=False)

    # Member state flags (used in later phases)
    is_out_of_town = db.Column(db.Boolean, default=False)
    room_rent_share = db.Column(db.Float, default=0.0)
    chore_points = db.Column(db.Integer, default=0)

    created_at = db.Column(db.DateTime, default=datetime.now(timezone.utc))

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "apartment_id": self.apartment_id,
            "is_admin": self.is_admin,
            "rules_accepted": self.rules_accepted,
            "is_out_of_town": self.is_out_of_town,
            "room_rent_share": self.room_rent_share,
            "chore_points": self.chore_points,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

class Memo(db.Model):
    __tablename__ = "memos"

    id = db.Column(db.Integer, primary_key=True)
    apartment_id = db.Column(db.Integer, db.ForeignKey("apartments.id"), nullable=False)
    author_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)

    # Categories: 'info', 'shopping', 'guest_alert', 'event'
    memo_type = db.Column(db.String(30), nullable=False)
    title = db.Column(db.String(150), nullable=False)
    details = db.Column(db.Text, nullable=True)
    event_date = db.Column(db.String(50), nullable=True)  # ISO date/datetime string (e.g. '2026-12-05')
    is_resolved = db.Column(db.Boolean, default=False)    # Checkbox state for 'shopping' items
    created_at = db.Column(db.DateTime, default=datetime.now(timezone.utc))

    # Relationship to fetch author's name directly
    author = db.relationship("User", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "apartment_id": self.apartment_id,
            "author_id": self.author_id,
            "author_name": self.author.name if self.author else "Unknown",
            "memo_type": self.memo_type,
            "title": self.title,
            "details": self.details,
            "event_date": self.event_date,
            "is_resolved": self.is_resolved,
            "created_at": self.created_at.isoformat(),
        }

class RentPayment(db.Model):
    __tablename__ = "rent_payments"

    id = db.Column(db.Integer, primary_key=True)
    apartment_id = db.Column(db.Integer, db.ForeignKey("apartments.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    month = db.Column(db.String(7), nullable=False)  # Format: 'YYYY-MM', e.g., '2026-12'
    amount_due = db.Column(db.Float, nullable=False)
    is_paid = db.Column(db.Boolean, default=False)
    paid_at = db.Column(db.DateTime, nullable=True)

    user = db.relationship("User", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "apartment_id": self.apartment_id,
            "user_id": self.user_id,
            "user_name": self.user.name if self.user else "Unknown",
            "month": self.month,
            "amount_due": self.amount_due,
            "is_paid": self.is_paid,
            "paid_at": self.paid_at.isoformat() if self.paid_at else None,
        }

class Chore(db.Model):
    __tablename__ = "chores"

    id = db.Column(db.Integer, primary_key=True)
    apartment_id = db.Column(db.Integer, db.ForeignKey("apartments.id"), nullable=False)
    title = db.Column(db.String(120), nullable=False)
    points = db.Column(db.Integer, nullable=False, default=5)
    frequency = db.Column(db.String(50), default="As needed")

    def to_dict(self):
        return {
            "id": self.id,
            "apartment_id": self.apartment_id,
            "title": self.title,
            "points": self.points,
            "frequency": self.frequency,
        }


class ChoreLog(db.Model):
    __tablename__ = "chore_logs"

    id = db.Column(db.Integer, primary_key=True)
    apartment_id = db.Column(db.Integer, db.ForeignKey("apartments.id"), nullable=False)
    chore_id = db.Column(db.Integer, db.ForeignKey("chores.id"), nullable=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    chore_title = db.Column(db.String(120), nullable=False)
    points_earned = db.Column(db.Integer, nullable=False)
    completed_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship("User", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "apartment_id": self.apartment_id,
            "chore_id": self.chore_id,
            "user_id": self.user_id,
            "user_name": self.user.name if self.user else "Unknown",
            "chore_title": self.chore_title,
            "points_earned": self.points_earned,
            "completed_at": self.completed_at.isoformat(),
        }

class Expense(db.Model):
    __tablename__ = "expenses"

    id = db.Column(db.Integer, primary_key=True)
    apartment_id = db.Column(db.Integer, db.ForeignKey("apartments.id"), nullable=False)
    paid_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    title = db.Column(db.String(150), nullable=False)
    category = db.Column(db.String(50), default="General")  # e.g. 'Utilities', 'Groceries', 'Internet', 'TARI'
    total_amount = db.Column(db.Float, nullable=False)
    split_type = db.Column(db.String(30), default="equal")  # 'equal', 'present_only', 'custom'
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    paid_by = db.relationship("User", foreign_keys=[paid_by_id], lazy=True)
    shares = db.relationship("ExpenseShare", backref="expense", cascade="all, delete-orphan", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "apartment_id": self.apartment_id,
            "paid_by_id": self.paid_by_id,
            "paid_by_name": self.paid_by.name if self.paid_by else "Unknown",
            "title": self.title,
            "category": self.category,
            "total_amount": round(self.total_amount, 2),
            "split_type": self.split_type,
            "created_at": self.created_at.isoformat(),
            "shares": [s.to_dict() for s in self.shares],
        }


class ExpenseShare(db.Model):
    __tablename__ = "expense_shares"

    id = db.Column(db.Integer, primary_key=True)
    expense_id = db.Column(db.Integer, db.ForeignKey("expenses.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    amount_owed = db.Column(db.Float, nullable=False)

    user = db.relationship("User", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "user_name": self.user.name if self.user else "Unknown",
            "amount_owed": round(self.amount_owed, 2),
        }


class Settlement(db.Model):
    __tablename__ = "settlements"

    id = db.Column(db.Integer, primary_key=True)
    apartment_id = db.Column(db.Integer, db.ForeignKey("apartments.id"), nullable=False)
    from_user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    to_user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    note = db.Column(db.String(150), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    from_user = db.relationship("User", foreign_keys=[from_user_id], lazy=True)
    to_user = db.relationship("User", foreign_keys=[to_user_id], lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "apartment_id": self.apartment_id,
            "from_user_id": self.from_user_id,
            "from_user_name": self.from_user.name if self.from_user else "Unknown",
            "to_user_id": self.to_user_id,
            "to_user_name": self.to_user.name if self.to_user else "Unknown",
            "amount": round(self.amount, 2),
            "note": self.note,
            "created_at": self.created_at.isoformat(),
        }