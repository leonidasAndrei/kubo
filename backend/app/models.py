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
    rent_mode = db.Column(db.String(20), default="collector")  # 'collector' or 'direct'
    is_closed = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.now(timezone.utc))

    # Relationship: an apartment has many roommates (users)
    members = db.relationship("User", backref="apartment", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "invite_code": self.invite_code,
            "rules_text": self.rules_text,
            "rent_mode": self.rent_mode,
            "is_closed": self.is_closed,
            "member_count": len(self.members),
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
        }