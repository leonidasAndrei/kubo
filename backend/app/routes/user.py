from flask import Blueprint, request, jsonify
from ..models import db, User

user_bp = Blueprint("user", __name__, url_prefix="/user")


@user_bp.route("/<int:user_id>/out-of-town", methods=["PATCH"])
def toggle_out_of_town(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    user.is_out_of_town = not user.is_out_of_town
    db.session.commit()

    return jsonify({
        "message": "Out-of-town status updated.",
        "user": user.to_dict(),
    }), 200


@user_bp.route("/<int:user_id>/leave", methods=["POST"])
def leave_apartment(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404
    if user.is_admin:
        return jsonify({"error": "Transfer admin role before leaving the apartment."}), 400

    user.apartment_id = None
    user.rules_accepted = False
    user.is_out_of_town = False
    db.session.commit()

    return jsonify({"message": "Left apartment.", "user": user.to_dict()}), 200

@user_bp.route("/<int:user_id>", methods=["PATCH", "PUT"])
def update_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    data = request.get_json() or {}

    if "name" in data:
        name = (data["name"] or "").strip()
        if not name:
            return jsonify({"error": "Name cannot be empty."}), 400
        user.name = name

    if "email" in data:
        email = (data["email"] or "").strip().lower()
        if not email:
            return jsonify({"error": "Email cannot be empty."}), 400
        existing = User.query.filter(User.email == email, User.id != user.id).first()
        if existing:
            return jsonify({"error": "Email is already in use."}), 400
        user.email = email

    if "is_out_of_town" in data:
        user.is_out_of_town = bool(data["is_out_of_town"])

    db.session.commit()
    return jsonify({"user": user.to_dict()}), 200