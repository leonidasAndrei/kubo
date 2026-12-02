from flask import Blueprint, request, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
from ..models import db, User, Apartment, generate_invite_code

auth_bp = Blueprint("auth", __name__, url_prefix="/auth")


def get_unique_invite_code():
    while True:
        code = generate_invite_code()
        if not Apartment.query.filter_by(invite_code=code).first():
            return code


def serialize_apartment(apt):
    data = apt.to_dict()
    data["members"] = [m.to_dict() for m in apt.members]
    return data


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not name or not email or not password:
        return jsonify({"error": "Name, email, and password are required."}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    user = User(
        name=name,
        email=email,
        password_hash=generate_password_hash(password),
    )
    db.session.add(user)
    db.session.commit()

    return jsonify({"message": "User registered successfully.", "user": user.to_dict()}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    user = User.query.filter_by(email=email).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401

    apartment_data = serialize_apartment(user.apartment) if user.apartment else None

    return jsonify({
        "message": "Login successful.",
        "user": user.to_dict(),
        "apartment": apartment_data,
    }), 200


@auth_bp.route("/create-apartment", methods=["POST"])
def create_apartment():
    data = request.get_json() or {}
    user_id = data.get("user_id")
    apt_name = data.get("name", "").strip()
    rules_text = data.get("rules_text")

    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404
    if not apt_name:
        return jsonify({"error": "Apartment name is required."}), 400

    try:
        max_members = max(1, int(data.get("max_members", 4)))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid max_members value."}), 400

    apt = Apartment(
        name=apt_name,
        invite_code=get_unique_invite_code(),
        max_members=max_members,
    )
    if rules_text:
        apt.rules_text = rules_text

    db.session.add(apt)
    db.session.flush()

    # Creator automatically becomes Admin and accepts their own rules
    user.apartment_id = apt.id
    user.is_admin = True
    user.rules_accepted = True
    db.session.commit()

    return jsonify({
        "message": "Apartment created.",
        "user": user.to_dict(),
        "apartment": serialize_apartment(apt),
    }), 201


@auth_bp.route("/join-apartment", methods=["POST"])
def join_apartment():
    data = request.get_json() or {}
    user_id = data.get("user_id")
    invite_code = data.get("invite_code", "").strip().upper()

    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    apt = Apartment.query.filter_by(invite_code=invite_code).first()
    if not apt:
        return jsonify({"error": "Invalid invite code."}), 404

    if apt.is_closed:
        reason_suffix = f" Reason: {apt.close_reason}" if apt.close_reason else ""
        return jsonify({"error": f"This apartment is currently closed.{reason_suffix}"}), 403

    if len(apt.members) >= apt.max_members:
        return jsonify({
            "error": f"This apartment is full ({len(apt.members)}/{apt.max_members} members)."
        }), 403

    user.apartment_id = apt.id
    user.is_admin = False
    user.rules_accepted = False  # Must accept apartment rules before accessing screens
    db.session.commit()

    return jsonify({
        "message": f"Joined {apt.name}.",
        "user": user.to_dict(),
        "apartment": serialize_apartment(apt),
    }), 200


@auth_bp.route("/accept-rules", methods=["POST"])
def accept_rules():
    data = request.get_json() or {}
    user_id = data.get("user_id")

    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    user.rules_accepted = True
    db.session.commit()

    return jsonify({"message": "Rules accepted.", "user": user.to_dict()}), 200